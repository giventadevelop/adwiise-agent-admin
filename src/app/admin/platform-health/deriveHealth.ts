import type { CatalogApp, HealthStatus } from './catalog';

export interface ProbeResult {
  reachable: boolean;
  statusCode: number | null;
  healthUp: boolean | null;
  detail: string;
}

export interface EcsSnapshot {
  found: boolean;
  running: number;
  desired: number;
  failedTasks: number;
}

export interface AwsHalf {
  available: boolean;
  detail: string;
  jobStatus: string | null;
  ecs: EcsSnapshot | null;
}

const RUNNING_JOBS = new Set(['PENDING', 'PROVISIONING', 'RUNNING', 'CANCELLING']);

function ecsHealthy(ecs: EcsSnapshot): boolean {
  return ecs.found && ecs.running > 0 && ecs.running === ecs.desired && ecs.failedTasks === 0;
}

function ecsFailed(ecs: EcsSnapshot): boolean {
  return ecs.found && ecs.running === 0 && (ecs.failedTasks > 0 || ecs.desired > 0);
}

function ecsStopped(ecs: EcsSnapshot): boolean {
  return !ecs.found || (ecs.running === 0 && ecs.desired === 0);
}

/**
 * Map a public probe and the AWS half into one filter status.
 * When AWS is denied, a public HTTP success is not treated as healthy.
 * The backend health JSON UP is enough on its own, per the dashboard rules.
 */
export function deriveHealthStatus(app: CatalogApp, probe: ProbeResult | null, aws: AwsHalf): HealthStatus {
  if (app.kind === 'backend') {
    if (probe?.healthUp === true) return 'healthy';
    if (probe && probe.statusCode !== null && probe.statusCode >= 500) return 'failed';
    if (probe && probe.reachable && probe.healthUp === false) return 'failed';
    if (aws.ecs && ecsFailed(aws.ecs)) return 'failed';
    if (aws.ecs && ecsStopped(aws.ecs)) return 'not_running';
    if (!probe?.reachable) return 'not_running';
    return 'unknown';
  }

  if (app.kind === 'amplify') {
    const job = aws.jobStatus;
    const siteUp = probe?.reachable === true && probe.statusCode !== null && probe.statusCode < 400;
    if (job === 'FAILED' || (probe?.statusCode !== null && (probe?.statusCode ?? 0) >= 500)) return 'failed';
    if (job === 'SUCCEED' && siteUp) return 'healthy';
    if (job && RUNNING_JOBS.has(job) && !siteUp) return 'not_running';
    if (!aws.available) return 'unknown';
    if (!siteUp) return 'not_running';
    return 'unknown';
  }

  if (!aws.available || !aws.ecs) return 'unknown';
  if (ecsHealthy(aws.ecs)) return 'healthy';
  if (ecsFailed(aws.ecs)) return 'failed';
  if (ecsStopped(aws.ecs)) return 'not_running';
  if (aws.ecs.running > 0 && aws.ecs.running === aws.ecs.desired) return 'healthy';
  if (aws.ecs.running === 0) return 'not_running';
  return 'unknown';
}
