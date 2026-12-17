-- =============================================================================
-- Cleanup seed rows from scripts/seed-md-strikers-events-sponsors.sql
-- =============================================================================
-- Removes seeded event_sponsors and event_details for tenant md_strikers_10
-- marked with [SEED_MD_STRIKERS_EVENTS] (and matching name/slug/email patterns).
--
-- Run (local Docker):
--   Get-Content scripts/cleanup-md-strikers-events-sponsors.sql |
--     docker exec -i adwiise_agent_db-postgresql-1 psql -U postgres -d adwiise_agent_db
-- =============================================================================

BEGIN;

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

DO $$
DECLARE
    ev_left int;
    sp_left int;
BEGIN
    SELECT count(*) INTO ev_left
    FROM public.event_details
    WHERE tenant_id = 'md_strikers_10'
      AND description LIKE '%[SEED_MD_STRIKERS_EVENTS]%';

    SELECT count(*) INTO sp_left
    FROM public.event_sponsors
    WHERE tenant_id = 'md_strikers_10'
      AND description LIKE '%[SEED_MD_STRIKERS_EVENTS]%';

    RAISE NOTICE 'SEED_MD_STRIKERS_EVENTS cleanup complete: remaining events=%, sponsors=%', ev_left, sp_left;
END $$;

COMMIT;
