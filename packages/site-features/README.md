# @adwiise/site-features

Public-site features built once and shared by every satellite site. A site keeps its own
routing, layout, tenant ID and look; the package owns the fields, validation and flow.

Features:

- **manual checkout** (`@adwiise/site-features/manual-checkout`): `/events/[id]/manual-checkout` and its success page. Honors `event.manualPaymentPhoneRequired` (overridable via `options.requirePhone`, default `false`, since 0.13.1).
- **event registration** (`@adwiise/site-features/event-registration`, since 0.2.0): `/events/[id]/register` and its success page, with guests and up to two attachments.
- **focus groups** (`@adwiise/site-features/focus-groups`, since 0.3.0): `/focus-groups` body (`FocusGroupsList`) and `/focus-groups/[slug]` (`FocusGroupDetailPage`, `focusGroupMetadata`), with join, leave and guest interest.
- **calendar** (`@adwiise/site-features/calendar`, since 0.3.0): `CalendarClient` (month, week, day) and `loadCalendarMonth` / `loadCalendarEvents` (events that overlap the range).
- **executive team** (`@adwiise/site-features/team`, since 0.3.0): `ExecutiveTeam` body for `/team`.
- **sponsors** (`@adwiise/site-features/sponsors`, since 0.4.0): `/sponsors` body (`SponsorsList`: active sponsors by priorityRanking, search over name, company, tagline, description, type and searchText, 20 per page) and `/sponsors/[id]` (`SponsorDetailPage`, `sponsorMetadata`: banner from SPONSOR_BANNER media, contact and social links, gallery with a viewer; another tenant's or an inactive sponsor shows Not Found).
- **event agenda** (`@adwiise/site-features/event-agenda`, since 0.5.0; tabular program UI since 0.12.3): `EventAgenda` for the event details page: the agenda flyer (card with View/Download, or `flyerLayout="banner"`) and the published program as a **day-grouped table** (Time / Program / Details / Image; stacked cards on mobile). `parts` = all, program or flyer. Data: `loadEventAgenda` (event-agenda-items isPublished by sortOrder; event-medias isAgendaFlyer, newest). The site passes a `'use server'` `load` action (`src/lib/site-features/eventAgendaActions.ts`). Owned in this private package so satellites pick it up via `sync-sf` / version bump — do not fork a local Agenda UI on each site.
- **events list rules** (`@adwiise/site-features/events`, since 0.6.0): `eventListFilters({ view, today, dateFrom, dateTo })` and `todayInTimezone()`. Upcoming = not ended yet (`endDate >= today`, so events in progress stay listed), past = `endDate < today`, a date search lists events overlapping the range; today is the site's local date (America/New_York by default), not UTC.
- **gallery data rules** (`@adwiise/site-features/gallery`, since 0.7.0): `loadGalleryAlbums`, `loadGalleryEvents`, `loadGalleryAlbum`, `searchGalleryAlbums`, `searchGalleryEvents`, filter options, and the YouTube helpers. Tenant-only lists; public albums; active events; public media without official documents (50 per card, 100 per album); a direct album link of another tenant returns null. Each site's `src/app/gallery/ApiServerActions.ts` is a thin `'use server'` wrapper.
- **contact form** (`@adwiise/site-features/contact-form`, since 0.8.0): `validateContactForm` (name at least 2 characters, valid email, message at least 10 characters, consent), `buildContactMessage` (first/last name split, subject and phone folded into the body), `submitContactForm` (posts to `/api/proxy/contact-form-email` or a site's own endpoint, optional `toEmail`, treats `success: false` as a failure) and a ready-made `ContactForm` for sites without one. Each site keeps its own form markup and recipient.
- **sports** (`@adwiise/site-features/sports`, since 0.9.0): data rules for sports-type sites (reference: md-strikers). Roster and squads (`loadRoster`, `loadSquads`, `loadSquadMemberships`, `loadSquadCards` for the first-team carousel, `loadPlayerCards`), the player page (`loadPlayer`: another tenant's or an inactive member is not found; achievements grouped as medals, trophies, recognition, awards, caps; recent matches; per-sport profiles for cricket, football, basketball, volleyball, tennis and squash, badminton, table tennis and golf), leagues (`loadPublishedLeagues`, `loadLeagueBySlug`, `loadLeagueStandings`, `loadLeagueClubs`, `loadLeagueMatches`, `loadHomepageLeagueTables`, `loadLeagueCatalog`; published only), results and fixtures (`loadLastMatches`) and tournaments (`loadPublishedTournaments`, `loadTournamentBySlug`, `loadFeaturedTournament` when the tenant turned the header menu on). Pure rules: `publicPlayerName` (import placeholders such as "Player 4-01" fall back to the real name), `publishableText`, `isPublishableExecutive`, `groupAchievements`, `parseRecentMatches`, `splitMatchTitle`. A ready-made `StandingsTable` (sf-* classes, `showGoals` off for sports without goals) for sites without their own. Each site keeps its own club pages and calls these from thin `'use server'` wrappers.
- **facility rentals** (`@adwiise/site-features/facility-rentals`, since 0.10.0): public `/facilities` page (`FacilityRentalsPage`): the tenant's active public spaces (photo, capacity, address, cheapest rate) and a booking request form that creates a `REQUESTED` facility booking. The tenant comes from the site's `getTenantId()`, never the browser; on submit the server re-reads the space and rate plan, so the quote (hourly rate times hours, at least `minHours`; other rates flat), deposit and currency never come from the browser. Staff review requests on the hub at `/admin/facilities` (not in the package).
- **site feature flags** (`@adwiise/site-features/site-flags`, since 0.11.0): `loadSiteFeatureFlags(backend, fallback)` reads the per-tenant switches `facilityRentalsEnabled` (default off) and `guestCheckoutEnabled` (default on) from tenant_settings, which only platform super admins change in the hub admin. They replace `NEXT_PUBLIC_FACILITY_RENTALS_ENABLED`, `HUB_FACILITY_RENTALS_TENANT_IDS` and `GUEST_CHECKOUT_ENABLED`; the env value is used only when the backend does not return the field yet or the lookup fails. Never cached.
- **platform footer credit** (`@adwiise/site-features/platform-credit`, since 0.13.0): `PlatformCredit` dual lockup for Giventa Inc (parent) and Adwiise Agent (AI hosting), with logos and links to `giventa.com` / `adwiiseagent.ai`. Drop-in for the old “Powered by Giventa Inc., USA” footer strip. Props: `variant` (`onDark` | `onLight`), `align`, optional logo `src` overrides (defaults are absolute hub URLs).

## Using a feature in a satellite

```tsx
// src/app/events/[id]/manual-checkout/page.tsx
import { ManualCheckoutPage } from '@adwiise/site-features/manual-checkout';
import { getTenantId } from '@/lib/env';
import { manualCheckoutAdapter } from '@/lib/site-features/manualCheckoutAdapter';

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ManualCheckoutPage params={params} tenantId={getTenantId()} adapter={manualCheckoutAdapter} />;
}
```

The adapter connects the feature to the site's backend proxy (`fetchWithJwtRetry`,
`/api/proxy/*`). Its two actions must be the site's own `'use server'` functions.

Site setup, once:

1. `next.config`: add `'@adwiise/site-features'` to `transpilePackages` (the package ships TypeScript source).
2. Import `@adwiise/site-features/styles.css` once (for example in the route's `layout.tsx`).
3. Add a theme file that sets the `--sf-*` tokens (see below).

No Tailwind is needed: the package has its own CSS.

## Theming contract

A site can change the whole look without changing behaviour. Use the lightest level that works.

| Level | How | Example |
| --- | --- | --- |
| 1. Tokens | Set `--sf-*` variables on `:root` or a wrapper | `.my-flow { --sf-accent: var(--brand-orange); }` |
| 2. Hooks | Target the stable `sf-*` classes with one extra class | `.my-flow .sf-ticket-row { border-style: dashed; }` |
| 3. Classes per part | `SiteFeaturesProvider value={{ classNames: { card: 'my-card' } }}` | add site utility classes |
| 4. Components | `SiteFeaturesProvider value={{ components: { SubmitButton } }}` | the site's own button |

Rules in `styles.css` use one class each, no `!important`, and the defaults sit on
`:where(:root)`, so a site value always wins.

### Tokens

`--sf-font`, `--sf-heading-font`, `--sf-heading-weight`, `--sf-text`, `--sf-muted`,
`--sf-heading`, `--sf-page-bg`, `--sf-surface`, `--sf-surface-2`, `--sf-border`,
`--sf-row-bg`, `--sf-input-bg`, `--sf-accent`, `--sf-accent-hover`, `--sf-on-accent`, `--sf-accent-2`,
`--sf-tint`, `--sf-danger`, `--sf-danger-tint`, `--sf-warning`, `--sf-warning-tint`,
`--sf-success`, `--sf-success-tint`, `--sf-radius-card`, `--sf-radius-control`,
`--sf-radius-btn`, `--sf-shadow`, `--sf-max-width`, `--sf-page-inline`
(side padding; default `clamp(1rem, 2.5vw, 2rem)`). On viewports ≥1440px / 1920px / 2560px,
`--sf-max-width` steps up to 90rem / 105rem / 120rem so high-res screens keep modest gutters.

### Parts (hook classes)

`sf-root`, `sf-flyer`, `sf-card`, `sf-title`, `sf-section`, `sf-section-heading`,
`sf-ticket-row`, `sf-price`, `sf-qty-button`, `sf-summary-row`, `sf-label`, `sf-input`,
`sf-method-option`, `sf-alert`, `sf-notice`, `sf-submit-button`, `sf-details-grid`,
`sf-table`. States use `is-*` classes (`is-invalid`, `is-selected`, `is-sold-out`).
Sections also carry `data-sf-part` (`tickets`, `summary`, `contact`, `payment-method`,
`proof`, `buyer-notes`, `acknowledgment`). Renaming any of these is a breaking change.

### Slots (level 4)

`SubmitButton` (`{ busy, children, ...buttonProps }`) and `LocationDisplay` (`{ location }`).

## Options

`ManualCheckoutPage options`: `buyerNotes` (optional notes for the organizer, default `true`;
set `false` to hide), `soldOutImageSrc`, `eventsBasePath`.

`EventRegistrationPage options`: `registrationStatus` (status saved on a new registration,
default `"REGISTERED"`; use `"PENDING"` when the organizer reviews sign-ups), `attachments`
(default `true`), `guests` (default `true`), `eventsBasePath`.

### Event registration adapter

```tsx
// src/app/events/[id]/register/page.tsx
import { EventRegistrationPage } from '@adwiise/site-features/event-registration';
import { eventRegistrationAdapter } from '@/lib/site-features/eventRegistrationAdapter';

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return <EventRegistrationPage params={params} adapter={eventRegistrationAdapter} />;
}
```

`EventRegistrationAdapter`: `loadEvent`, `loadFlyerUrl?`, `loadPrefill?` (server side), and the
site's `'use server'` actions `register` (attendee plus guests; the site adds its tenant) and
`uploadAttachment?` (fields `file`, `attendeeId`, `eventId`). The success page takes
`EventRegistrationSuccessAdapter` (`loadEvent`, `loadFlyerUrl?`, `loadRegistration`).
Sites need `serverActions.bodySizeLimit` large enough for the attachments (the satellites use `50mb`).

### Facility rentals (opt-in)

```tsx
// src/app/facilities/page.tsx
import { FacilityRentalsPage } from '@adwiise/site-features/facility-rentals';
import { getTenantId } from '@/lib/env';
import { facilityRentalsAdapter, facilityRentalsOptions } from '@/lib/site-features/facilityRentalsAdapter';

export default function Page() {
  return <FacilityRentalsPage tenantId={getTenantId()} adapter={facilityRentalsAdapter} options={facilityRentalsOptions} />;
}
```

`FacilityRentalsAdapter` (all backend I/O, server side): `listPublicSpaces(tenantId)` (facility-spaces, isPublic and isActive), `listActiveRatePlans(tenantId)` (facility-rate-plans, isActive), `createBookingRequest(tenantId, payload)` (POST facility-bookings) and `submitBookingRequest(input)`, the site's own `'use server'` action, which returns `submitFacilityBookingRequest(backend, getTenantId(), input, options)`. Reference files in kcnj-temp: `src/lib/site-features/facilityRentalsBackend.ts`, `facilityRentalsActions.ts`, `facilityRentalsAdapter.ts`, `src/app/facilities/layout.tsx` (styles, theme, SiteFeaturesUI, the site's hero) and `page.tsx`.

`FacilityRentalsOptions`: `showPhoneField` (default `true`), `showOrganizationField` (default `true`), `requireRatePlan` (default `false`), `successMessage` (`{id}` = request number), `title`, `intro`, `hideHero` (when the site's layout already shows a hero), `currency` (default `USD`).

Site setup: add `'/facilities(.*)'` to the middleware public routes, and show a "Facility Rentals" link only when `NEXT_PUBLIC_FACILITY_RENTALS_ENABLED=true`. Parts: `data-sf-part` `hero`, `space-list`, `space`, `booking-form`, `estimate`, `success`; classes `sf-fr-*`.

## Backend access (since 0.3.0)

Focus groups, calendar, team and sponsors take an `SfBackend` (`@adwiise/site-features/core`) instead of a
per-feature adapter: `{ tenantId(), request(path, { method, body, contentType }) }`. The site's
`src/lib/site-features/backend.ts` implements it with `fetchWithJwtRetry` and `getApiBaseUrl`.
The package builds every URL and filter (and adds `tenantId.equals` to lists), so every site runs
the same queries. Write actions stay in the site's `'use server'` files, which call the package's
`joinFocusGroup`, `leaveFocusGroup` and `submitFocusGroupInterest` with the signed-in user id.

The calendar views use Tailwind utility classes, so each site's `tailwind.config` lists
`./vendor/site-features/src/**/*.{ts,tsx}` in `content`.
