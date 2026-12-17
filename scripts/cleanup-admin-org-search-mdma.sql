-- =============================================================================
-- Cleanup seed rows from scripts/seed-admin-org-search-mdma.sql
-- =============================================================================
-- Removes tenant_settings first (FK), then tenant_organization.
-- Markers: tenant_id mdma_seed_% / zeta_seed_%, description [SEED_ADMIN_ORG_SEARCH],
--          organization_name MDMA/Zeta Seed Org %, contact emails *@example.test seed prefixes.
--
-- Run:
--   psql "%DATABASE_URL%" -f scripts/cleanup-admin-org-search-mdma.sql
-- =============================================================================

BEGIN;

DELETE FROM public.tenant_settings
WHERE tenant_id LIKE 'mdma_seed_%'
   OR tenant_id LIKE 'zeta_seed_%'
   OR tenant_organization_id IN (
        SELECT id FROM public.tenant_organization
        WHERE description LIKE '%[SEED_ADMIN_ORG_SEARCH]%'
           OR organization_name ILIKE 'MDMA Seed Org %'
           OR organization_name ILIKE 'Zeta Seed Org %'
           OR (
                contact_email LIKE '%@example.test'
                AND (contact_email LIKE 'mdma-seed-%' OR contact_email LIKE 'zeta-seed-%')
              )
      );

DELETE FROM public.tenant_organization
WHERE description LIKE '%[SEED_ADMIN_ORG_SEARCH]%'
   OR organization_name ILIKE 'MDMA Seed Org %'
   OR organization_name ILIKE 'Zeta Seed Org %'
   OR (
        contact_email LIKE '%@example.test'
        AND (contact_email LIKE 'mdma-seed-%' OR contact_email LIKE 'zeta-seed-%')
      );

DO $$
DECLARE
    org_left int;
    settings_left int;
BEGIN
    SELECT count(*) INTO org_left
    FROM public.tenant_organization
    WHERE description LIKE '%[SEED_ADMIN_ORG_SEARCH]%';

    SELECT count(*) INTO settings_left
    FROM public.tenant_settings
    WHERE tenant_id LIKE 'mdma_seed_%' OR tenant_id LIKE 'zeta_seed_%';

    RAISE NOTICE 'SEED_ADMIN_ORG_SEARCH cleanup complete: remaining orgs=%, settings=%', org_left, settings_left;
END $$;

COMMIT;
