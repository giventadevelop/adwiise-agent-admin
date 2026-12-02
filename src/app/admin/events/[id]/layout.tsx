import type { ReactNode } from 'react';
import { fetchEventDetailsServer } from '@/app/admin/ApiServerActions';
import { AdminRecordTenantProvider } from '@/app/admin/AdminTenantContext';

/**
 * Every page under one event works on that event's tenant, so the admin context is
 * re-provided with the event's tenant (the layout tenant bar is hidden on these pages).
 */
export default async function EventRecordLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: { id: string } | Promise<{ id: string }>;
}) {
  const resolved = await params;
  const eventId = Number(resolved?.id);
  let tenantId: string | undefined;
  if (Number.isFinite(eventId) && eventId > 0) {
    try {
      const event = await fetchEventDetailsServer(eventId);
      tenantId = event?.tenantId?.trim() || undefined;
    } catch {
      tenantId = undefined;
    }
  }
  return <AdminRecordTenantProvider tenantId={tenantId}>{children}</AdminRecordTenantProvider>;
}
