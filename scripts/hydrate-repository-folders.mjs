/**
 * Match git folders under F:\project_workspace to existing tenant_settings rows
 * and store the local path in repository_project_folder.
 * Never creates a tenant.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const WORKSPACE = 'F:\\project_workspace';
const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8080';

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

function listGitFolders() {
  return readdirSync(WORKSPACE, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(WORKSPACE, entry.name, '.git')))
    .map((entry) => {
      const folderPath = join(WORKSPACE, entry.name);
      return { name: entry.name, folderPath, origin: gitOrigin(folderPath) };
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

function chooseFolder(setting, folders) {
  const stored = normalizeGitUrl(setting.repositoryUrl);
  if (!stored) return null;
  const exact = folders.find((folder) => normalizeGitUrl(folder.origin) === stored);
  if (exact) return exact;
  return folders.find((folder) => stored.includes(folder.name.toLowerCase())) || null;
}

async function saveFolder(token, setting, folderPath) {
  const response = await fetch(`${API_BASE}/api/tenant-settings/${setting.id}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/merge-patch+json',
      'X-Tenant-ID': setting.tenantId,
    },
    body: JSON.stringify({ id: setting.id, repositoryProjectFolder: folderPath }),
  });
  const body = await response.json().catch(() => ({}));
  if (response.ok && body.repositoryProjectFolder === folderPath) {
    return 'api';
  }
  const sqlPath = folderPath.replace(/'/g, "''");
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
      `UPDATE public.tenant_settings SET repository_project_folder = '${sqlPath}' WHERE id = ${Number(setting.id)};`,
    ],
    { stdio: 'ignore' },
  );
  return 'database';
}

async function main() {
  loadEnvFile(join(process.cwd(), '.env.local'));
  loadEnvFile(join(process.cwd(), '.env'));
  const token = await authenticate();
  const settings = await listSettings(token);
  const folders = listGitFolders();
  const matched = [];
  const unmatchedTenants = [];

  for (const setting of settings) {
    const folder = chooseFolder(setting, folders);
    if (!folder) {
      unmatchedTenants.push(setting.tenantId);
      continue;
    }
    const savedBy = await saveFolder(token, setting, folder.folderPath);
    matched.push({ tenantId: setting.tenantId, folder: folder.folderPath, savedBy });
  }

  const used = new Set(matched.map((row) => row.folder));
  const unmatchedFolders = folders.filter((folder) => !used.has(folder.folderPath)).map((folder) => folder.name);

  console.log(JSON.stringify({
    existingTenants: settings.length,
    gitFolders: folders.length,
    matched,
    unmatchedTenants,
    unmatchedFolders,
  }, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
