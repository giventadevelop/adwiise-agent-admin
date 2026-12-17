-- =============================================================================
-- Seed upcoming events + sponsors for tenant md_strikers_10 (local Docker)
-- =============================================================================
-- Adds:
--   15 active upcoming event_details (football-style, like existing Strikers rows)
--   12 additional event_sponsors (tenant-level; event_id NULL)
-- Marker: description contains [SEED_MD_STRIKERS_EVENTS]
--
-- Sequences:
--   public.event_details_id_seq
--   public.event_sponsors_id_seq
--
-- Run (local Docker — preferred):
--   Get-Content scripts/seed-md-strikers-events-sponsors.sql |
--     docker exec -i adwiise_agent_db-postgresql-1 psql -U postgres -d adwiise_agent_db
--
-- Cleanup:
--   Get-Content scripts/cleanup-md-strikers-events-sponsors.sql |
--     docker exec -i adwiise_agent_db-postgresql-1 psql -U postgres -d adwiise_agent_db
--
-- Safe for local/dev only. Do NOT run against production.
-- Idempotent: deletes prior seed rows by marker, then re-inserts.
-- =============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- Prior seed cleanup
-- ---------------------------------------------------------------------------
DELETE FROM public.event_sponsors
WHERE tenant_id = 'md_strikers_10'
  AND (
        description LIKE '%[SEED_MD_STRIKERS_EVENTS]%'
     OR name ILIKE 'MD Strikers Seed Sponsor %'
     OR contact_email LIKE 'md-strikers-seed-%@example.test'
  );

DELETE FROM public.event_details
WHERE tenant_id = 'md_strikers_10'
  AND (
        description LIKE '%[SEED_MD_STRIKERS_EVENTS]%'
     OR slug LIKE 'seed-md-strikers-event-%'
     OR title ILIKE 'MD Strikers Seed Event %'
  );

-- ---------------------------------------------------------------------------
-- 15 upcoming events (weekly from next Saturday, active, sports/competition)
-- ---------------------------------------------------------------------------
INSERT INTO public.event_details (
    id,
    tenant_id,
    title,
    slug,
    caption,
    description,
    search_text,
    start_date,
    end_date,
    promotion_start_date,
    start_time,
    end_time,
    timezone,
    location,
    directions_to_venue,
    capacity,
    admission_type,
    is_active,
    from_email,
    event_type_id,
    is_registration_required,
    is_sports_event,
    is_competition_event,
    is_live,
    is_featured_event,
    featured_event_priority_ranking,
    live_event_priority_ranking,
    payment_flow_mode,
    manual_payment_enabled,
    created_at,
    updated_at
)
SELECT
    nextval('public.event_details_id_seq'),
    'md_strikers_10',
    'MD Strikers Seed Event ' || lpad(g.n::text, 2, '0'),
    'seed-md-strikers-event-' || lpad(g.n::text, 2, '0'),
    CASE (g.n % 5)
        WHEN 0 THEN 'U13 Cup Weekend'
        WHEN 1 THEN 'Academy Showcase'
        WHEN 2 THEN 'Open Scrimmage Day'
        WHEN 3 THEN 'Futsal Challenge'
        ELSE 'Community Match Day'
    END,
    '[SEED_MD_STRIKERS_EVENTS] Maryland Strikers seed upcoming event '
        || lpad(g.n::text, 2, '0')
        || '. Weekend football program at Othello Regional Park for local testing.',
    'md strikers seed event ' || lpad(g.n::text, 2, '0') || ' football tournament',
    -- First Saturday on/after tomorrow, then weekly
    (
        CURRENT_DATE
        + 1
        + ((6 - EXTRACT(DOW FROM CURRENT_DATE + 1)::int + 7) % 7)
        + ((g.n - 1) * 7)
    )::date AS start_date,
    (
        CURRENT_DATE
        + 1
        + ((6 - EXTRACT(DOW FROM CURRENT_DATE + 1)::int + 7) % 7)
        + ((g.n - 1) * 7)
        + 1
    )::date AS end_date,
    (
        CURRENT_DATE
        + 1
        + ((6 - EXTRACT(DOW FROM CURRENT_DATE + 1)::int + 7) % 7)
        + ((g.n - 1) * 7)
        - 14
    )::date AS promotion_start_date,
    '09:00',
    '17:00',
    'America/New_York',
    'Othello Regional Park, 1901A Jefferson Pike, Brunswick, MD',
    'Park at the main lot; fields are east of the pavilion.',
    200 + g.n,
    'free',
    true,
    'mdstrikersinc@gmail.com',
    15, -- same event_type_id used by existing Strikers sports rows
    false,
    true,
    true,
    false,
    (g.n <= 3), -- first 3 featured for homepage variety
    CASE WHEN g.n <= 3 THEN g.n ELSE 0 END,
    0,
    'STRIPE_ONLY',
    false,
    now(),
    now()
FROM generate_series(1, 15) AS g(n);

-- ---------------------------------------------------------------------------
-- 12 additional tenant-level sponsors
-- ---------------------------------------------------------------------------
INSERT INTO public.event_sponsors (
    id,
    tenant_id,
    event_id,
    name,
    type,
    company_name,
    tagline,
    description,
    search_text,
    website_url,
    contact_email,
    contact_phone,
    is_active,
    priority_ranking,
    created_at,
    updated_at
)
SELECT
    nextval('public.event_sponsors_id_seq'),
    'md_strikers_10',
    NULL,
    'MD Strikers Seed Sponsor ' || lpad(g.n::text, 2, '0'),
    CASE (g.n % 4)
        WHEN 0 THEN 'Platinum'
        WHEN 1 THEN 'Gold'
        WHEN 2 THEN 'Silver'
        ELSE 'Media Partner'
    END,
    'MD Strikers Seed Co ' || lpad(g.n::text, 2, '0'),
    'Proud supporter of Maryland Strikers youth football',
    '[SEED_MD_STRIKERS_EVENTS] Seed sponsor '
        || lpad(g.n::text, 2, '0')
        || ' for local Admin / Our Sponsors testing.',
    'md strikers seed sponsor ' || lpad(g.n::text, 2, '0'),
    'https://example.test/md-strikers-seed-sponsor-' || lpad(g.n::text, 2, '0'),
    'md-strikers-seed-' || lpad(g.n::text, 2, '0') || '@example.test',
    '+1-301-555-' || lpad((1000 + g.n)::text, 4, '0'),
    true,
    100 + g.n,
    now(),
    now()
FROM generate_series(1, 12) AS g(n);

DO $$
DECLARE
    ev_count int;
    sp_count int;
BEGIN
    SELECT count(*) INTO ev_count
    FROM public.event_details
    WHERE tenant_id = 'md_strikers_10'
      AND description LIKE '%[SEED_MD_STRIKERS_EVENTS]%';

    SELECT count(*) INTO sp_count
    FROM public.event_sponsors
    WHERE tenant_id = 'md_strikers_10'
      AND description LIKE '%[SEED_MD_STRIKERS_EVENTS]%';

    RAISE NOTICE 'SEED_MD_STRIKERS_EVENTS complete: events=%, sponsors=%', ev_count, sp_count;
END $$;

COMMIT;
