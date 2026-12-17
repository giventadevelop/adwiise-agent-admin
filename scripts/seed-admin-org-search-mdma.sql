-- =============================================================================
-- Seed ~60 tenant_organization + tenant_settings rows for Admin Home search tests
-- =============================================================================
-- Purpose: Exercise organization-name and tenant-ID search / pagination on
--   http://localhost:3001/admin (AdminTenantWorkspacePicker RESULTS_PAGE_SIZE=12).
--
-- Shape:
--   50 x "MDMA Seed Org NN"  + tenant_id mdma_seed_NN
--   10 x "Zeta Seed Org NN"  + tenant_id zeta_seed_NN  (distractors)
-- Marker: description / emails contain [SEED_ADMIN_ORG_SEARCH]
--
-- Sequences (JHipster per-table):
--   public.tenant_organization_id_seq
--   public.tenant_settings_id_seq
--
-- Run (examples):
--   psql "%DATABASE_URL%" -f scripts/seed-admin-org-search-mdma.sql
--   psql -h localhost -U postgres -d your_db -f scripts/seed-admin-org-search-mdma.sql
--
-- Cleanup:
--   psql ... -f scripts/cleanup-admin-org-search-mdma.sql
--
-- Safe for local/dev only. Do NOT run against production.
-- Idempotent: deletes prior seed rows (by marker / tenant_id prefix) then re-inserts.
-- =============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- Prior seed cleanup (same rules as cleanup-admin-org-search-mdma.sql)
-- ---------------------------------------------------------------------------
DELETE FROM public.tenant_settings
WHERE tenant_id LIKE 'mdma_seed_%'
   OR tenant_id LIKE 'zeta_seed_%'
   OR tenant_organization_id IN (
        SELECT id FROM public.tenant_organization
        WHERE description LIKE '%[SEED_ADMIN_ORG_SEARCH]%'
           OR organization_name ILIKE 'MDMA Seed Org %'
           OR organization_name ILIKE 'Zeta Seed Org %'
           OR contact_email LIKE '%@example.test'
              AND (contact_email LIKE 'mdma-seed-%' OR contact_email LIKE 'zeta-seed-%')
      );

DELETE FROM public.tenant_organization
WHERE description LIKE '%[SEED_ADMIN_ORG_SEARCH]%'
   OR organization_name ILIKE 'MDMA Seed Org %'
   OR organization_name ILIKE 'Zeta Seed Org %'
   OR (
        contact_email LIKE '%@example.test'
        AND (contact_email LIKE 'mdma-seed-%' OR contact_email LIKE 'zeta-seed-%')
      );

-- ---------------------------------------------------------------------------
-- Build seed definition (60 rows)
-- ---------------------------------------------------------------------------
CREATE TEMP TABLE seed_admin_org_search (
    n               int PRIMARY KEY,
    prefix          text NOT NULL,   -- mdma | zeta
    org_name        text NOT NULL,
    tenant_id       text NOT NULL,
    contact_email   text NOT NULL,
    city            text,
    state_province  text
) ON COMMIT DROP;

INSERT INTO seed_admin_org_search (n, prefix, org_name, tenant_id, contact_email, city, state_province)
SELECT
    g.n,
    'mdma',
    'MDMA Seed Org ' || lpad(g.n::text, 2, '0'),
    'mdma_seed_' || lpad(g.n::text, 2, '0'),
    'mdma-seed-' || lpad(g.n::text, 2, '0') || '@example.test',
    CASE (g.n % 5)
        WHEN 0 THEN 'Newark'
        WHEN 1 THEN 'Jersey City'
        WHEN 2 THEN 'Paterson'
        WHEN 3 THEN 'Edison'
        ELSE 'Princeton'
    END,
    'NJ'
FROM generate_series(1, 50) AS g(n);

INSERT INTO seed_admin_org_search (n, prefix, org_name, tenant_id, contact_email, city, state_province)
SELECT
    100 + g.n,  -- avoid PK clash with 1..50
    'zeta',
    'Zeta Seed Org ' || lpad(g.n::text, 2, '0'),
    'zeta_seed_' || lpad(g.n::text, 2, '0'),
    'zeta-seed-' || lpad(g.n::text, 2, '0') || '@example.test',
    CASE (g.n % 3)
        WHEN 0 THEN 'Trenton'
        WHEN 1 THEN 'Camden'
        ELSE 'Hoboken'
    END,
    'NJ'
FROM generate_series(1, 10) AS g(n);

-- ---------------------------------------------------------------------------
-- Insert organizations
-- ---------------------------------------------------------------------------
CREATE TEMP TABLE seed_admin_org_ids (
    n     int PRIMARY KEY,
    org_id bigint NOT NULL
) ON COMMIT DROP;

WITH inserted AS (
    INSERT INTO public.tenant_organization (
        id,
        organization_name,
        contact_email,
        contact_phone,
        contact_person_name,
        description,
        domain,
        city,
        state_province,
        country,
        subscription_plan,
        subscription_status,
        is_active,
        created_at,
        updated_at
    )
    SELECT
        nextval('public.tenant_organization_id_seq'),
        s.org_name,
        s.contact_email,
        '+1-555-010' || lpad((s.n % 100)::text, 2, '0'),
        'Seed Contact ' || lpad((s.n % 100)::text, 2, '0'),
        '[SEED_ADMIN_ORG_SEARCH] Local sample for Admin Home org/tenant search pagination.',
        lower(s.prefix) || '-seed-' || lpad((s.n % 100)::text, 2, '0') || '.example.test',
        s.city,
        s.state_province,
        'US',
        'BASIC',
        'ACTIVE',
        true,
        now(),
        now()
    FROM seed_admin_org_search s
    ORDER BY s.n
    RETURNING id, organization_name
)
INSERT INTO seed_admin_org_ids (n, org_id)
SELECT s.n, i.id
FROM inserted i
JOIN seed_admin_org_search s ON s.org_name = i.organization_name;

-- ---------------------------------------------------------------------------
-- Insert one tenant_settings (website) per organization
-- ---------------------------------------------------------------------------
INSERT INTO public.tenant_settings (
    id,
    tenant_id,
    tenant_organization_id,
    site_type,
    allow_user_registration,
    require_admin_approval,
    enable_guest_registration,
    max_events_per_month,
    max_attendees_per_event,
    default_event_capacity,
    created_at,
    updated_at
)
SELECT
    nextval('public.tenant_settings_id_seq'),
    s.tenant_id,
    ids.org_id,
    'EVENT_ORG',
    true,
    false,
    true,
    50,
    500,
    200,
    now(),
    now()
FROM seed_admin_org_search s
JOIN seed_admin_org_ids ids ON ids.n = s.n
ORDER BY s.n;

-- ---------------------------------------------------------------------------
-- Summary
-- ---------------------------------------------------------------------------
DO $$
DECLARE
    org_count int;
    settings_count int;
BEGIN
    SELECT count(*) INTO org_count
    FROM public.tenant_organization
    WHERE description LIKE '%[SEED_ADMIN_ORG_SEARCH]%';

    SELECT count(*) INTO settings_count
    FROM public.tenant_settings
    WHERE tenant_id LIKE 'mdma_seed_%' OR tenant_id LIKE 'zeta_seed_%';

    RAISE NOTICE 'SEED_ADMIN_ORG_SEARCH complete: % organizations, % tenant_settings', org_count, settings_count;
    RAISE NOTICE 'Test: search MDMA (expect 50), mdma_seed_07 (expect 1), Zeta (expect 10)';
END $$;

COMMIT;
