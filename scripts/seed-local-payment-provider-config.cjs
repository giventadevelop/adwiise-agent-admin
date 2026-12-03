const { Client } = require('pg');

/** Tenants that need Stripe triple-validation rows for local manual ticket creates */
const TARGET_TENANTS = [
  'keralacenter_org_9',
  'adwiise_agent_admin_1',
  'kcnj_parsippany_8',
  'kcnj_parsippany_9',
];

async function main() {
  const c = new Client({
    host: '127.0.0.1',
    port: 5432,
    database: 'adwiise_agent_db',
    user: 'postgres',
    password: 'postgres',
  });
  await c.connect();

  const src = await c.query(`
    SELECT *
    FROM payment_provider_config
    WHERE provider_name = 'STRIPE'
      AND payment_method_domain_id IS NOT NULL
      AND webhook_secret_encrypted IS NOT NULL
    ORDER BY id
    LIMIT 1
  `);
  if (!src.rows.length) {
    throw new Error('No source STRIPE payment_provider_config row with PMD found');
  }
  const template = src.rows[0];
  console.log('Cloning from tenant', template.tenant_id, 'pmd', template.payment_method_domain_id);

  for (const tenantId of TARGET_TENANTS) {
    const existing = await c.query(
      `SELECT id, payment_method_domain_id FROM payment_provider_config
       WHERE tenant_id = $1 AND provider_name = 'STRIPE'`,
      [tenantId]
    );

    if (existing.rows.length) {
      const row = existing.rows[0];
      if (row.payment_method_domain_id === template.payment_method_domain_id) {
        console.log(`OK already: ${tenantId} id=${row.id}`);
        continue;
      }
      await c.query(
        `UPDATE payment_provider_config SET
           payment_method_domain_id = $1,
           provider_secret_key_encrypted = $2,
           webhook_secret_encrypted = $3,
           publishable_key = $4,
           is_active = true,
           updated_at = NOW()
         WHERE id = $5`,
        [
          template.payment_method_domain_id,
          template.provider_secret_key_encrypted,
          template.webhook_secret_encrypted,
          template.publishable_key,
          row.id,
        ]
      );
      console.log(`UPDATED: ${tenantId} id=${row.id}`);
      continue;
    }

    const inserted = await c.query(
      `INSERT INTO payment_provider_config (
         tenant_id, provider_name, payment_use_case, is_active,
         supports_acp, supports_zeffy, supports_zelle, supports_revolut,
         provider_api_key_encrypted, provider_secret_key_encrypted,
         webhook_secret_encrypted, payment_method_domain_id, publishable_key,
         fallback_order, configuration_json, created_at, updated_at
       ) VALUES (
         $1, 'STRIPE', NULL, true,
         false, false, false, false,
         $2, $3, $4, $5, $6,
         0, $7, NOW(), NOW()
       ) RETURNING id`,
      [
        tenantId,
        template.provider_api_key_encrypted,
        template.provider_secret_key_encrypted,
        template.webhook_secret_encrypted,
        template.payment_method_domain_id,
        template.publishable_key,
        template.configuration_json
          ? JSON.stringify({
              ...(typeof template.configuration_json === 'object'
                ? template.configuration_json
                : {}),
              paymentMethodDomainId: template.payment_method_domain_id,
            })
          : JSON.stringify({ paymentMethodDomainId: template.payment_method_domain_id }),
      ]
    );
    console.log(`INSERTED: ${tenantId} id=${inserted.rows[0].id}`);
  }

  const check = await c.query(
    `SELECT id, tenant_id, payment_method_domain_id, is_active
     FROM payment_provider_config
     WHERE tenant_id = ANY($1::text[]) AND provider_name = 'STRIPE'
     ORDER BY tenant_id`,
    [TARGET_TENANTS]
  );
  console.log('=== result ===');
  console.log(JSON.stringify(check.rows, null, 2));
  await c.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
