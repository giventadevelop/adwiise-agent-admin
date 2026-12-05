# Platform health — operator guidelines

Feature key: `platform-health`
Admin path: `/admin/platform-health`
Admin Home card: **Platform health** (visible only when the signed-in profile role includes `SUPER_ADMIN`)

Source of truth for Admin Help Chat generation (`npm run help:guides`).
Public HTML: `/documentation/platform_health/PLATFORM_HEALTH_OPERATOR_GUIDE.html`

## Who can open it

Only a platform super admin. Tenant admins do not see the Admin Home card and are redirected away from `/admin/platform-health`. The server action `fetchPlatformHealthServer` calls `assertPlatformSuperAdmin()` before any check runs.

## What the page is for

One list of every Dev and Prod application the hub knows about: Amplify sites, the Adwiise Agent service, Adwiise Agent batch jobs, and the Adwiise Agent AI engine. Each row is one app in one environment.

The page lists every Amplify app in us-east-2 (including Kerala Center, KCNJ, MCEFEE, MOSC, and the other satellites), plus the Adwiise Agent service, batch jobs, and the AI engine. Click a count tile (Healthy, Failed, Not running, or Check unavailable) to show only those rows. Search matches the name, domain, region, database, S3 bucket, status, and the check text. The list is paginated eight rows at a time.

## How to use the screen

1. Sign in as a user whose `user_profile.user_role` is `SUPER_ADMIN`.
2. On Admin Home, open the **Platform health** card.
3. Read the counts: Healthy, Failed, Not running, and Check unavailable.
4. Search by app name, Dev or Prod, or kind (Amplify, Backend, Batch jobs, AI engine).
5. Filter with All, Healthy, Failed, or Not running. Check unavailable rows stay visible under All.
6. Open **Public URL** or **Health URL** in a new tab when the row has one. Internal batch and engine health URLs are shown but are not reachable from the public internet.
7. Click **Refresh** to run the checks again. The checked time is the time of the last successful load.

## Status rules

- **Healthy** — An Amplify job succeeded and the public site responds, or ECS running tasks match the desired count and are above zero, or `/management/health` returns UP.
- **Failed** — The latest Amplify job failed, the public check returned HTTP 5xx, the health body is not UP, or ECS reports failed tasks with nothing running.
- **Not running** — Desired ECS tasks are zero, the service is missing, or an Amplify job is still running and the site does not respond.
- **Check unavailable** — The server could not decide. A successful public HTTP check is not labeled Healthy when the AWS job or ECS lookup was denied.

## Where each app runs

Amplify sites are in **us-east-2**. The Adwiise Agent service, batch jobs, and AI engine are in **us-east-1**, VPC `event-site-manager-dev-vpc`.

- Amplify rows name the app id, the API they call (`https://api.adwiiseagent.ai` or `https://api-dev.adwiiseagent.ai`), media bucket `eventapp-media-bucket` in us-east-2, and the RDS database reached through that API.
- Backend and batch rows name the ECS cluster and service, the load balancer, RDS `adwiise-agent-dev-postgres` or `adwiise-agent-prod-postgres` (database `adwiise_agent_db`), the ECR image when one is published, and the CloudWatch log group.
- Engine rows name the ECS service, internal load balancer, S3 inbox bucket `adwiise-agent-dev-engine-inbox-224674645062` or `adwiise-agent-prod-engine-inbox-224674645062`, and Bedrock in us-east-1. The engine posts to the API. It does not open the database itself.

Batch jobs and the AI engine use internal load balancers. The hub cannot call those health URLs. Their status comes from ECS running and desired task counts.

## When AWS lookups are denied

The page still shows the HTTPS result for public sites and both `/management/health` URLs. The AWS half of the row says the lookup is not allowed. That is not a failed deploy. The Amplify SSR role needs `amplify:ListJobs` and `amplify:GetJob` in us-east-2, and `ecs:DescribeServices` in us-east-1. Those actions are documented in the application-deployments AWS infrastructure README. Do not paste IAM keys into this screen.

Regenerate this guide after edits: `npm run help:guides -- --only platform-health`
