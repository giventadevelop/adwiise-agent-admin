export type ClerkEnvironment = 'PRODUCTION' | 'DEVELOPMENT' | 'LOCAL';

/**
 * The Clerk environment this deployment signs users up in, stored on user_profile.clerk_environment.
 * Live Clerk keys mean PRODUCTION. Test keys mean LOCAL on localhost and DEVELOPMENT on a hosted dev site.
 * Returns undefined when no Clerk key is configured.
 */
export function currentClerkEnvironment(): ClerkEnvironment | undefined {
  const key =
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ||
    process.env.AMPLIFY_NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ||
    '';
  if (key.startsWith('pk_live_')) return 'PRODUCTION';
  if (!key.startsWith('pk_test_')) return undefined;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.AMPLIFY_NEXT_PUBLIC_APP_URL || '';
  return /localhost|127\.0\.0\.1/.test(appUrl) ? 'LOCAL' : 'DEVELOPMENT';
}

/** Spread into a new user_profile payload: adds clerkEnvironment when it is known. */
export function clerkEnvironmentField(): { clerkEnvironment?: ClerkEnvironment } {
  const clerkEnvironment = currentClerkEnvironment();
  return clerkEnvironment ? { clerkEnvironment } : {};
}
