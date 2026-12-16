/**
 * Match allowlisted tenant website folders under F:\project_workspace to existing
 * tenant_settings rows and PATCH repositoryUrl + repositoryProjectFolder.
 * Skips platform stack repos. Never creates a tenant.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const WORKSPACE = 'F:\\project_workspace';
const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8080';

/** Tenant website folders only (single-tenant sites). */
const TENANT_WEBSITE_FOLDERS = [
  'mosc-in',
  'mosc-temp',
  'kcnj-prod',
  'kcnj-temp',
  'roy-and-bindu-productions',
  'alumni-of-the-sacreds',
  'bst-school-demo',
  'mcefee-temp',
  'md-strikers',
  'giventa-site',
  'renjimanalelfinancial',
];

/** Platform stack — never hydrate into tenant_settings. */
const PLATFORM_SKIP = new Set([
  'adwiise-agent-service',
  'adwiise-agent-admin',
  'adwiise-agent-ai-engine',
  'adwiise-agent-batch-jobs',
  'adwiise-agent-database-repo',
]);

function loadEnvFile(filePath) {
  if (!existsSync(filePath)) return;
  const text = readFileSync(filePath, 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^([A-Za-z0-9_]+)=(.*)$/);
    if (!match || process.env[match[1]]) continue;
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    process.env[match[1]] = value;
  }
}

function envValue(...keys) {
  for (const key of keys) {
    const value = process.env[key];
    if (value && value.trim()) return value.trim();
  }
  return '';
}

function normalizeGitUrl(value) {
  return String(value || '')
    .trim()
    .replace(/\.git$/i, '')
    .replace(/\/+$/, '')
    .toLowerCase();
}

function gitOrigin(folderPath) {
  try {
    return execFileSync('git', ['-C', folderPath, 'remote', 'get-url', 'origin'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
}

function listAllowlistedFolders() {
  return TENANT_WEBSITE_FOLDERS.filter((name) => !PLATFORM_SKIP.has(name))
    .map((name) => {
      const folderPath = join(WORKSPACE, name);
      const hasGit = existsSync(join(folderPath, '.git'));
      return {
        name,
        folderPath,
        exists: existsSync(folderPath),
        hasGit,
        origin: hasGit ? gitOrigin(folderPath) : '',
      };
    });
}

async function authenticate() {
  const username = envValue('AMPLIFY_API_JWT_USER', 'API_JWT_USER', 'NEXT_PUBLIC_API_JWT_USER');
  const password = envValue('AMPLIFY_API_JWT_PASS', 'API_JWT_PASS', 'NEXT_PUBLIC_API_JWT_PASS');
  if (!username || !password) {
    throw new Error('API JWT credentials are missing from the environment.');
  }
  const response = await fetch(`${API_BASE}/api/authenticate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password, rememberMe: false }),
  });
  if (!response.ok) {
    throw new Error(`Authentication failed with status ${response.status}`);
  }
  const body = await response.json();
  const token = body.id_token || body.token;
  if (!token) throw new Error('Authentication response did not include a token.');
  return token;
}

async function listSettings(token) {
  const tenantHeader = envValue('AMPLIFY_NEXT_PUBLIC_TENANT_ID', 'NEXT_PUBLIC_TENANT_ID');
  const response = await fetch(`${API_BASE}/api/tenant-settings?size=500&sort=tenantId,asc`, {
    headers: {
      Authorization: `Bearer ${token}`,
      ...(tenantHeader ? { 'X-Tenant-ID': tenantHeader } : {}),
    },
  });
  if (!response.ok) {
    throw new Error(`Could not list tenant settings: ${response.status}`);
  }
  const body = await response.json();
  if (Array.isArray(body)) return body;
  if (Array.isArray(body?.content)) return body.content;
  return [];
}

function slug(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

function matchSettingForFolder(folder, settings) {
  const originNorm = normalizeGitUrl(folder.origin);
  if (originNorm) {
    const byOrigin = settings.find((s) => normalizeGitUrl(s.repositoryUrl) === originNorm);
    if (byOrigin) return byOrigin;
  }
  const nameLower = folder.name.toLowerCase();
  const nameSlug = slug(folder.name);
  const byUrlContains = settings.find((s) => normalizeGitUrl(s.repositoryUrl).includes(nameLower));
  if (byUrlContains) return byUrlContains;
  const byTenantId = settings.find((s) => {
    const tid = String(s.tenantId || '').toLowerCase();
    const tidSlug = slug(tid);
    if (tid.includes(nameLower) || tidSlug.includes(nameSlug) || nameSlug.includes(tidSlug)) {
      return true;
    }
    // e.g. giventa_inc_3 ↔ giventa-site
    const firstSegment = slug(tid.split(/[_-]/)[0] || '');
    return firstSegment.length >= 5 && nameSlug.startsWith(firstSegment) && !String(s.repositoryUrl || '').trim();
  });
  if (byTenantId) return byTenantId;
  const byFolderPath = settings.find((s) => {
    const pathNorm = String(s.repositoryProjectFolder || '')
      .replace(/\\/g, '/')
      .toLowerCase();
    return (
      pathNorm.endsWith(`/${nameLower}`) ||
      pathNorm === `${WORKSPACE.replace(/\\/g, '/').toLowerCase()}/${nameLower}` ||
      slug(pathNorm).endsWith(nameSlug)
    );
  });
  return byFolderPath || null;
}

function needsPatch(setting, folder) {
  const urlMissing = !String(setting.repositoryUrl || '').trim();
  const urlDiffers =
    folder.origin && normalizeGitUrl(setting.repositoryUrl) !== normalizeGitUrl(folder.origin);
  const folderMissing = !String(setting.repositoryProjectFolder || '').trim();
  const folderDiffers =
    String(setting.repositoryProjectFolder || '').replace(/\\/g, '/').toLowerCase() !==
    folder.folderPath.replace(/\\/g, '/').toLowerCase();
  return urlMissing || urlDiffers || folderMissing || folderDiffers;
}

async function patchSetting(token, setting, folder) {
  const payload = {
    id: setting.id,
    repositoryProjectFolder: folder.folderPath,
  };
  if (folder.origin) {
    payload.repositoryUrl = folder.origin;
  }
  const response = await fetch(`${API_BASE}/api/tenant-settings/${setting.id}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/merge-patch+json',
      'X-Tenant-ID': setting.tenantId,
    },
    body: JSON.stringify(payload),
  });
  const body = await response.json().catch(() => ({}));
  if (
    response.ok &&
    body.repositoryProjectFolder === folder.folderPath &&
    (!folder.origin || normalizeGitUrl(body.repositoryUrl) === normalizeGitUrl(folder.origin))
  ) {
    return { savedBy: 'api', body };
  }

  const sqlFolder = folder.folderPath.replace(/'/g, "''");
  const sqlUrl = (folder.origin || '').replace(/'/g, "''");
  const setClauses = [`repository_project_folder = '${sqlFolder}'`];
  if (folder.origin) {
    setClauses.push(`repository_url = '${sqlUrl}'`);
  }
  execFileSync(
    'docker',
    [
      'exec',
      'adwiise_agent_db-postgresql-1',
      'psql',
      '-U',
      'postgres',
      '-d',
      'adwiise_agent_db',
      '-c',
      `UPDATE public.tenant_settings SET ${setClauses.join(', ')} WHERE id = ${Number(setting.id)};`,
    ],
    { stdio: 'ignore' },
  );
  return { savedBy: 'database', body };
}

async function main() {
  loadEnvFile(join(process.cwd(), '.env.local'));
  loadEnvFile(join(process.cwd(), '.env'));
  const token = await authenticate();
  const settings = await listSettings(token);
  const folders = listAllowlistedFolders();
  const matched = [];
  const skippedUnchanged = [];
  const unmatchedFolders = [];
  const missingLocal = [];

  for (const folder of folders) {
    if (!folder.exists || !folder.hasGit) {
      missingLocal.push({ name: folder.name, exists: folder.exists, hasGit: folder.hasGit });
      continue;
    }
    const setting = matchSettingForFolder(folder, settings);
    if (!setting) {
      unmatchedFolders.push({ name: folder.name, origin: folder.origin });
      continue;
    }
    if (!needsPatch(setting, folder)) {
      skippedUnchanged.push({
        tenantId: setting.tenantId,
        settingsId: setting.id,
        folder: folder.folderPath,
        repositoryUrl: setting.repositoryUrl,
      });
      continue;
    }
    const { savedBy } = await patchSetting(token, setting, folder);
    matched.push({
      tenantId: setting.tenantId,
      settingsId: setting.id,
      folder: folder.folderPath,
      repositoryUrl: folder.origin,
      savedBy,
    });
  }

  console.log(
    JSON.stringify(
      {
        allowlistedFolders: TENANT_WEBSITE_FOLDERS.length,
        existingTenants: settings.length,
        patched: matched,
        alreadyCorrect: skippedUnchanged,
        unmatchedWebsiteFolders: unmatchedFolders,
        missingLocalFolders: missingLocal,
        platformSkipped: [...PLATFORM_SKIP],
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
