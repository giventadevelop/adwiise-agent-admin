# Shared site features (@adwiise/site-features) — developer guidelines

Source of truth copy for Admin Help Chat generation (`npm run help:guides`).
Public HTML (same content, fuller): `/documentation/shared_site_features/SHARED_SITE_FEATURES_DEVELOPER_GUIDE.html`

## What it is

Satellite sites (kcnj-temp, kcnj-prod, mosc-temp, mcefee-temp, roy-and-bindu-productions, bst-school-demo, md-strikers and the hub) are forks of one Next.js template. Shared site features are public-site features built once in the private npm package `@adwiise/site-features` and embedded in each satellite with only its tenant ID (NEXT_PUBLIC_TENANT_ID), a small backend adapter, and its own theme. Features: manual checkout (`/events/[id]/manual-checkout` and its success page), event registration (`/events/[id]/register` and its success page, since 0.2.0), and since 0.3.0 focus groups (`/focus-groups` and `/focus-groups/[slug]`), the events calendar (`/calendar`) and the executive team page (`/team`); since 0.4.0 sponsors (`/sponsors`, `/sponsors/[id]`); since 0.5.0 the agenda on the event details page; since 0.9.0 sports data rules (roster, players, leagues, results, tournaments); since 0.10.0 Facility Rentals (`/facilities`, opt-in); since 0.13.0 platform footer credit (`platform-credit`: Giventa Inc parent + Adwiise Agent hosting, with logos).

Status (2026-04-11): package at version 0.13.0 (platform-credit). Each site vendors the package at `vendor/site-features` with the dependency `"@adwiise/site-features": "file:vendor/site-features"`, so Amplify needs no registry. Still per-site copies: ticket checkout (Stripe), payment success, donations, membership, the rest of the event details page, polls (poll logic is already identical on every site) and the gallery screens (their data rules are shared).

## Where the package lives

- Folder `packages/site-features/` inside the hub repo `giventadevelop/adwiise-agent-admin` (this admin app's repo), branch `feature/site-features-package`.
- Local checkout on HP-OMEN: git worktree `F:\project_workspace\adwiise-sf-wt`.
- It ships TypeScript source; satellites compile it with `transpilePackages: ['@adwiise/site-features']` in next.config.mjs.
- Entry points (package.json `exports`): `manual-checkout`, `event-registration`, `focus-groups`, `calendar`, `team`, `sponsors`, `event-agenda`, `events`, `gallery`, `contact-form`, `sports`, `facility-rentals`, `platform-credit`, `core`, `ui`, `styles.css` (each as `@adwiise/site-features/<name>`).
- Planned registry: GitHub Packages. The scope must match the GitHub owner, so publish as `@giventadevelop/site-features` and keep imports with an npm alias: `"@adwiise/site-features": "npm:@giventadevelop/site-features@^0.1.0"`.

## How it is injected into a satellite

- Dependency `@adwiise/site-features` in package.json and `transpilePackages` in next.config.mjs.
- Adapter `src/lib/site-features/<feature>Adapter.ts` (server-only) calls the backend with the site's fetchWithJwtRetry and getApiBaseUrl.
- Actions `src/lib/site-features/<feature>Actions.ts` ('use server') for browser-triggered writes; the tenant always comes from the site's env, never the browser.
- Route layout imports `@adwiise/site-features/styles.css` and `src/styles/site-features-theme.css`, and wraps the page in EventFlowShell and `src/components/site-features/SiteFeaturesUI.tsx`.
- Route page is one line: `<ManualCheckoutPage params={params} tenantId={getTenantId()} adapter={manualCheckoutAdapter} />`.
- Tickets and checkout layouts call `redirectIfManualOnly(eventId, adapter.loadEvent)` so MANUAL_ONLY events never show card payment. HYBRID events still show card checkout.

## SfBackend (since 0.3.0)

Newer features take one `SfBackend` object instead of a per-feature adapter: `{ tenantId(), request(path, { method, body, contentType }) }` returning `{ ok, status, data, total, text }`. Each site implements it once in `src/lib/site-features/backend.ts` (sfBackend) with fetchWithJwtRetry and getApiBaseUrl. The package builds every URL and filter and adds `tenantId.equals` to every list, so the queries are identical on every site. Browser writes still go through the site's 'use server' files (for example `focusGroupsActions.ts`, which passes the Clerk userId).

## Theming levels

1. Tokens: set `--sf-*` CSS variables (pilot sites map them to their `--flow-*` tokens from src/styles/public-flow.css).
2. Hook classes: target stable `sf-*` classes with one extra class.
3. Classes per part: `SiteFeaturesProvider value={{ classNames: { card: 'my-card' } }}`.
4. Component slots: `SiteFeaturesProvider value={{ components: { SubmitButton, LocationDisplay } }}`.
Renaming a hook class or `data-sf-part` is a breaking change. The package uses no Tailwind and no cascade layers.

**High-res / multi-screen page width:** shared `--sf-max-width` and `--sf-page-inline` (progressive breakpoints from 0.11.1) control gutters for all `.sf-container` flows. Cursor rule: `.cursor/rules/satellite_shared_private_package_site_features_responsive_page_width.mdc`. Hub `vendor/` edits are not live on satellites until `sync-sf.cmd` + commit/deploy of each site’s `vendor/site-features`.

## Local sync (until published)

Run `C:\Users\gain\sf-pilot\sync-sf.cmd`: it copies the package into each site's `vendor/site-features`, links `node_modules\@adwiise\site-features` to it and clears `.next\dev\cache`. Restart `npm run dev` with NODE_ENV cleared. After a version bump, edit the `vendor/site-features` version in each package-lock.json by hand (Windows npm drops libc fields), then commit vendor/ and the lockfile.

## Publishing and deploying

1. Bump the version (patch fix, minor new feature or option, major breaking change).
2. `npm publish` from the package folder with a token that has write:packages.
3. Each satellite gets an `.npmrc` with `@giventadevelop:registry=https://npm.pkg.github.com` and `//npm.pkg.github.com/:_authToken=${NPM_TOKEN}`, and an Amplify environment variable NPM_TOKEN (read:packages).
4. Install the new version in each satellite, commit package.json and package-lock.json, then the normal release flow (PR into main, fast-forward the release branch).
Deploy backend and SQL first: manual checkout needs the buyer_notes column, the event_manual_payment_method table (hand-run SQL; Liquibase is off on dev and prod) and the matching adwiise-agent-service release.

## Adding a new shared feature

1. Pick the most complete copy of the feature across the forks as the reference.
2. Create `packages/site-features/src/<feature>/index.ts` exporting only the public API, and add `"./<feature>": "./src/<feature>/index.ts"` to package.json exports.
3. Define a `<Feature>Adapter` interface for every backend read and write. Never import site files (`@/lib`, `@/types`, Clerk) from the package.
4. Add minimal `Sf*` types in src/types.ts.
5. Server page component calls the adapter (unstable_noStore, rethrow redirect errors); 'use client' components handle interaction; browser writes go to the site's 'use server' actions.
6. Style in src/styles/site-features.css with one `sf-*` class per rule, `var(--sf-*)` tokens, defaults on `:where(:root)`, `data-sf-part` on sections, class names through useSiteFeaturesUI(); add new parts to SfPart.
7. Per-site differences become `options` props with safe defaults (example: buyerNotes default true).
8. Document it in the package README.md and in this guide.
9. Wire one pilot site (adapter, actions, layout, one-line page, theme), run sync-sf.cmd, test, and delete the site's old copy of the feature.
10. Bump, publish, and roll out site by site.

## Event registration reference

- `EventRegistrationPage` (options: registrationStatus default REGISTERED, attachments, guests) and `EventRegistrationSuccessPage` from `@adwiise/site-features/event-registration`.
- Site adapter `src/lib/site-features/eventRegistrationAdapter.ts` (event, flyer, Clerk prefill, success record) and actions `eventRegistrationActions.ts` (register: POST /api/event-attendees then /api/event-attendee-guests with the site tenant; uploadAttachment: POST /api/event-attendee-attachments/upload, private S3, up to 2 files of 10MB).
- A duplicate registration shows "You have already registered for this event." roy-and-bindu-productions saves registrations as PENDING.

## Focus groups, calendar and team reference

- Focus groups: `FocusGroupsList({ backend })` and `FocusGroupDetailPage({ params, adapter })` with `focusGroupMetadata`. The list shows active groups by name with each group's next 3 upcoming linked events (from /api/event-focus-groups). The detail page shows member count, organisers (role EXECUTIVE or ORGANISER; emails only to active members), member and media galleries, Join/Leave (PENDING members see Request pending; Leave only deletes the user's own membership) and the interest form for guests.
- Calendar: `CalendarClient` takes a `loadMonth` server action; events are loaded with the overlap rule startDate <= range end and endDate >= range start, so multi-month events show in every month. Its views use Tailwind, so each site's tailwind.config content includes `./vendor/site-features/src/**/*.{ts,tsx}`.
- Team: `ExecutiveTeam({ backend, intro, placeholderImage })` reads /api/executive-committee-team-members (active, sorted by priorityOrder) and opens a profile dialog per member. roy-and-bindu-productions has no team page.

## Sponsors and event agenda reference

- Sponsors (since 0.4.0): /sponsors and /sponsors/[id] use SponsorsList and SponsorDetailPage from @adwiise/site-features/sponsors: active sponsors by priorityRanking, search over name, company, tagline, description, type and searchText, 20 per page; detail shows the SPONSOR_BANNER media (else bannerImageUrl), contact and social links and a gallery viewer; another tenant's or an inactive sponsor shows Not Found.
- Event agenda (0.5.0): the event details page renders EventAgenda from @adwiise/site-features/event-agenda with the site action src/lib/site-features/eventAgendaActions.ts. It shows the agenda flyer (event-medias isAgendaFlyer, newest; card with View and Download, kcnj-prod uses flyerLayout banner) and the published agenda items by sortOrder grouped by day. kcnj-temp and bst-school-demo had no agenda before; roy-and-bindu-productions showed the flyer twice.

- Events list rule (0.6.0): every events list uses eventListFilters and todayInTimezone from @adwiise/site-features/events. Upcoming = active events that have not ended (endDate >= today), so events already in progress stay listed; past = endDate < today; a date search lists events overlapping the range; today is the US-local date (America/New_York), not UTC.

- Gallery rules (0.7.0): each site keeps its /gallery screens, but src/app/gallery/ApiServerActions.ts is now a thin server wrapper over @adwiise/site-features/gallery, so every site loads albums, event galleries, media and search the same way: tenant-scoped albums and events, public media only, event official documents excluded, up to 50 media per event card and 100 per album, album search and filters with the same contains rules, and an album from another tenant is not shown. YouTube helpers (src/lib/gallery/youtubeMedia.ts) re-export from the package.

- Sports (0.9.0): sports-type sites (md-strikers) load the roster, squads, player pages, leagues, standings, fixtures, results and tournaments through @adwiise/site-features/sports: loadRoster, loadSquads, loadSquadMemberships, loadSquadCards (first-team carousel), loadPlayerCards, loadPlayer (another tenant's or an inactive member is not found; achievements grouped as medals, trophies, recognition, awards and caps; recent matches; per-sport profiles), loadPublishedLeagues, loadLeagueBySlug, loadLeagueStandings, loadLeagueClubs, loadLeagueMatches, loadHomepageLeagueTables and loadLeagueCatalog (published leagues only), loadLastMatches (result and fixture cards), and loadPublishedTournaments, loadTournamentBySlug and loadFeaturedTournament. The club pages keep their own design; StandingsTable is a ready-made league table for a new sports site.

- Facility rentals (0.10.0, opt-in): /facilities on a satellite lists the tenant's active public spaces and a booking request form (FacilityRentalsPage from @adwiise/site-features/facility-rentals). The site supplies a FacilityRentalsAdapter (listPublicSpaces, listActiveRatePlans, createBookingRequest and its own 'use server' submitBookingRequest) and a one-line page; the tenant always comes from getTenantId(). The server re-reads the space and rate plan, so the quote (hourly rate times hours, at least minHours; other rates flat), deposit and currency never come from the browser, and the booking is saved as REQUESTED. Staff approve or deny on the hub at /admin/facilities (not in the package). To opt a site in: copy src/lib/site-features/facilityRentalsBackend.ts, facilityRentalsActions.ts, facilityRentalsAdapter.ts and src/app/facilities from kcnj-temp, add '/facilities(.*)' to the middleware public routes, and set NEXT_PUBLIC_FACILITY_RENTALS_ENABLED=true to show the Facility Rentals link. Pilot: kcnj-temp (Features menu). Options: showPhoneField, showOrganizationField, requireRatePlan, successMessage, title, intro, hideHero, currency. Tenants without a website: the hub also embeds the same package page at /t/<tenantId>/facilities (public, multi-tenant). The hub validates the path tenant on the server (tenant settings exist, website not suspended, at least one active public space, optional HUB_FACILITY_RENTALS_TENANT_IDS allowlist; otherwise 404), sends X-Tenant-ID = path tenant on every call, and its booking action closes over the validated tenant and re-checks it before creating the REQUESTED booking. /admin/facilities shows a copyable Public booking link for the selected tenant. Hub files: src/app/t/[tenantId]/facilities, src/lib/site-features/facilityRentals*.ts and hubFacilityRentalsTenant.ts; the hub vendors the package in vendor/site-features like the satellites.

- md-strikers (2026-12-05): the sports team site now uses the package too: manual checkout, event registration, focus groups, calendar, event agenda, events, gallery and contact rules, guest card checkout, and the sports rules. Its club pages (sports team, executive team, sponsors) keep their own design.

- Contact form (0.8.0): every public contact form uses @adwiise/site-features/contact-form. validateContactForm checks name (at least 2 characters), a valid email, a message of at least 10 characters and the consent box; buildContactMessage splits first and last name and adds subject and phone to the message body; submitContactForm must post to `/api/proxy/contact-form-email` (backend `/api/contact-form-email/send` → batch `ContactFormEmailJobService`) so branding comes from Tenant Settings: `emailHeaderImageUrl` (fallback `logoImageUrl`) and `emailFooterHtmlUrl` (`{{LOGO_URL}}` → logo). Do **not** use `/api/proxy/contact-form-email/send-html` for public contact (that path is for legacy mosc-redesign email lab tools only and skips tenant footer HTML). Each site keeps its own form design. Recipients stay per site: kcnj-prod, mcefee-temp and roy-and-bindu-productions pass `toEmail` sales@giventa.com; kcnj-temp, mosc-temp, bst-school-demo and md-strikers use the tenant CONTACT inbox (or their own `toEmail` where set). mosc-temp `/contact` shows the ready-made ContactForm.

- Platform footer credit (0.13.0): replace the old “Powered by Giventa Inc., USA / www.giventa.com” strip with `PlatformCredit` from `@adwiise/site-features/platform-credit`. Dual logos + text: Giventa Inc (parent company → `https://www.giventa.com`) and Adwiise Agent (AI hosting → `https://www.adwiiseagent.ai`). Props: `variant` (`onDark` | `onLight`), `align` (`start` | `center`), optional logo URL overrides. Default logo URLs are absolute on `adwiiseagent.ai` so satellites need no local PNG copies. Wire into each site’s Footer (and Mosc/Syro/FcUnited variants that showed the Giventa strip). Hub: `src/components/Footer.tsx`. Sync via `vendor/site-features` (or `sync-sf.cmd` from the package worktree).

- Payment flows (checked 2026-12-05): ticket checkout (Stripe), payment success, event donations and membership are kept as identical copies on every satellite rather than in the package. Compared with kcnj-prod they match line for line apart from page design; roy-and-bindu-productions was brought in line (request-host URLs on the success and donation pages) and tested with a Stripe test-mode checkout. When you fix a payment file, copy the same change to every satellite. Stripe ticket checkout stays site-owned (not ported into the package) but its content wrappers use `--sf-max-width` / `--sf-page-inline` (checkout layout imports package `styles.css` + `site-features-theme.css`) so wide-screen gutters match manual-checkout / register.

- Guest card checkout (2026-12-05): on every satellite, visitors can buy event tickets by card without signing in. src/middleware.ts opens /api/stripe/event-checkout, /api/stripe/payment-intent and /event/success when GUEST_CHECKOUT_ENABLED is not "false" (default on; set GUEST_CHECKOUT_ENABLED=false in a site environment to require sign-in again). Donations were already public. Membership checkout still requires sign-in. /api/stripe/event-checkout now prices every ticket from the backend ticket types (active, same event, tenant-scoped, quantity 1-100) and ignores prices sent by the browser.

## Manual checkout reference

- Required: first name, last name, email (and phone number when the event has `manualPaymentPhoneRequired` enabled in the Event form, since 0.13.1). Optional buyer notes (buyer_notes varchar(1000)), shown by default.
- Methods shown: the event's accepted methods from table event_manual_payment_method, edited in admin at `/admin/events/[id]/manual-payment-methods` (Manual Payment Methods tile on the event page). If the event has none: the tenant's manual payment provider rows; if none: all six methods (Zelle, Venmo, Cash App, cash, check, other).
- Each method can carry pay-to name (for example who a check is payable to), a handle (Zelle email or phone, Venmo or Cash App handle) and instructions. Buyers see a "How to pay" panel with copy buttons; the request stores payment_handle and payment_instructions.
- Backend: GET/PUT `/api/event-manual-payment-methods/event/{eventId}`, buyer view GET `/api/event-manual-payment-methods/event/{eventId}/checkout`.
