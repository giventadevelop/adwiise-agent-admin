export type ClerkEnvironment = 'PRODUCTION' | 'DEVELOPMENT' | 'LOCAL';

function readClerkPublishableKey(): string {
  return (
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ||
    process.env.AMPLIFY_NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ||
    process.env.CLERK_PUBLISHABLE_KEY ||
    process.env.AMPLIFY_CLERK_PUBLISHABLE_KEY ||
    ''
  );
}

function readClerkSecretKey(): string {
  return process.env.CLERK_SECRET_KEY || process.env.AMPLIFY_CLERK_SECRET_KEY || '';
}

function readAppUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.AMPLIFY_NEXT_PUBLIC_APP_URL ||
    process.env.NEXT_PUBLIC_CLERK_FRONTEND_API ||
    process.env.AMPLIFY_NEXT_PUBLIC_CLERK_FRONTEND_API ||
    process.env.NEXT_PUBLIC_CLERK_FRONTEND_API_URL ||
    process.env.AMPLIFY_NEXT_PUBLIC_CLERK_FRONTEND_API_URL ||
    ''
  );
}

function isLocalHost(url: string): boolean {
  return /localhost|127\.0\.0\.1/.test(url);
}

function isDevHost(url: string): boolean {
  return (
    url.includes('clerk.dev.') ||
    url.includes('://dev.adwiiseagent.ai') ||
    url.includes('://dev-satellite.adwiiseagent.ai')
  );
}

/**
 * The Clerk environment this deployment signs users up in, stored on user_profile.clerk_environment.
 * Live Clerk keys mean PRODUCTION. Test keys mean LOCAL on localhost and DEVELOPMENT on a hosted dev site.
 * Returns undefined only when no Clerk key / host signal is available.
 */
export function currentClerkEnvironment(): ClerkEnvironment | undefined {
  const publishable = readClerkPublishableKey();
  if (publishable.startsWith('pk_live_')) return 'PRODUCTION';
  if (publishable.startsWith('pk_test_')) {
    const appUrl = readAppUrl();
    return isLocalHost(appUrl) ? 'LOCAL' : 'DEVELOPMENT';
  }

  // Amplify SSR often exposes only the secret at runtime when NEXT_PUBLIC_* was build-inlined for the browser.
  const secret = readClerkSecretKey();
  if (secret.startsWith('sk_live_')) return 'PRODUCTION';
  if (secret.startsWith('sk_test_')) {
    const appUrl = readAppUrl();
    return isLocalHost(appUrl) ? 'LOCAL' : 'DEVELOPMENT';
  }

  // Last resort: infer from known app / Clerk frontend hosts (still better than null in Manage Users).
  const appUrl = readAppUrl();
  if (!appUrl) return undefined;
  if (isLocalHost(appUrl)) return 'LOCAL';
  if (isDevHost(appUrl)) return 'DEVELOPMENT';
  if (/^https?:\/\//i.test(appUrl)) return 'PRODUCTION';
  return undefined;
}

/** Spread into a new user_profile payload: adds clerkEnvironment when it is known. */
export function clerkEnvironmentField(): { clerkEnvironment?: ClerkEnvironment } {
  const clerkEnvironment = currentClerkEnvironment();
  return clerkEnvironment ? { clerkEnvironment } : {};
}
