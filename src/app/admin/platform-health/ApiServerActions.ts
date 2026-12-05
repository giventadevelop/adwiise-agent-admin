'use server';

import {
  AmplifyClient,
  ListAppsCommand,
  ListBranchesCommand,
  ListDomainAssociationsCommand,
  ListJobsCommand,
} from '@aws-sdk/client-amplify';
import { DescribeServicesCommand, ECSClient } from '@aws-sdk/client-ecs';
import { assertPlatformSuperAdmin } from '@/app/admin/adminAccessServer';
import { PLATFORM_APPS, type AppEnvironment, type AppKind, type CatalogApp, type HealthStatus } from './catalog';
import { deriveHealthStatus, type AwsHalf, type EcsSnapshot, type ProbeResult } from './deriveHealth';

export interface HealthRow {
  id: string;
  name: string;
  kind: AppKind;
  environment: AppEnvironment;
  region: string;
  publicUrl: string | null;
  healthUrl: string | null;
  connectionDetail: string;
  resources: string[];
  status: HealthStatus;
  probeDetail: string;
  awsDetail: string;
  checkedAt: string;
}

const PROBE_TIMEOUT_MS = 8000;

function isAccessDenied(error: unknown): boolean {
  const name = error instanceof Error ? error.name : '';
  const message = error instanceof Error ? error.message : String(error);
  return /AccessDenied|Unauthorized|not authorized|explicit deny/i.test(`${name} ${message}`);
}

async function probeUrl(url: string): Promise<ProbeResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      cache: 'no-store',
      signal: controller.signal,
      headers: { 'User-Agent': 'AdwiiseAgentHealth/1.0' },
    });
    const text = (await response.text()).slice(0, 2000);
    let healthUp: boolean | null = null;
    if (url.includes('/management/health')) {
      try {
        const json = JSON.parse(text) as { status?: string };
        healthUp = json.status === 'UP';
      } catch {
        healthUp = false;
      }
    }
    const reachable = response.status > 0 && response.status < 400;
    const healthLabel = healthUp === null ? '' : healthUp ? ', body UP' : ', body not UP';
    return {
      reachable,
      statusCode: response.status,
      healthUp,
      detail: `HTTP ${response.status}${healthLabel}`,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      reachable: false,
      statusCode: null,
      healthUp: null,
      detail: message.includes('abort') ? 'Timed out' : message,
    };
  } finally {
    clearTimeout(timer);
  }
}

const AMPLIFY_NAMES: Record<string, string> = {
  keralacenter: 'Kerala Center',
  'kcnj-temp': 'KCNJ',
  'mcefee-temp': 'MCEFEE',
  'mosc-temp': 'MOSC',
  'md-strikers': 'MD Strikers',
  'bst-school-demo': 'BST School',
  'roy-and-bindu-productions': 'Roy and Bindu Productions',
  'alumni-of-the-sacreds': 'Alumni of the Sacreds',
  'giventa-site': 'Giventa',
  'event-site-manager': 'Adwiise Agent hub',
  'event-site-front-end-test-site': 'Event site test',
  'adwiise-agent-dev-hub': 'Adwiise Agent hub',
  'adwiise-agent-dev-satellite': 'Dev satellite',
};

function displayAmplifyName(appName: string): string {
  return AMPLIFY_NAMES[appName] ?? appName.replace(/-/g, ' ');
}

function hostFor(domainName: string, prefixes: string[]): string {
  if (prefixes.includes('www')) return `www.${domainName}`;
  if (prefixes.includes('dev-satellite')) return `dev-satellite.${domainName}`;
  if (prefixes.includes('dev')) return `dev.${domainName}`;
  if (prefixes.includes('')) return domainName;
  return prefixes[0] ? `${prefixes[0]}.${domainName}` : domainName;
}

async function discoverAmplifyApps(client: AmplifyClient): Promise<{ apps: CatalogApp[]; denied: string | null }> {
  const listed: Array<{ appId: string; name: string; defaultDomain: string }> = [];
  let nextToken: string | undefined;
  try {
    do {
      const page = await client.send(new ListAppsCommand({ nextToken, maxResults: 50 }));
      for (const app of page.apps ?? []) {
        if (app.appId && app.name) {
          listed.push({
            appId: app.appId,
            name: app.name,
            defaultDomain: app.defaultDomain ?? `${app.appId}.amplifyapp.com`,
          });
        }
      }
      nextToken = page.nextToken;
    } while (nextToken);
  } catch (error) {
    const denied = isAccessDenied(error)
      ? 'Amplify ListApps is not allowed for this server role'
      : error instanceof Error
        ? error.message
        : 'Amplify app list failed';
    return { apps: [], denied };
  }

  const apps = await Promise.all(
    listed.map(async (app): Promise<CatalogApp> => {
      const domains: Array<{ domainName: string; prefixes: string[] }> = [];
      try {
        let domainToken: string | undefined;
        do {
          const page = await client.send(
            new ListDomainAssociationsCommand({ appId: app.appId, nextToken: domainToken, maxResults: 50 }),
          );
          for (const association of page.domainAssociations ?? []) {
            if (!association.domainName) continue;
            domains.push({
              domainName: association.domainName,
              prefixes: (association.subDomains ?? []).map((item) => item.subDomainSetting?.prefix ?? ''),
            });
          }
          domainToken = page.nextToken;
        } while (domainToken);
      } catch {
        domains.length = 0;
      }

      let branch = 'release/v1.0.0';
      try {
        const branches = await client.send(new ListBranchesCommand({ appId: app.appId, maxResults: 20 }));
        const names = (branches.branches ?? []).map((item) => item.branchName).filter((name): name is string => !!name);
        branch = names.includes('release/v1.0.0') ? 'release/v1.0.0' : names.includes('main') ? 'main' : names[0] ?? branch;
      } catch {
        branch = 'release/v1.0.0';
      }

      const primary = domains.find((item) => item.domainName === 'adwiiseagent.ai') ?? domains[0];
      const host = primary ? hostFor(primary.domainName, primary.prefixes) : app.defaultDomain;
      const environment: AppEnvironment = /dev/i.test(app.name) || host.startsWith('dev.') || host.startsWith('dev-satellite.') ? 'dev' : 'prod';
      const database = environment === 'dev' ? 'adwiise-agent-dev-postgres' : 'adwiise-agent-prod-postgres';
      const api = environment === 'dev' ? 'https://api-dev.adwiiseagent.ai' : 'https://api.adwiiseagent.ai';
      const domainList = domains.flatMap((item) => item.prefixes.map((prefix) => (prefix ? `${prefix}.${item.domainName}` : item.domainName)));

      return {
        id: `amplify-${app.appId}`,
        name: displayAmplifyName(app.name),
        kind: 'amplify',
        environment,
        region: 'us-east-2',
        publicUrl: `https://${host}`,
        healthUrl: `https://${host}`,
        probeUrl: `https://${host}`,
        amplifyAppId: app.appId,
        amplifyBranch: branch,
        cluster: null,
        serviceName: null,
        connectionDetail: `Amplify Hosting in us-east-2, app ${app.name} (${app.appId}), branch ${branch}`,
        resources: [
          'Deployed on Amplify Hosting in us-east-2',
          `Amplify app ${app.appId}`,
          `Default host https://${app.defaultDomain}`,
          domainList.length ? `Custom domains ${domainList.join(', ')}` : 'No custom domain',
          `Calls the API at ${api}`,
          'Media S3 bucket eventapp-media-bucket in us-east-2',
          `Data is in RDS ${database}, database adwiise_agent_db, us-east-1, through the API`,
        ],
      };
    }),
  );

  return { apps, denied: null };
}

async function loadAmplifyJobs(client: AmplifyClient, apps: CatalogApp[]): Promise<{ jobs: Map<string, string | null>; denied: string | null }> {
  const jobs = new Map<string, string | null>();
  const amplifyApps = apps.filter((app) => app.amplifyAppId && app.amplifyBranch);
  if (amplifyApps.length === 0) return { jobs, denied: null };

  let denied: string | null = null;
  await Promise.all(
    amplifyApps.map(async (app) => {
      try {
        const result = await client.send(
          new ListJobsCommand({
            appId: app.amplifyAppId!,
            branchName: app.amplifyBranch!,
            maxResults: 1,
          }),
        );
        jobs.set(app.id, result.jobSummaries?.[0]?.status ?? null);
      } catch (error) {
        jobs.set(app.id, null);
        if (!denied && isAccessDenied(error)) {
          denied = 'Amplify ListJobs is not allowed for this server role';
        } else if (!denied) {
          denied = error instanceof Error ? error.message : 'Amplify job lookup failed';
        }
      }
    }),
  );
  const anyJob = amplifyApps.some((app) => jobs.get(app.id));
  return { jobs, denied: anyJob ? null : denied };
}

async function loadEcs(apps: CatalogApp[]): Promise<{ services: Map<string, EcsSnapshot>; denied: string | null }> {
  const services = new Map<string, EcsSnapshot>();
  const byCluster = new Map<string, CatalogApp[]>();
  for (const app of apps) {
    if (!app.cluster || !app.serviceName) continue;
    const list = byCluster.get(app.cluster) ?? [];
    list.push(app);
    byCluster.set(app.cluster, list);
  }
  if (byCluster.size === 0) return { services, denied: null };

  const client = new ECSClient({ region: 'us-east-1' });
  let denied: string | null = null;
  await Promise.all(
    Array.from(byCluster.entries()).map(async ([cluster, clusterApps]) => {
      try {
        const result = await client.send(
          new DescribeServicesCommand({
            cluster,
            services: clusterApps.map((app) => app.serviceName!),
          }),
        );
        const found = new Map((result.services ?? []).map((service) => [service.serviceName, service]));
        for (const app of clusterApps) {
          const service = found.get(app.serviceName!);
          if (!service || service.status === 'INACTIVE') {
            services.set(app.id, { found: false, running: 0, desired: 0, failedTasks: 0 });
            continue;
          }
          const failedTasks = (service.deployments ?? []).reduce((sum, deployment) => sum + (deployment.failedTasks ?? 0), 0);
          services.set(app.id, {
            found: true,
            running: service.runningCount ?? 0,
            desired: service.desiredCount ?? 0,
            failedTasks,
          });
        }
      } catch (error) {
        for (const app of clusterApps) {
          services.set(app.id, { found: false, running: 0, desired: 0, failedTasks: 0 });
        }
        if (!denied && isAccessDenied(error)) {
          denied = 'ECS DescribeServices is not allowed for this server role';
        } else if (!denied) {
          denied = error instanceof Error ? error.message : 'ECS lookup failed';
        }
      }
    }),
  );
  const anyService = apps.some((app) => services.get(app.id)?.found);
  return { services, denied: anyService ? null : denied };
}

function awsHalfFor(app: CatalogApp, jobStatus: string | null | undefined, ecs: EcsSnapshot | undefined, amplifyDenied: string | null, ecsDenied: string | null): AwsHalf {
  if (app.kind === 'amplify') {
    if (jobStatus) {
      return { available: true, detail: `Latest Amplify job ${jobStatus}`, jobStatus, ecs: null };
    }
    return { available: false, detail: amplifyDenied ?? 'No Amplify job found', jobStatus: null, ecs: null };
  }
  if (ecs && (ecs.found || !ecsDenied)) {
    if (!ecs.found) {
      return { available: true, detail: 'ECS service not found', jobStatus: null, ecs };
    }
    return {
      available: true,
      detail: `ECS running ${ecs.running} of ${ecs.desired}${ecs.failedTasks ? `, ${ecs.failedTasks} failed tasks` : ''}`,
      jobStatus: null,
      ecs,
    };
  }
  return { available: false, detail: ecsDenied ?? 'ECS status unavailable', jobStatus: null, ecs: null };
}

export async function fetchPlatformHealthServer(): Promise<HealthRow[]> {
  await assertPlatformSuperAdmin();
  const checkedAt = new Date().toISOString();
  const amplifyClient = new AmplifyClient({ region: 'us-east-2' });
  const discovered = await discoverAmplifyApps(amplifyClient);
  const apps: CatalogApp[] = [
    ...(discovered.apps.length > 0 ? discovered.apps : PLATFORM_APPS.filter((app) => app.kind === 'amplify')),
    ...PLATFORM_APPS.filter((app) => app.kind !== 'amplify'),
  ];
  const [probes, amplify, ecs] = await Promise.all([
    Promise.all(
      apps.map(async (app) => {
        if (!app.probeUrl) return [app.id, null] as const;
        return [app.id, await probeUrl(app.probeUrl)] as const;
      }),
    ),
    loadAmplifyJobs(amplifyClient, apps),
    loadEcs(apps),
  ]);
  const probeById = new Map(probes);
  const amplifyDenied = amplify.denied ?? discovered.denied;

  return apps.map((app) => {
    const probe = probeById.get(app.id) ?? null;
    const aws = awsHalfFor(app, amplify.jobs.get(app.id), ecs.services.get(app.id), amplifyDenied, ecs.denied);
    return {
      id: app.id,
      name: app.name,
      kind: app.kind,
      environment: app.environment,
      region: app.region,
      publicUrl: app.publicUrl,
      healthUrl: app.healthUrl,
      connectionDetail: app.connectionDetail,
      resources: app.resources,
      status: deriveHealthStatus(app, probe, aws),
      probeDetail: probe ? probe.detail : 'Not probed (VPC only)',
      awsDetail: aws.detail,
      checkedAt,
    };
  });
}
