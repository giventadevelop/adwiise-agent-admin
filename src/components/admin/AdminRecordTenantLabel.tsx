'use client';

/**
 * Deprecated: the indigo Tenant ID / organization card is rendered globally by
 * AdminTenantLayoutClient via AdminTenantIdBanner.
 * This component is kept as a no-op so existing page imports do not break.
 */
export default function AdminRecordTenantLabel(_props: {
  tenantId?: string | null;
  className?: string;
}) {
  return null;
}
