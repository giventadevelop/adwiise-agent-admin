import { Inter } from "next/font/google";
import "./globals.css";
import { ClerkProvider } from "@clerk/nextjs";
// NOTE: Using Clerk SDK for OAuth (works with custom Google credentials)
// Backend webhook syncs users to multi-tenant system
import TrpcProvider from "@/lib/trpc/Provider";
import Script from "next/script";
import Header from "../components/Header";
import Footer from "../components/Footer";
import PaginationScrollToTop from "../components/PaginationScrollToTop";
import MobileDebugConsole from "../components/MobileDebugConsole";
import { TenantSettingsProvider } from "../components/TenantSettingsProvider";
import { headers } from "next/headers";
import { auth, currentUser } from "@clerk/nextjs/server";
import { getApiBaseUrl, getAppUrl, getRequestOriginFromHeaders, getTenantIdOptional } from "@/lib/env";
import { fetchWithJwtRetry } from "@/lib/proxyHandler";
import { logServerFetchFailure } from "@/lib/logServerFetchFailure";
import { getAllowedRedirectOrigins, isKnownSatelliteHost } from "@/lib/satelliteConfig";
import { getMergedSatelliteConfigs } from "@/lib/satelliteConfigRuntime";
import { fetchFooterContactPropsServer } from "@/app/ApiServerActions";
import { profileHasAdminRole } from "@/lib/utils";
import { fetchAccessRoles } from "@/app/admin/access-catalogs/ApiServerActions";
import { pickAllUserProfiles, pickFirstUserProfile } from "@/lib/pickFirstUserProfile";
import { clerkEnvironmentField } from "@/lib/clerkEnvironment";
import { buildClerkProfileInsert, decideClerkProfileIdentity, shouldCreateProfileOnSignIn } from "@/lib/clerkProfileIdentity";
import { fetchAdminAccessForClerkUser } from "@/app/admin/adminAccessServer";
import { BRAND_APP_URL, BRAND_NAME, BRAND_OG_IMAGES, BRAND_PRIMARY_HOST, BRAND_TAGLINE } from "@/lib/brand";
import type { Metadata } from "next";
import SuspendedSitePage from "@/components/suspension/SuspendedSitePage";
import { getTenantSuspension } from "@/lib/tenantSuspension/server";
import { isExemptFromWebsiteSuspension } from "@/lib/tenantSuspension/types";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || BRAND_APP_URL),
  title: { default: BRAND_NAME, template: `%s | ${BRAND_NAME}` },
  description: BRAND_TAGLINE,
  applicationName: BRAND_NAME,
  openGraph: {
    type: 'website',
    siteName: BRAND_NAME,
    title: BRAND_NAME,
    description: BRAND_TAGLINE,
    images: [...BRAND_OG_IMAGES],
  },
  twitter: {
    card: 'summary_large_image',
    title: BRAND_NAME,
    description: BRAND_TAGLINE,
    images: BRAND_OG_IMAGES.map((img) => img.url),
  },
};

// CRITICAL: Mark layout as dynamic to prevent Next.js 15+ from detecting headers() access during static analysis
// This allows headers() to be called without triggering the "headers() should be awaited" error
export const dynamic = 'force-dynamic';
export const dynamicParams = true;
export const revalidate = 0;

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Satellite domain configuration for multi-domain support
  // Primary domain: Read from NEXT_PUBLIC_PRIMARY_DOMAIN env variable
  // Satellite domains: Read from NEXT_PUBLIC_CLERK_DOMAIN and NEXT_PUBLIC_APP_URL env variables
  // IMPORTANT: Only apply satellite config in production, not in development (localhost)

  // CRITICAL: Next.js 15+ requires headers() to be fully resolved before any iteration or access
  // For public routes, we still need headers() to determine route type, but Next.js 15 will log a warning
  // This warning is expected for public routes and can be ignored in TestSprite/Playwright tests
  // The page will still render correctly despite the console warning
  const headersList = await headers();
  /** Same host:port as this request — required for server fetch to /api/proxy when dev port ≠ NEXT_PUBLIC_APP_URL */
  const sameOriginApiBase = getRequestOriginFromHeaders(headersList) || getAppUrl();
  const hostname = headersList.get('host') || '';
  const pathname = headersList.get('x-pathname') || '';

  // Define public routes that don't require authentication checks
  // These routes can skip auth() calls to avoid Next.js 15+ headers() async errors
  const publicRoutePatterns = [
    /^\/$/,
    /^\/sign-in/,
    /^\/sign-up/,
    /^\/sso-callback/,
    /^\/auth\/signout-redirect/,
    /^\/api\/webhooks/,
    /^\/api\/public/,
    /^\/api\/proxy/,
    /^\/api\/event\/success/,
    /^\/api\/membership\/success/,
    /^\/membership\/success/,
    /^\/membership\/qr/,
    /^\/api\/diagnostic/,
    /^\/api\/logs/,
    /^\/events/,
    /^\/sponsors/,
    /^\/gallery/,
    /^\/about/,
    /^\/contact/,
    /^\/polls/,
    /^\/charity-theme/,
    /^\/calendar/,
    /^\/focus-groups/,
    /^\/pricing/,
    /^\/home/,
    /^\/t\/[^/]+\/facilities/,
  ];

  // Check if this is a public route
  // If pathname is empty (header not set) or headers() failed, default to treating as public route to avoid auth errors
  // This ensures TestSprite/Playwright tests can run on public pages without headers() errors
  const isPublicRoute = !pathname || publicRoutePatterns.some(pattern => pattern.test(pathname));

  // Get primary domain from environment variable
  const primaryDomain = process.env.NEXT_PUBLIC_PRIMARY_DOMAIN || BRAND_PRIMARY_HOST;

  // Get satellite domain from environment variable
  const satelliteDomain = process.env.NEXT_PUBLIC_CLERK_DOMAIN || 'www.mosc-temp.com';
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || '';

  const satelliteConfigs = await getMergedSatelliteConfigs();
  const isSatellite = isKnownSatelliteHost(hostname, satelliteConfigs);

  // Clerk v7 / Core 3: proxyUrl is no longer needed on ClerkProvider.
  // The frontendApiProxy option in clerkMiddleware handles all FAPI proxying automatically
  // with proper headers (Clerk-Proxy-Url, Clerk-Secret-Key, X-Forwarded-For).

  // Satellite domains must redirect to primary domain for authentication
  const clerkProps = isSatellite
    ? {
      isSatellite: true,
      domain: satelliteDomain, // Use env var to match DNS record
      signInUrl: `https://${primaryDomain}/sign-in`,
      signUpUrl: `https://${primaryDomain}/sign-up`,
      afterSignOutUrl: '/', // Clerk v7: afterSignOutUrl moved from UserButton to provider
    }
    : {
      // Primary domain allows redirects from all satellites (DB + cache, fallback JSON)
      allowedRedirectOrigins: [
        ...(sameOriginApiBase ? [sameOriginApiBase] : []),
        ...(appUrl && appUrl !== sameOriginApiBase ? [appUrl] : []),
        ...getAllowedRedirectOrigins(satelliteConfigs),
      ],
      afterSignOutUrl: '/', // Clerk v7: afterSignOutUrl moved from UserButton to provider
    };

  // Admin menu is on every page, including public routes and sign-in.
  let isTenantAdmin = false;

  if (pathname) {
    try {
      // CRITICAL: Call auth() immediately after awaiting headers() to ensure proper async context
      // Do not call any other async functions before auth() completes
      let userId: string | null = null;
      let currentUserData: any = null;
      try {
        // Call auth() first - it internally uses headers() which we've already awaited
        const authResult = await auth();
        userId = authResult?.userId || null;
        console.log('[Layout] 🔍 Auth check result:', { userId, hasUserId: !!userId });

        // CRITICAL: Only call currentUser() after auth() completes successfully
        // This ensures headers() async context is properly maintained
        if (userId) {
          try {
            currentUserData = await currentUser();
          } catch (currentUserError: any) {
            // Handle currentUser() errors gracefully - it also uses headers() internally
            if (currentUserError?.message?.includes('headers()') || currentUserError?.message?.includes('sync-dynamic-apis')) {
              console.warn('[Layout] currentUser() skipped due to Next.js 15+ headers() async requirement:', currentUserError.message);
              currentUserData = null;
            } else {
              throw currentUserError;
            }
          }
        }
      } catch (authError: any) {
        // Handle Next.js 15+ headers() await error gracefully
        if (authError?.message?.includes('headers()') || authError?.message?.includes('sync-dynamic-apis')) {
          console.warn('[Layout] Auth check skipped due to Next.js 15+ headers() async requirement:', authError.message);
          userId = null;
          currentUserData = null;
        } else {
          throw authError;
        }
      }

      if (userId) {
        const baseUrl = sameOriginApiBase;
        const apiBase = getApiBaseUrl();
        const tenantId = getTenantIdOptional();
        const grantsAdminRoles = new Set<string>();
        try {
          const catalogRoles = await fetchAccessRoles(tenantId);
          for (const role of catalogRoles) {
            if (role.isActive !== false && role.grantsAdmin && role.code) {
              grantsAdminRoles.add(role.code);
            }
          }
        } catch (catalogError) {
          console.error('[Layout] Access role catalog lookup failed:', catalogError);
        }
        console.log('[Layout] 🔍 Fetching user profile:', { userId, baseUrl, apiBase, tenantId });

        // Step 1: Check if userId exists in the active tenant (direct backend, not Next self-proxy)
        const profileQuery = new URLSearchParams({
          'userId.equals': userId,
          size: '1',
        });
        if (tenantId) {
          profileQuery.set('tenantId.equals', tenantId);
        }
        const url = `${apiBase}/api/user-profiles?${profileQuery.toString()}`;
        console.log('[Layout] 🔍 Profile fetch URL:', url);
        const resp = await fetchWithJwtRetry(url, { cache: 'no-store', headers: { 'Content-Type': 'application/json' } });
        console.log('[Layout] 🔍 Profile fetch response:', { status: resp.status, ok: resp.ok });

        if (resp.ok) {
        const p = pickFirstUserProfile(await resp.json());

        if (!p) {
          // Step 2: Profile not found by userId — check if email exists (different userId case)
          // CRITICAL: Use currentUserData from above instead of calling currentUser() again
          try {
            const u = currentUserData; // Use already-fetched currentUser data
            const userEmail = u?.emailAddresses?.[0]?.emailAddress || '';

            if (userEmail) {
              // Check for existing profile with same email in the active tenant
              const emailQuery = new URLSearchParams({
                'email.equals': userEmail,
                size: '20',
                sort: 'id,asc',
              });
              if (tenantId) {
                emailQuery.set('tenantId.equals', tenantId);
              }
              const emailCheckUrl = `${apiBase}/api/user-profiles?${emailQuery.toString()}`;
              const emailResp = await fetchWithJwtRetry(emailCheckUrl, { cache: 'no-store', headers: { 'Content-Type': 'application/json' } });

              if (emailResp.ok) {
                const emailRows = pickAllUserProfiles(await emailResp.json());
                const decision = decideClerkProfileIdentity(emailRows, userId);
                const matched = emailRows.find((row) => row.userId === userId || row.clerkUserId === userId);

                if (decision.action === 'use' && matched) {
                  isTenantAdmin = profileHasAdminRole(matched, grantsAdminRoles);
                } else if (decision.action === 'patch') {
                  const existingProfile = decision.row;
                  console.log('[Layout] Production pool updating userId on the email row', existingProfile.id);

                  const updatePayload: Record<string, unknown> = {
                    id: existingProfile.id,
                    userId: userId,
                    clerkUserId: userId,
                    tenantId: existingProfile.tenantId,
                    updatedAt: new Date().toISOString(),
                    ...(!existingProfile.clerkEnvironment ? clerkEnvironmentField() : {}),
                  };

                  if (!existingProfile.firstName || existingProfile.firstName.trim() === '') {
                    if (u?.firstName && u.firstName.trim() !== '') {
                      updatePayload.firstName = u.firstName;
                    }
                  }
                  if (!existingProfile.lastName || existingProfile.lastName.trim() === '') {
                    if (u?.lastName && u.lastName.trim() !== '') {
                      updatePayload.lastName = u.lastName;
                    }
                  }
                  if (!existingProfile.email || existingProfile.email.trim() === '') {
                    if (userEmail && userEmail.trim() !== '') {
                      updatePayload.email = userEmail;
                    }
                  }
                  if (!existingProfile.profileImageUrl || existingProfile.profileImageUrl.trim() === '') {
                    if (u?.imageUrl && u.imageUrl.trim() !== '') {
                      updatePayload.profileImageUrl = u.imageUrl;
                    }
                  }

                  const updateRes = await fetchWithJwtRetry(`${apiBase}/api/user-profiles/${existingProfile.id}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/merge-patch+json' },
                    body: JSON.stringify(updatePayload),
                  });

                  if (updateRes.ok) {
                    const updated = await updateRes.json();
                    isTenantAdmin = profileHasAdminRole(updated, grantsAdminRoles);
                  } else {
                    const errorText = await updateRes.text();
                    console.error('[Layout] Failed to update userId:', updateRes.status, errorText);
                  }
                } else if (!shouldCreateProfileOnSignIn()) {
                  console.log('[Layout] All-tenants admin hub: not creating a profile in its own tenant for', userId);
                } else {
                  console.log('[Layout] Inserting profile for Clerk user', userId);
                  const payload = buildClerkProfileInsert({
                    userId,
                    email: userEmail,
                    tenantId: tenantId || '',
                    firstName: u?.firstName,
                    lastName: u?.lastName,
                    imageUrl: u?.imageUrl,
                    sibling: decision.action === 'insert' ? decision.sibling : undefined,
                  });

                  const createRes = await fetch(`${baseUrl}/api/proxy/user-profiles`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                  });

                  if (!createRes.ok) {
                    console.error('[Layout] Failed to create user profile:', createRes.status);
                  } else {
                    const created = await createRes.json().catch(() => null);
                    isTenantAdmin = profileHasAdminRole(created ?? payload, grantsAdminRoles);
                    console.log('[Layout] Successfully created new user profile');
                  }
                }
              }
            } else {
              // No email available, cannot check or create profile
              console.warn('[Layout] User has no email address, skipping profile creation');
            }
          } catch (err) {
            logServerFetchFailure('Layout profile create/update', err);
          }
        } else {
          // Step 5: Profile found by userId + tenantId - check admin status
          console.log('[Layout] 🔍 Profile data:', {
            id: p?.id,
            userId: p?.userId,
            email: p?.email,
            userRole: p?.userRole,
            userStatus: p?.userStatus,
            tenantId: p?.tenantId,
            clerkEnvironment: p?.clerkEnvironment || '(null)',
            rawProfile: JSON.stringify(p, null, 2)
          });
          // Backfill clerk_environment when Amplify previously created the row without it
          if (p?.id && !p.clerkEnvironment) {
            const envField = clerkEnvironmentField();
            if (envField.clerkEnvironment) {
              try {
                await fetchWithJwtRetry(`${apiBase}/api/user-profiles/${p.id}`, {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/merge-patch+json' },
                  body: JSON.stringify({
                    id: p.id,
                    clerkEnvironment: envField.clerkEnvironment,
                    updatedAt: new Date().toISOString(),
                  }),
                });
                console.log('[Layout] Backfilled clerkEnvironment:', envField.clerkEnvironment);
              } catch (backfillErr) {
                console.warn('[Layout] clerkEnvironment backfill failed:', backfillErr);
              }
            }
          }
          isTenantAdmin = profileHasAdminRole(p, grantsAdminRoles);
          console.log('[Layout] ✅ Found existing profile. Admin status:', {
            isTenantAdmin,
            userRole: p?.userRole,
            roleMatch: profileHasAdminRole(p, grantsAdminRoles),
            roleType: typeof p?.userRole,
            roleValue: JSON.stringify(p?.userRole)
          });
        }
        }

        // Hub: env-tenant profile may be MEMBER while another tenant row is ADMIN.
        if (!isTenantAdmin) {
          const access = await fetchAdminAccessForClerkUser(
            userId,
            currentUserData?.emailAddresses?.[0]?.emailAddress,
          );
          isTenantAdmin = access.isAdmin;
          console.log('[Layout] Cross-tenant admin allowlist:', {
            isTenantAdmin,
            isPlatformSuperAdmin: access.isPlatformSuperAdmin,
            allowedTenantIds: access.allowedTenantIds,
          });
        }
      }
    } catch (e) {
      // Fail closed (no admin) on error
      logServerFetchFailure('Layout admin status', e);
      isTenantAdmin = false;
    }
  }

  console.log('[Layout] 🔍 Final admin status:', { isTenantAdmin, isPublicRoute, pathname });

  // Public website suspended by a platform super admin: show a neutral page instead of the site.
  // Sign-in, /admin (it has its own dashboard check) and API routes keep working.
  const websiteSuspended =
    !isExemptFromWebsiteSuspension(pathname) && (await getTenantSuspension(getTenantIdOptional())).website;

  const footerContact = websiteSuspended ? null : await fetchFooterContactPropsServer();

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Header Design System Fonts - DM Serif Display + Plus Jakarta Sans */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Epilogue:wght@300;400;500;600;700&family=Sora:wght@400;500;600;700&display=swap" rel="stylesheet" />
        <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.15.4/css/all.min.css" />
      </head>
      <body className={inter.className + " flex flex-col min-h-screen"} suppressHydrationWarning>
        {/* Clerk v7 / Core 3: ClerkProvider must be inside <body>, not wrapping <html> */}
        <ClerkProvider
          publishableKey={process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY}
          {...clerkProps}
        >
          <PaginationScrollToTop />
          <TrpcProvider>
            {websiteSuspended ? (
              <SuspendedSitePage />
            ) : (
              <TenantSettingsProvider>
                <Header hideMenuItems={false} isTenantAdmin={isTenantAdmin} />
                <div className="flex-1 flex flex-col">
                  {children}
                </div>
                <Footer contact={footerContact ?? undefined} />
              </TenantSettingsProvider>
            )}
          </TrpcProvider>
        </ClerkProvider>
        <Script
          id="hcaptcha-config"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              window.hcaptchaConfig = {
                passive: true,
                usePassiveEventListeners: true
              };
            `,
          }}
        />
        {/* Givebutter Widget Script */}
        <Script
          id="givebutter-widget"
          src="https://widgets.givebutter.com/latest.umd.cjs?acct=mKoUpYQebNsn6RqA&p=other"
          strategy="afterInteractive"
          async
        />
        {/* Mobile Debug Console - Always available for log copying, even on error pages */}
        <MobileDebugConsole />
      </body>
    </html>
  );
}
