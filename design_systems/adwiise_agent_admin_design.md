# Adwiise Agent Hub Homepage Design System

Design reference for the public homepage at `/`. The page is the admin hub landing (`HubLanding`), not a tenant public site. It does not load events, sponsors, team, or other tenant-scoped homepage data.

| Item | Value |
| --- | --- |
| Route | `/` (`src/app/page.tsx`) |
| Page component | `src/components/hub-landing/HubLanding.tsx` |
| Shared chrome | `src/components/Header.tsx`, `src/components/Footer.tsx` |
| Brand tokens | `src/lib/brand.ts` |
| Last documented from source | November 2026 |

---

## 1. Project Overview

Adwiise Agent is a multi-tenant platform that onboards, brands, and operates public websites for communities, schools, sports teams, churches, and related organizations. Each organization gets a site on its own domain. Staff manage those sites from one admin hub.

The homepage sells that idea. It is a static marketing page:

- Headline: “Many sites. One platform.”
- Proof: four live sites (Kerala Center, MD Strikers, MCEFEE, school template).
- Product story: site types, a five-step turnaround, payments, media, and Giventa as the operator.
- Entry: a Clerk-aware button that says **Sign in** or **Open admin hub**.

The page background is a saturated magenta (`#A3124F`) with a faint white grid. Content sits on cream, cyan, pink, and lavender cards with hard offset shadows. A CSS-only 3D scene shows tenant sites orbiting an admin hub.

The root layout still wraps the page in the shared header and footer. On `/`, `/about`, and `/contact`, both chrome pieces switch to the hub magenta treatment so the page reads as one surface.

---

## 2. Design Goals

| Goal | How the homepage does it |
| --- | --- |
| Explain the product in one screen | Hero states the claim, the time promise (“Days, not a new build”), and a one-paragraph description. |
| Show the system, not a single tenant | The 3D scene and live-site cards name real domains instead of a generic product mock. |
| Make configuration feel faster than a rebuild | “The old way” (16–20 weeks, struck through) sits next to “What changes.” |
| Let visitors try site types | `SiteTypeSwitch` swaps admin tiles and a public-site preview without a page load. |
| Keep the hub visually distinct from tenant sites | Magenta field, neon cyan, hard shadows, and Sora display type. Tenant sites keep their own branding. |
| Stay usable without animation | `prefers-reduced-motion: reduce` stops the orbit, pulse, bob, halo, twinkle, and caret. |
| Avoid a stale signed-in button | `HubEntryButton` reads the live Clerk session on the client. |

---

## 3. Technology Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js App Router, React, TypeScript |
| Page data | Static markup. `export const dynamic = 'force-dynamic'` on `/` so auth chrome is not stuck on a cached signed-in render. |
| Landing styles | Inline style objects in `HubLanding`, `HeroScene`, and `SiteTypeSwitch`, plus `hubLanding.css` and `hubPages.css`. |
| Chrome styles | Tailwind utility classes in `Header` and `Footer`, plus header tokens in `src/app/globals.css`. |
| Fonts | Google Fonts: Sora (display), Plus Jakarta Sans (body), DM Serif Display (header wordmark), Epilogue (loaded, not the landing body). Inter is the root `body` class; the landing overrides it. |
| Auth | Clerk (`useAuth` on the entry button; header Sign In / Sign up). |
| Icons | Inline SVG on the landing. Lucide React in the header and footer. Font Awesome 5 is loaded globally and is not the landing icon system. |
| Images | `next/image` in header and footer. Plain `<img>` for the Giventa wordmark inside the landing. |

The landing sections do not use Tailwind class strings. Documented utilities below are the Tailwind classes actually used by the shared header and footer, or the equivalent CSS the landing writes inline.

---

## 4. Layout Structure

```
html / body (min-h-screen, flex column)
├── Header          fixed, z-50, height 4.5rem (81px at the 18px root)
├── main column     flex-1
│   └── .aa-landing
│       ├── #top            Hero
│       ├── #platform       Old way / What changes
│       ├── #site-types     Site type switch
│       ├── (no id)         Turnaround steps
│       ├── #payments       Ticketing and payments
│       ├── #media          Media and banner search
│       ├── #live-sites     Four live sites
│       ├── (no id)         Giventa services
│       └── (no id)         Closing CTA
└── Footer          hub magenta, pulled up by the landing’s negative margin
```

**Page canvas**

| Property | Value |
| --- | --- |
| Background | `#A3124F` |
| Grid overlay | 1px lines at `rgba(255,255,255,0.06)`, 56px cells, both axes |
| Text color | `#15132E` |
| Body font | Plus Jakarta Sans, 16px, line-height 1.55 |
| Horizontal inset | `.aa-wrap` is full width with `50px` padding on both sides at every breakpoint |
| Header clearance | Hero top padding is `calc(4.5rem + 28px)` |
| Footer join | `margin-bottom: -5rem` and `padding-bottom: 5rem` cancel the footer’s `mt-20` (5rem) so the magenta runs into the footer |
| Overflow | `overflow-x: hidden` on `.aa-landing` |

The root `html` font size is `18px` (`src/app/globals.css`). Rem-based chrome (`h-[4.5rem]`, `mt-20`, `pt-16`) is therefore 18px-based, not the browser default 16px.

Vertical rhythm between sections after the hero is `72px 0 24px`, except the comparison block (`56px 0 24px`) and the closing CTA (`72px 0 64px`).

---

## 5. Header / Navbar Design

**Component:** `src/components/Header.tsx`  
**Hub mode:** `pathname` is `/`, `/about`, or `/contact` (`hubLanding`).

### Bar

| Property | Hub homepage | Other pages |
| --- | --- | --- |
| Position | `fixed top-0 inset-x-0 z-50` | Same |
| Height | `h-[4.5rem]` | Same |
| Background | Solid `#A3124F` (`.header-on-hub`) | Frosted `.header-glass`: `rgba(254,254,254,0.92)`, 20px blur, saturate 180% |
| Border | `rgba(255,255,255,0.16)` | Indigo tint `rgba(99,67,138,0.08)` |
| Shadow | None | Soft indigo shadow |
| Horizontal padding | `px-[50px]`, full width | `max-w-7xl` with `px-4 sm:px-6 lg:px-8` |

### Brand lockup

- Mark: `BRAND_MARK_PATH` (`adwiise-agent-mark.svg`), 48px on small screens, 64px from `sm`. Hover scales the mark to 105% over 300ms.
- Wordmark: DM Serif Display, 22px / 31px. “Adwiise” is white; “Agent” is `#FFE98A`.
- Slogan: Plus Jakarta Sans, uppercase, 8px / 12.5px, letter-spacing 0.12em. “Apps and websites by **AI agents**” (the phrase in yellow). On the hub the slogan stays visible; off the hub it is `hidden xl:block`.
- The logo link currently points at `/home`, not `/`.

### Navigation

On the hub, the catalog is reduced to **About** and **Contact**. Home, Events, Features, Calendar, Gallery, News, Downloads, and Links are not shown. About has no dropdown.

| State | Treatment |
| --- | --- |
| Default | Plus Jakarta Sans 500, 0.9375rem, white |
| Hover / active | White text on `rgba(255,255,255,0.14)`, 8px radius, 250ms ease |
| Underline | A 2px gradient bar grows from the center on hover (default header). On the hub, text color is forced white, so the bar is the main motion. |
| Focus | Header focus ring uses `--header-focus-ring` |

Desktop nav is `hidden lg:flex`. Between 1024px and 1320px, link size drops to 0.875rem and horizontal padding tightens so the bar stays on one line.

### Actions

| Control | Style |
| --- | --- |
| Search | Icon button, white, hover fill `rgba(255,255,255,0.14)` |
| Sign In | Same as a nav link |
| Sign up | `.header-cta`: transparent, 1.5px white border on the hub, 0.75rem radius, 600 weight. Hover fills with the indigo–amber gradient, lifts 1px, and adds a violet shadow. |
| Signed-in | Admin menu (if the user is an admin) and the avatar dropdown. |
| Mobile | Hamburger below `lg`. White lines, translucent border. Panel is `w-80 max-w-[85vw]`, slides from the right over 300ms, with a blurred scrim. |

---

## 6. Hero Section Design

**Section:** `#top`  
**Files:** `HubLanding.tsx` (copy and actions), `HeroScene.tsx` (orbit), `HubEntryButton.tsx` (primary CTA)

### Layout

A wrapping flex row inside `.aa-wrap`:

- Left column: `flex: 1 1 420px`, column, 22px gap, items start-aligned.
- Right stage: fixed 660×570px, `flex: 0 0 auto`.
- Gap between columns: 32px.
- Below 1180px the stage centers (`margin: 0 auto`).
- Below 720px the stage uses `zoom: 0.52` so the orbit fits a phone without a second layout.

### Left column, top to bottom

1. **Eyebrow pill.** Yellow `#FFE98A`, 999px radius, 1.5px `#15132E` border, hard shadow `3px 3px 0 #19E6FF`. Uppercase 16px / 700 / 0.04em. Contains a 26px ink square with a cyan agent glyph, the words “Adwiise Agent by”, and the Giventa logo at 26px height.
2. **H1.** Sora 700, `clamp(40px, 5.6vw, 74px)`, line-height 1.02, tracking `-0.035em`, white. “One” is cyan `#19E6FF`. A yellow four-point star (`.aa-twinkle`) sits after “platform.”
3. **Subhead.** Sora 600, `clamp(20px, 2vw, 26px)`, white: “Days, not a new build.”
4. **Lede.** One paragraph in `.aa-lede-body`.
5. **Prompt chip.** White, 16px radius, 1.5px ink border, cyan glow (`0 0 0 4px` at 35% plus a 26px blur). A violet agent icon, the sentence “Set up a school site on its own domain”, a blinking caret, and a cyan spark tile. `role="img"` with an accessible name. It is not an input.
6. **Capability chips.** Three pills: AI banner search, AI pricing, AI-based tools built in. Translucent white fill and border, 17px / 600, cyan icons.
7. **Actions.** Primary `HubEntryButton` and a secondary anchor to `#live-sites` (“See the live sites”).
8. **Proof line.** 21px `#DDD7F7`, with “Four sites already live” in white.

### 3D scene

`HeroScene` is decorative and labeled for assistive tech: “Animated 3D view of the Adwiise Agent admin hub with tenant sites orbiting around it.”

| Piece | Behavior |
| --- | --- |
| Halos | Two radial glows (cyan and pink), 4s opacity/scale loop |
| Stars | Four spark SVGs, 2.8s twinkle |
| Badge | “AI agents at work”, ink pill, cyan ring and glow, top-right of the stage |
| Platform | Perspective 1500px, origin 50% 25%, plane `rotateX(62deg)` |
| Discs | 580 / 490 / 300 / 168 / 132 / 96px rings in white, violet, and cyan |
| Hub card | White card, Sora “Admin hub”, 3×2 color tiles, “One dashboard · every tenant”. Bobs on the Z axis (44px to 62px, 5s). |
| Outer ring | Six site cards (Community, Sports, Events, School, Church, Retail). Full turn in 44s. Cards counter-rotate so type stays upright. Cyan pulses travel along the spokes. |
| Inner ring | Events, Payments, Media, AI search. Same duration, opposite direction. |

---

## 7. Homepage Sections

### 7.1 Hero

| | |
| --- | --- |
| Purpose | State the product, show the hub metaphor, and offer sign-in plus a jump to live sites. |
| Components | Eyebrow, `h1`, prompt illustration, chips, `HubEntryButton`, secondary link, `HeroScene`. |
| Layout | Two-column wrap. Copy grows from 420px. Scene is a fixed stage. |
| Styling | White type on magenta. Yellow eyebrow. Cyan accent word and glow on the prompt. |
| Responsive | Columns stack when the row can no longer sit side by side (`flex-wrap`). Stage centers under 1180px and scales to 52% under 720px. Headline uses `clamp`. |

### 7.2 The old way / What changes (`#platform`)

| | |
| --- | --- |
| Purpose | Contrast a 16–20 week custom build with one platform that publishes many sites. |
| Components | Two cards. Left: struck-through stat and four white chips. Right: three icon rows and three domain pills. |
| Layout | `grid-template-columns: repeat(auto-fit, minmax(300px, 1fr))`, 24px gap. |
| Styling | Left card `#FFF3B8`, 24px radius, 32px padding, no offset shadow. “16–20” is 64px Sora, `#8B88A6`, 4px pink strike. Right card `#C9F8FF`, 1.5px ink border, shadow `7px 7px 0 #19E6FF`. Icon wells are 40px, 12px radius. Domain pills are ink `#15132E` with white type. |
| Responsive | One column under about 300px of content width plus gap; two columns as soon as the wrap allows. Chips inside the left card stay two columns. |

### 7.3 Site types (`#site-types`)

| | |
| --- | --- |
| Purpose | Show that a site-type switch changes admin tiles and the public homepage. |
| Components | `SiteTypeSwitch` (client). Eight toggle buttons. Admin mock card. Public-site browser mock. |
| Layout | Kicker + heading (max 720px). Wrapping button group. Two-column grid, `minmax(300px, 1fr)`. |
| Styling | Kicker is cyan uppercase. Buttons are 44px min-height pills, 18px / 700. Selected: `#19E6FF` fill and `4px 4px 0 #FFE14D`. Unselected: white. Admin card `#E6DEFF`. Public card `#FFD9EE` with `7px 7px 0 #FF8AD0`. Browser chrome uses pink, violet, and cyan dots. A “Preset applied” badge floats on the preview. |
| Types | Community and cultural, Event organization, Church, Sports team, Music, School, Personal and hybrid profile, Retail and shop packs. |
| Responsive | Buttons wrap. The two mocks stack under ~648px of content width. Preview tiles use `minmax(96px, 1fr)`. |
| Interaction | `aria-pressed` on the active type. Click replaces tile labels, domain, public name, and accent color. No route change. |

### 7.4 Dashboard and turnaround

| | |
| --- | --- |
| Purpose | Show publishing as five configurations, not a new build. |
| Components | Ordered list of five step cards. Three supporting sentences. |
| Layout | Heading block max 760px. Steps: `repeat(auto-fit, minmax(180px, 1fr))`, 14px gap. Notes: `minmax(260px, 1fr)`. |
| Styling | Steps 1–4 are `#E6DEFF`, 18px radius, 20px padding. Numbers are 40px circles with a neon ring (cyan, sky, violet, magenta) and a 14px glow. Step 5 is `#19E6FF` with shadow `5px 5px 0 #FFE14D` and a white number disc. Notes are 21px `#DDD7F7`. |
| Responsive | Five columns on a wide desktop, fewer as the row narrows, one column on a phone. The list has `list-style: none` but remains an `ol`. |

### 7.5 Ticketing, events, payments (`#payments`)

| | |
| --- | --- |
| Purpose | Show event operations and which payment rails stay on the tenant. |
| Components | Event-management chip card. Payment rows card. |
| Layout | Same two-column `minmax(300px, 1fr)` grid as the comparison section. |
| Styling | Left `#FFF3B8`. Chips cycle `#EFEAFF`, `#D6FBFF`, and `#FFE3F3` at 18px / 700. Right `#C9F8FF`. Rows are space-between with a 16% ink divider. Methods: Stripe, Givebutter, Razorpay, and Zelle / cash / check. |
| Responsive | Cards stack. Chips wrap. Payment labels and descriptions stay on one row and may wrap the right-hand phrase. |

### 7.6 Media (`#media`)

| | |
| --- | --- |
| Purpose | Explain galleries, event photos, sponsor banners, and a cycling homepage hero, plus search by words on a banner. |
| Components | Copy column (2×2 feature grid). Illustrated search card. |
| Layout | `minmax(300px, 1fr)`, 32px gap, `align-items: center`. |
| Styling | Copy is white, kicker cyan, supporting lines `#DDD7F7` at 21px. Card is `#E6DEFF`, ink border, cyan hard shadow. Search field is white with a 2px `#5B2EFF` border and a violet focus ring. The banner illustration is `#5B2EFF` with a dashed cyan outline around “Providing AI-based solutions” and a “Text read from image” chip. |
| Responsive | Copy and card stack. The feature grid stays two columns. |

### 7.7 Sites already live (`#live-sites`)

| | |
| --- | --- |
| Purpose | Prove the platform with four outbound sites. |
| Components | Four anchor cards. Each has a 150px CSS thumbnail, a kicker, a name, a description, and a domain line. |
| Layout | `repeat(auto-fit, minmax(250px, 1fr))`, 18px gap. |
| Styling | Cards are 20px radius, 1px `#E2E7EF` border, no underline (`text-decoration: none`). Backgrounds: `#FFF3B8`, `#C9F8FF`, `#FFD9EE`, `#E6DEFF`. Thumbnails are abstract UI drawings, not screenshots. Domain line is `#4A21E0` / 700 and uses `margin-top: auto` so cards in a row share a baseline. |
| Links | `https://www.keralacenter.org/`, `https://www.md-strikers.com/`, `https://www.mcefee-temp.com/`, `https://www.bst-school-demo.com`. |
| Responsive | Four, then two, then one column. Thumbnails stay 150px tall. |

### 7.8 Software services from Giventa

| | |
| --- | --- |
| Purpose | Credit Giventa Inc as the builder and operator. |
| Components | Logo tile, heading, quote. Two cards: modality pills and service chips. |
| Layout | `minmax(300px, 1fr)`, 32px gap. |
| Styling | White logo plate with `5px 5px 0 #19E6FF`. Left card `#FFD9EE` with outlined pills (violet, cyan, pink borders). Right card `#C9F8FF` with solid white chips: Setup, Site type, Domain, Payments, Ongoing operation. |
| Responsive | Stacks to one column. Pills wrap. |

### 7.9 Closing call to action

| | |
| --- | --- |
| Purpose | Repeat the claim and offer the same entry plus direct contact. |
| Components | Yellow panel, `HubEntryButton` outline variant, Giventa logo, `mailto:` and `tel:` links. |
| Layout | Panel is `flex-wrap`, `space-between`, 32px gap. Copy `flex: 1 1 380px`. Actions `flex: 0 1 340px`. |
| Styling | `#FFF3B8`, 28px radius, padding `clamp(28px, 5vw, 56px)`, double shadow `9px 9px 0 #19E6FF, 18px 18px 0 #15132E`. Heading `clamp(32px, 4.2vw, 54px)`. |
| Responsive | Actions drop under the heading when the row wraps. |

---

## 8. Footer Design

**Component:** `src/components/Footer.tsx`  
**Hub mode:** `/`, `/about`, `/contact`, and any `/admin` path (`onHub`).

| Property | Hub |
| --- | --- |
| Background | `#A3124F` (`.footer-on-hub`) |
| Top margin | `mt-20`, visually cancelled by `.aa-landing` |
| Padding | `pt-16 pb-12`, horizontal `px-[50px]` |
| Grid | `grid-cols-1 md:grid-cols-2 lg:grid-cols-3`, gap 8 / 12 |
| Body text | `#FFF8F4` |
| Quiet text | `#FFF6F0` |
| Contact links | `#FFE98A`, underline, hover white |
| Contact icons | Lucide, 32px, `#19E6FF` |

**Column 1.** Tagline lockup (`BRAND_LOGO_TAGLINE_ON_DARK_PATH`, max 480px wide) linking home. Giventa logo on a white `rounded-lg` plate, linking to giventa.com. “Follow our journey” and four 40px social buttons (Facebook, X, LinkedIn, YouTube) on `#FFF6EE`. Hover scales to 110% over 300ms. The `href` values are still `#`.

**Column 2.** “Get in Touch.” Address, phone, email, and website come from `fetchFooterContactPropsServer()`. A missing contact object falls back to placeholder charity copy. The address `giventauser@gmail.com` is displayed as `sales@giventa.com`.

**Column 3.** Quick links: About, Contact. Hover translates the link 4px on the x axis.

**Copyright bar.** Top border `border-white/20`. Year, “Adwiise Agent”, “Powered by Giventa Inc., USA”, and www.giventa.com. Legal links point at `#privacy`, `#terms`, and `#accessibility` (in-page hashes, not `/privacy` or `/terms`).

**Back to top.** Fixed `bottom-6 right-6`, 56px circle, `bg-blue-600`, `z-50`. Appears after 300px of scroll (`translate` and opacity, 300ms). Hover scale 110%. This control stays blue on the magenta page.

---

## 9. Typography System

Root `html` is 18px. Landing copy sets its own 16px on `.aa-landing`, so landing text does not inherit the 18px root as its body size. Header and footer rems do.

| Role | Family | Weight | Size | Tracking | Color |
| --- | --- | --- | --- | --- | --- |
| Header wordmark | DM Serif Display | 400 | 22px / 31px | -0.02em | White, “Agent” in `#FFE98A` |
| Header slogan | Plus Jakarta Sans | 500 | 8px / 12.5px | 0.12em, uppercase | White, accent `#FFE98A` |
| Header nav | Plus Jakarta Sans | 500 | 0.9375rem | 0.01em | White |
| Hero H1 | Sora | 700 | clamp(40px, 5.6vw, 74px) | -0.035em | White, one word `#19E6FF` |
| Hero subhead | Sora | 600 | clamp(20px, 2vw, 26px) | — | White |
| Section H2 | Sora | 700 | clamp(30px, 3.6vw, 46px), comparison clamp(26px, 2.6vw, 34px) | -0.025em / -0.02em | White on the field, `#15132E` on light cards |
| CTA H2 | Sora | 700 | clamp(32px, 4.2vw, 54px) | -0.03em | `#15132E` |
| Card H3 | Sora | 700 | 22px | — | `#15132E` |
| Live-site name | Sora | 700 | 22px | — | `#15132E` |
| Eyebrow | Plus Jakarta Sans | 700 | 16px | 0.08em–0.1em, uppercase | `#19E6FF` on the field, `#5A5878` or `#5B2EFF` on cards |
| Body on magenta | Plus Jakarta Sans | 400–600 | 21px | — | `#DDD7F7`, strong words white |
| Body on cards | Plus Jakarta Sans | 400–600 | 18px | — | `#5A5878` / `#4F4D72` |
| Chips | Plus Jakarta Sans | 600–700 | 17–18px | — | Depends on chip |
| Footer | Inter (`.font-inter`) | 400–600 | text-sm / text-lg | wide on headings | Cream and white |
| Step numbers | Sora | 700 | Inherited in a 40px circle | — | `#15132E` |

Do not set landing headings in Inter or DM Serif Display. DM Serif Display is reserved for the header wordmark.

---

## 10. Color Palette

### Field and ink

| Token | Hex | Use |
| --- | --- | --- |
| Magenta field | `#A3124F` | Page, hub header, hub footer |
| Ink | `#15132E` | Card text, borders, dark pills, prompt text |
| Muted ink | `#3B3960` | Eyebrow text |
| Slate | `#5A5878` | Card secondary text, eyebrows on light cards |
| Body slate | `#4F4D72` | Descriptions |
| Struck number | `#8B88A6` | “16–20” |
| Proof text | `#DDD7F7` | Paragraphs on magenta |
| Cream footer text | `#FFF8F4` / `#FFF6F0` | Footer body and quiet lines |
| Hairline | `#E2E7EF` | Card borders and row rules |
| Placeholder bar | `#CBD3E0` / `#DDE3EC` / `#E8ECF2` | Fake UI bars inside thumbnails |

### Accents

| Token | Hex | Use |
| --- | --- | --- |
| Cyan | `#19E6FF` | Accent word, primary button, glows, kickers, icon strokes |
| Cyan card | `#C9F8FF` | “What changes”, payments list |
| Cyan chip | `#D6FBFF` | Soft tiles, “1 match” |
| Cyan deep | `#075E6B` / `#064E59` | Icon and chip text on cyan |
| Yellow | `#FFE98A` | Eyebrow, footer contact links |
| Yellow card | `#FFF3B8` | Old way, events, closing CTA |
| Star | `#FFE14D` | Spark fills and step-5 shadow |
| Violet | `#5B2EFF` | Prompt icon, search border, public CTA blocks |
| Violet soft | `#E6DEFF` / `#EFEAFF` | Step cards, media card, admin mock |
| Violet text | `#4A21E0` / `#2C1790` / `#3A1FB8` | Links and chip text |
| Pink | `#FF8AD0` / `#FFD9EE` / `#FFE3F3` | Shadows, services card, sports thumbnail |
| Pink deep | `#FF3DA6` / `#A3145F` / `#8A1050` | Strikethrough, orbit tint, chip text |
| White | `#FFFFFF` | Cards, chips, secondary button |

### Hard-shadow pairs

| Surface | Shadow |
| --- | --- |
| Eyebrow | `3px 3px 0 #19E6FF` |
| Primary button, step 5 | `5px 5px 0 #FFE14D` |
| Secondary hero button, logo plates | `5px 5px 0 #FF8AD0` or `#19E6FF` |
| Feature cards | `7px 7px 0 #19E6FF` or `#FF8AD0` |
| Closing panel | `9px 9px 0 #19E6FF, 18px 18px 0 #15132E` |
| Prompt | Cyan ring plus blur, not a hard shadow |
| Orbit hub | Soft violet drop shadow plus a cyan ring |

Header glass tokens (`--header-accent-primary: #6d28d9`) apply off the hub and inside dropdowns. On the hub bar they are overridden to white.

---

## 11. Spacing System

Landing spacing is a fixed scale, not the Tailwind spacing scale.

| Step | Px | Use |
| --- | --- | --- |
| 6 | 6 | Tight stacks under buttons |
| 8 | 8 | Chip gaps, domain-pill gaps |
| 10 | 10 | Eyebrow icon gap, button-group gap |
| 12 | 12 | Prompt inner gap, icon-to-label |
| 14 | 14 | Action row, step grid, feature lists |
| 16 | 16 | Card internal groups |
| 18 | 18 | Card section gap, live-site grid |
| 20 | 20 | Step padding, media copy gap |
| 22 | 22 | Hero column gap |
| 24 | 24 | Two-column card gap, card padding |
| 28 | 28 | Section heading to content, CTA panel clamp floor |
| 32 | 32 | Hero column gap, card padding, CTA wrap gap |
| 40 | 40 | Hero bottom padding |
| 50 | 50 | Page inset (`.aa-wrap`, hub header, hub footer) |
| 56 | 56 | Grid cell, first section top padding |
| 64 | 64 | Closing section bottom padding |
| 72 | 72 | Standard section top padding |

Header/footer Tailwind spacing that matters on this page:

| Class | Computed at 18px root | Use |
| --- | --- | --- |
| `h-[4.5rem]` | 81px | Header bar |
| `mt-20` | 80px | Footer top margin (pulled under the landing) |
| `pt-16` / `pb-12` / `py-8` | 64 / 48 / 32px | Footer blocks |
| `gap-8` / `lg:gap-12` | 32 / 48px | Footer columns |
| `px-[50px]` | 50px | Hub header and footer inset, matching `.aa-wrap` |

---

## 12. Button Styles

### Landing primary (`HubEntryButton`, `variant="primary"`)

| Property | Value |
| --- | --- |
| Layout | `inline-flex`, center, 10px icon gap |
| Size | min-height 52px, padding `0 26px` |
| Type | 17px / 700, Plus Jakarta Sans, `#15132E` |
| Fill | `#19E6FF` |
| Radius | 14px |
| Shadow | `5px 5px 0 #FFE14D` |
| Icon | 18px agent glyph, currentColor |
| Label | “Sign in” or “Open admin hub” |
| Destination | `/sign-in` or `/admin` |
| Loading | Empty 52px spacer until Clerk `isLoaded` |

### Landing secondary (hero)

White fill, 1.5px `#15132E` border, min-height 52px, padding `0 24px`, 14px radius, 20px / 700, shadow `5px 5px 0 #FF8AD0`. Links to `#live-sites`.

### Landing outline (`HubEntryButton`, `variant="outline"`)

Same metrics as primary. White fill, 1.5px ink border, no hard shadow. Used in the closing panel.

### Site-type toggles

Min-height 44px, horizontal padding 18px, pill radius, 18px / 700. Selected cyan with a yellow hard shadow. `aria-pressed` is set. `cursor: pointer`.

### Header

| Button | Classes / CSS |
| --- | --- |
| Sign In | `.header-nav-link` |
| Sign up | `.header-cta`: 0.875rem / 600, 0.75rem radius, 1.5px border. Hub border is white. Hover: gradient fill, white text, `translateY(-1px)`, violet shadow. |
| Search, hamburger |  Icon buttons, white, hover wash `rgba(255,255,255,0.14)` |
| Mobile close | `w-10 h-10`, rounded-lg |

### Footer

Social: `w-10 h-10 rounded-lg`, cream fill, brand-colored icon, `hover:scale-110`, `active:scale-95`, `duration-300`, focus ring.  
Back to top: `w-14 h-14 rounded-full bg-blue-600 hover:bg-blue-700 shadow-xl hover:shadow-2xl hover:scale-110`.

Landing buttons do not define a hover transform in source. Do not add a scale hover unless the design is updated in the component.

---

## 13. Card Components

There is no shared card React component. Cards are repeated style recipes.

| Recipe | Radius | Padding | Border | Fill | Shadow |
| --- | --- | --- | --- | --- | --- |
| Comparison / payment | 24px | 32px or 28px | 1px `#E2E7EF`, or 1.5px ink on the cyan card | `#FFF3B8` or `#C9F8FF` | Cyan hard shadow only on the “changes” card |
| Step | 18px | 20px | 1px `#E2E7EF` | `#E6DEFF`, last step `#19E6FF` | Glow ring on the number; yellow hard shadow on step 5 |
| Live site | 20px | 20px under a 150px thumb | 1px `#E2E7EF` | Rotating pastels | None |
| Services | 20px | 24px | 1px `#E2E7EF` | `#FFD9EE` / `#C9F8FF` | None |
| Media demo | 24px | 22px | 1.5px ink | `#E6DEFF` | `7px 7px 0 #19E6FF` |
| Closing panel | 28px | clamp(28px, 5vw, 56px) | 1.5px ink | `#FFF3B8` | Double hard shadow |
| Prompt chip | 16px | 8px 8px 8px 12px | 1.5px ink | White | Cyan glow |
| Inner white chip | 12px or 999px | 8–16px | none, or 1px `#E2E7EF` | White | None |
| Orbit site card | 14px | 12px bottom | 1px `#D9D4F0` | White | Soft violet shadow. 5px tint bar on top. |

Live-site cards are the only cards that are links. They keep ink text and move the domain line to the bottom with `margin-top: auto`.

---

## 14. Animations and Interactions

| Name | Duration | Motion | Reduced motion |
| --- | --- | --- | --- |
| `.aa-spin` / `.aa-spin-rev` | 44s linear infinite | Full turn, opposite directions | Off |
| `.aa-unspin` | 44s | Cancels parent rotation using `--a` | Off |
| `.aa-pulse` | 3.2s ease-in-out | Dot travels 36px → 236px along a spoke | Off |
| `.aa-bob` | 5s | Hub card Z 44px ↔ 62px | Off |
| `.aa-halo` | 4s | Opacity 0.55–1, scale 1–1.06 | Off |
| `.aa-twinkle` | 2.8s | Opacity, scale 0.78–1.15, rotate 18° | Off |
| `.aa-caret` | 1.1s steps(2) | Caret blink | Off |
| Header links | 250ms | Color and background | Still changes color |
| Header CTA | 300ms | Fill, lift, shadow | Still changes color |
| Logo mark | 300ms | Scale 1.05 | Scale may still run |
| Mobile drawer | 300ms ease-out | `translateX` | Drawer still moves |
| Footer social / back-to-top | 300ms | Scale 1.1 | Scale may still run |
| Footer quick links | 300ms | `translateX(4px)` | Shift may still run |
| Page anchor | `scroll-behavior: smooth` on `html` | In-page jumps | Browser may still smooth-scroll |

`SiteTypeSwitch` updates immediately. There is no panel transition.

The prompt chip is not interactive. Do not add a cursor or focus ring to it.

---

## 15. Responsive Breakpoints

Landing layout is mostly `flex-wrap` and `auto-fit` / `minmax`, not a fixed set of Tailwind screens. These are the explicit breakpoints plus the chrome breakpoints.

| Width | What changes |
| --- | --- |
| Under 720px | `.aa-stage { zoom: 0.52 }`. Hero art is about half size and stays centered in the column. |
| 720px–1180px | Stage is full 660px and centered when the row wraps. |
| 1180px and up | Stage sits in the hero row without the auto margin. |
| Hero row | Wraps when the 420px copy column and 660px stage plus 32px gap and 100px insets no longer fit. On a 1280px laptop the row still fits; on a tablet it stacks. |
| `auto-fit` grids | Comparison, payments, media, services, and site-type mocks: 300px minimum. Live sites: 250px. Steps: 180px. Notes: 260px. |
| Header `< 1024px` (`lg`) | Desktop nav, search, and auth cluster hide. Hamburger opens the drawer. |
| Header 1024–1320px | Nav links shrink so About, Contact, Sign In, and Sign up stay on one line. |
| Footer `< 768px` (`md`) | One column. Copyright stacks and centers. |
| Footer 768–1023px | Two columns. |
| Footer `≥ 1024px` | Three columns. |

Touch targets on the landing: entry buttons 52px, site-type pills 44px. Footer social buttons are 40px; the back-to-top control is 56px.

`zoom` on the stage is a layout scale, not a CSS transform. Test it in Chromium. Firefox may ignore `zoom` and overflow the stage; `overflow-x: hidden` on `.aa-landing` clips that overflow.

---

## 16. Accessibility Notes

- One `h1` (“Many sites. One platform.”). Section titles are `h2`. Card titles inside payments are `h3`.
- The orbit and the prompt are `role="img"` with explicit `aria-label`s. Decorative SVGs use `aria-hidden`.
- Site-type control is `role="group"` with `aria-label="Site type"` and `aria-pressed` on each button.
- Turnaround is an `ol`, so the five steps keep an order even with `list-style: none`.
- `prefers-reduced-motion: reduce` removes the continuous motion. The static scene must still read: hub in the center, site cards around it.
- Clerk loading state is `aria-hidden` and keeps the 52px height so the row does not jump.
- Header: `aria-label` on the logo link, nav links, hamburger, and mobile close. Mobile menu uses `aria-hidden` when closed. Focus rings exist on header and footer controls.
- Color alone does not carry the site-type selection; the selected pill also changes shadow and `aria-pressed`.
- Cyan `#19E6FF` on magenta is used for small kickers and icons. Large text on magenta is white. Body text on light cards is `#4F4D72` or `#5A5878` on pastel fills. Check any new pastel before using cyan or yellow as small text.
- Live-site cards are real anchors with visible domain text, not icon-only links.
- Privacy, Terms, and Accessibility in the footer are hash links. They do not move keyboard users to a real policy page.

---

## 17. SEO Considerations

| Item | Current behavior |
| --- | --- |
| Document title | Default `AdwiiseAgent` from `layout.tsx` metadata. Template is `%s \| AdwiiseAgent`. `/` does not set its own title. |
| Meta description | `BRAND_TAGLINE`: “Websites, events, payments and AI pricing for every organization.” |
| `applicationName` | `AdwiiseAgent` |
| Language | `<html lang="en">` |
| Canonical / Open Graph | Not set on this page. |
| Heading outline | One H1, then H2s in source order: old way, what changes, site types, turnaround, payments, media, live sites, services, closing CTA. |
| Indexable text | The marketing copy is in the server component. The site-type preview changes on the client after hydration; the default (Community and cultural / Kerala Center) is in the first HTML. |
| Outbound proof | Four live domains are real `<a href>`s. |
| Hash URLs | `#live-sites`, `#platform`, `#payments`, `#media`, `#site-types`, and `#top` are valid in-page targets. Footer `#privacy`, `#terms`, and `#accessibility` are not sections on this page. |
| Crawl vs auth | The page is public. Header and the entry button depend on Clerk, but the marketing HTML does not. |

If this homepage is submitted to a crawler, add a page-level title and description that match the H1, Open Graph image of the hero, and real `/privacy` and `/terms` links in the footer.

---

## 18. Performance Optimizations

- No tenant list, event, or media API call on `/`. The landing is markup plus one client island (`SiteTypeSwitch`) and one client button (`HubEntryButton`).
- `HeroScene` is CSS and DOM. It does not use canvas, WebGL, or a video.
- Animations are transform and opacity on compositor-friendly properties, except `zoom` on the small-screen stage and the caret opacity.
- Images on the landing are the small Giventa wordmark, repeated. Header and footer use `next/image`. The header mark is `unoptimized` because it is an SVG.
- `dynamic = 'force-dynamic'` opts the route out of static caching so the signed-in header cannot stick after sign-out. That is a correctness choice, not a cache win.
- Google Fonts loads Sora, Plus Jakarta Sans, DM Serif Display, and Epilogue in one CSS request from the root layout. Epilogue is unused on this page.
- Font Awesome is loaded globally and unused on this page.
- The 3D tree is many absolutely positioned nodes. Keep the site count at six and the capability count at four unless the stage is profiled again.
- Below 720px, `zoom: 0.52` reduces the painted size of that tree.

---

## 19. Asset Requirements

| Asset | Path | Where | Notes |
| --- | --- | --- | --- |
| Agent mark | `/images/adwiise-agent/new-logo/adwiise-agent-mark.svg` | Header | Needs the thin white rim so it reads on magenta. Displayed at 48px and 64px. |
| Wordmark with slogan, for dark | `/images/adwiise-agent/new-logo/adwiise-agent-logo-tagline-on-dark-transparent.png` | Footer | Transparent, max width 480px. |
| Giventa wordmark | `/images/adwiise-agent/giventa-logo.png` | Eyebrow, services, CTA, footer plate | Heights 26, 44, 36, and 36px (`h-9`). Keep the source sharp at 2× the largest use. |
| Light wordmark | `BRAND_LOGO_PATH` | Not used on this page | For light surfaces elsewhere. |
| Dark wordmark | `BRAND_LOGO_ON_DARK_PATH` | Not used on this page | Alternate lockup. |

Do not place tenant screenshots on the live-site cards. Those thumbnails are drawn in CSS so they stay on-brand and do not rot when a tenant homepage changes.

Icons in the landing are inline 16–20px SVGs, 24×24 viewBox, stroke width about 2–2.2, round caps. Do not swap them for a second icon font.

---

## 20. Suggested Folder Structure

What exists today:

```
src/app/page.tsx                          Route. Renders HubLanding only.
src/app/HubEntryButton.tsx                Clerk-aware CTA.
src/components/hub-landing/HubLanding.tsx Section markup.
src/components/hub-landing/HeroScene.tsx  Orbit scene.
src/components/hub-landing/SiteTypeSwitch.tsx
src/components/hub-landing/hubLanding.css Motion, wrap, reduced motion.
src/components/hub-landing/hubPages.css   Shared hub subpages (/about, /contact).
src/components/hub-landing/HubPageShell.tsx
src/components/Header.tsx                 Hub variant via header-on-hub.
src/components/Footer.tsx                 Hub variant via footer-on-hub.
src/app/globals.css                       Header tokens and .header-on-hub.
src/lib/brand.ts                          Names, slogan, logo paths.
public/images/adwiise-agent/              Mark, lockups, Giventa logo.
```

If the landing is split later, keep the visual recipes in CSS instead of copying inline objects:

```
src/components/hub-landing/
  HubLanding.tsx
  sections/
    Hero.tsx
    PlatformCompare.tsx
    Turnaround.tsx
    Payments.tsx
    Media.tsx
    LiveSites.tsx
    Services.tsx
    ClosingCta.tsx
  HeroScene.tsx
  SiteTypeSwitch.tsx
  HubEntryButton.tsx          Move here from src/app when the route file should stay thin.
  tokens.css                  Colors, type, shadow, spacing custom properties.
  hubLanding.css              Layout and motion only.
design_systems/design.md      This document.
```

When a token changes, update `tokens.css` and this file together. The hex values in the tables above are the source values in the components as of this writing.

---

## Maintenance Checklist

- New landing section: magenta field, `.aa-wrap`, 50px inset, Sora H2 at the clamp used by its neighbors, 72px top padding, pastel card if the content is a comparison or a list.
- New accent: use cyan, yellow, violet, or pink from the palette. Do not introduce a second green or a neutral gray card on this page.
- New motion: add a class in `hubLanding.css` and turn it off under `prefers-reduced-motion`.
- New CTA: use `HubEntryButton` so the label follows the Clerk session.
- Header or footer spacing: keep `px-[50px]` on hub routes so the chrome lines up with `.aa-wrap`.
- Do not mount tenant homepage sections (events, sponsors, team, gallery feeds) on `/`.
