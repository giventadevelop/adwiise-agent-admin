# Appointment booking with the site owner (Calendly)

Personal profile and portfolio sites (`PERSONAL_PROFILE` / `HYBRID`) let visitors book time with the person the site is about. Each owner uses **their own Calendly account** (Cal.com, Google and Microsoft booking pages work as plain links). The platform never hosts a calendar.

Rule for developers: `.cursor/rules/personal_profile_portfolio_site.mdc`, section 7. Schema: `adwiise-agent-database-repo/SQLS/Current_Sqls/adwiise_agent_Latest_Schema.sql`.

## 1. What each part does

| Part | What it does |
|---|---|
| Owner's Calendly | Shows free times, takes the booking, emails and reminds the visitor, handles cancel and reschedule. |
| Profile site (`ProfileBookingSection.tsx`) | Shows the owner's booking page: Calendly inline or pop-up, Cal.com inline, anything else as a button. Section id `book`; header link **Book** and the hero **Book a call** button scroll to it. |
| Admin, Personal Profile Site page | **Appointment booking** card (link, display, switches, Calendly connection) and **Appointments** panel. |
| adwiise-agent-service | Stores settings, validates the Calendly token, receives Calendly webhooks, copies bookings into `profile_appointment`. |
| adwiise-agent-batch-jobs | Emails the owner on each booking, cancellation or reschedule; nightly at 03:00 copies bookings again and marks ended ones COMPLETED. |

```
Visitor books on the profile site (Calendly widget)
  -> Calendly
       -> POST https://<api>/api/webhooks/calendly/<integration id>   (signed, instant)
            -> profile_appointment + profile_audience_contact (source BOOKING)
            -> batch-jobs: email to the owner
  -> nightly 03:00: batch-jobs -> service reconcile-all -> Calendly API (repairs anything missed)
```

## 2. Owner setup (minimum: one link)

In **adwiise-agent-admin → Personal Profile Site → Appointment booking** (tenant admins, or the owner with the `PROFILE_OWNER` role). Save the public profile first.

1. **Your booking page link**: paste the Calendly link, for example `https://calendly.com/jane-doe` or one event type such as `https://calendly.com/jane-doe/30min`. A calendly.com or cal.com link sets **Booking tool** automatically; leave it on *Detect from the link*.
2. **Show it as**:
   - *Calendar inside the page* (INLINE): the calendar sits in the homepage section. Calendly and Cal.com only.
   - *Button that opens the calendar over the page* (POPUP): Calendly only.
   - *Button that opens the booking page* (BUTTON): opens the link in a new tab. Works with any link.
3. Keep **Show the Book an appointment section on the homepage** and **Show Book in the site header** ticked, then **Save booking settings**.

That is all a site needs. Bookings stay in Calendly.

Optional per service: in the **Services** collection, set a service's **CTA URL** to that service's own Calendly event link. Its Book button then opens that event, and copied appointments are tagged with the service.

### Optional: see bookings in the admin

1. In Calendly open **Integrations → API and webhooks** (`https://calendly.com/integrations/api_webhooks`) and create a **personal access token**.
2. Paste it in **See your Calendly bookings here** and click **Connect Calendly**.
3. The card shows *Connected to Calendly as …* and the last copy time. The next 60 days of bookings appear under **Appointments** at once, and every new booking or cancellation arrives within seconds and is emailed to the owner.

- The token is stored encrypted and never shown again.
- **Copy bookings now** fetches again on demand.
- **Disconnect** stops copying and deletes the Calendly webhook. Appointments already copied stay.
- If the booking link was empty, connecting fills it with the owner's Calendly page.

### Appointments panel

- **Upcoming** / **Past** tabs, status filter. Times show in the browser's time zone.
- **Details**: phone, the visitor's time zone, meeting link, their answers, cancel reason, owner notes.
- Actions: **Save notes**, **Mark completed**, **Mark no-show**; for Calendly bookings **Cancel in Calendly** / **Reschedule in Calendly** (the change then flows back).
- **Add appointment** records one taken by phone or in person (source *Typed here*).
- Bookers are added to the audience list with source **Booking** and opt-in **Pending**: they get no newsletters unless they subscribe.

## 3. Admin and operations

### Database (Liquibase is off on VPC dev and prod)

Run by hand, in order, before the service release that contains booking. Both are safe to run twice.

| File (`adwiise-agent-database-repo/SQLS/migrations/`) | Adds |
|---|---|
| `20261130120000_profile_appointment_booking.sql` | `public_profile.booking_provider`, `booking_display_mode`; `tenant_settings.show_profile_booking_section`, `show_header_booking`; tables `profile_booking_integration`, `profile_appointment`; audience source `BOOKING`. Marks existing calendly.com links as CALENDLY. |
| `20261130130000_profile_audience_unsubscribe_token_length.sql` | Widens `profile_audience_contact.unsubscribe_token` to 1024 (the old 64 made every new audience contact fail). |

### Service setting

`PROFILE_BOOKING_WEBHOOK_BASE_URL` is **one value per environment for the whole backend, not per tenant**. Calendly is told to post to `<base>/api/webhooks/calendly/<integration id>`; the id separates tenants.

| Environment | Value | Where it is set |
|---|---|---|
| Local | `http://localhost:8080` (default) | `src/main/docker/.env` files. Calendly cannot reach it: bookings arrive only by **Copy bookings now** or the nightly job. |
| VPC dev | `https://api-dev.adwiiseagent.ai` | GitHub Environment `dev` on `adwiise-agent-service`; `deploy-dev.yml` copies it into the ECS task definition. |
| VPC prod | `https://api.adwiiseagent.ai` | GitHub Environment `prod`; `deploy-production.yml`. |

Backups: `adwiise-agent-service-{dev,prod}.properties` (E: drive `production-vpc/environments`), `_private/scripts/Sync-GithubEnvironments-Canonical.ps1`, and `application-deployments/documentation/aws-infrastructure/aws-environment-deployment-guide.html#profile-booking-webhook`.

The token is encrypted with the existing `PAYMENT_ENCRYPTION_KEY`; nothing new to set.

**If the API address changes**, every connected owner must click **Disconnect** then **Connect Calendly** again: Calendly keeps the address it was given at connect time.

### Batch jobs

| Setting | Default | Meaning |
|---|---|---|
| `batch.appointment-reconcile.enabled` | `true` | Nightly copy on or off. |
| `batch.appointment-reconcile.schedule-cron` | `0 0 3 * * *` | When it runs. |

Owner emails go to `public_profile.contact_email`, else the tenant's CONTACT address in `tenant_email_addresses`. The sender must be an SES-verified address (tenant CONTACT address, else `aws.ses.from-email`).

### Endpoints (all need the service JWT except the webhook)

| Endpoint | Use |
|---|---|
| `GET /api/profile-booking-integrations/calendly?tenantId=` | Connection status (204 = never connected). |
| `POST /api/profile-booking-integrations/calendly/connect` | Body `{tenantId, accessToken}`. |
| `POST /api/profile-booking-integrations/calendly/disconnect?tenantId=` | Stop copying. |
| `POST /api/profile-booking-integrations/calendly/sync?tenantId=` | Copy now. |
| `POST /api/profile-booking-integrations/calendly/reconcile-all` | Every tenant (called nightly by batch-jobs). |
| `GET/POST/PATCH/DELETE /api/profile-appointments` | Appointments, with criteria such as `startAt.greaterThanOrEqual`, `status.equals`. |
| `POST /api/webhooks/calendly/{integrationId}` | Public; checks `Calendly-Webhook-Signature`. |
| `POST /batch-jobs/api/batch-jobs/appointment-notification-email` | Owner email (called by the service). |
| `POST /batch-jobs/api/batch-jobs/appointment-reconcile` | Run the nightly copy now. |

## 4. Troubleshooting

| Symptom | Cause and fix |
|---|---|
| No booking section on the site | `show_profile_booking_section` off, or the profile has no booking link, or the site's homepage doesn't render `ProfileHomeSections` (template, mosc-temp and the test site do; mcefee-temp, kcnj and bst need it ported). |
| Calendar shows as a button | Display is BUTTON, or the link is not calendly.com / cal.com (POPUP is Calendly only). |
| Inline calendar stays blank | A content security policy or ad blocker blocks `assets.calendly.com`; allow it in `script-src` and `frame-src`. |
| "Calendly did not accept this token" | Wrong or revoked token. Create a new personal access token and paste it again. |
| Connected, but the card says Calendly did not accept the instant notification | Webhook creation failed (base URL not public https, or the Calendly plan does not allow webhooks). Bookings still arrive nightly or with **Copy bookings now**. Fix the base URL, then Disconnect and Connect. |
| Card shows "Calendly stopped accepting the token" (status ERROR) | Token revoked or expired. Paste a new token and Connect. |
| Bookings appear only the next day | Same as above: webhooks are not reaching the service. Check `PROFILE_BOOKING_WEBHOOK_BASE_URL` in the ECS task definition and that `POST <base>/api/webhooks/calendly/0` answers 401 (reachable) rather than timing out. |
| Webhook logged as "bad signature" | The owner reconnected, so the old subscription's key is gone; harmless. If it persists, Disconnect and Connect. |
| Owner gets no email | No `contact_email` and no tenant CONTACT address, or the sender is not verified in SES. See batch-jobs log `Appointment email from … was rejected`. |
| Appointment not linked to a service | The service's CTA URL is not exactly the Calendly event's link. |
| Nightly job fails locally with "JWT username is not configured" | The local batch-jobs container has no `API_JWT_USER` / `API_JWT_PASS`. Set them, or use **Copy bookings now**. |
