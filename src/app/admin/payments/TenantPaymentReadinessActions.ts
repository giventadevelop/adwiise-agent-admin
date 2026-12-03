'use server';

import { resolveAdminMutationTenantId } from '@/app/admin/adminAccessServer';
import { fetchTenantSettingsByTenantId } from '@/app/admin/tenant-management/settings/ApiServerActions';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import { getApiBaseUrl } from '@/lib/env';
import {
  defaultPaymentSetupPath,
  evaluateTenantPaymentReadiness,
  paymentSetupPathForSettingsId,
  type TenantPaymentCredentialSnapshot,
  type TenantPaymentReadiness,
} from '@/lib/payments/tenantPaymentReadiness';

function normalizeCredentialRows(data: unknown): TenantPaymentCredentialSnapshot[] {
  if (!Array.isArray(data)) return [];
  return data.map((item) => {
    const row = item as Record<string, unknown>;
    return {
      providerName: row.providerName != null ? String(row.providerName) : null,
      paymentUseCase: row.paymentUseCase != null ? String(row.paymentUseCase) : null,
      isActive: row.isActive !== false,
      paymentMethodDomainId:
        typeof row.paymentMethodDomainId === 'string' ? row.paymentMethodDomainId : null,
      configurationJson:
        typeof row.configurationJson === 'string' ? row.configurationJson : null,
      webhookSecretConfigured: Boolean(row.webhookSecretConfigured),
    };
  });
}

async function resolveSetupPath(tenantId: string): Promise<string> {
  try {
    const settings = await fetchTenantSettingsByTenantId(tenantId);
    if (settings?.id != null) {
      return paymentSetupPathForSettingsId(settings.id);
    }
  } catch (err) {
    console.warn('[fetchTenantPaymentReadinessServer] settings lookup failed:', err);
  }
  return defaultPaymentSetupPath();
}

/**
 * Server-side Stripe ticketing readiness for a tenant (payment_provider_config via credentials API).
 */
export async function fetchTenantPaymentReadinessServer(
  tenantId?: string
): Promise<TenantPaymentReadiness> {
  const scopedTenantId = await resolveAdminMutationTenantId(tenantId);
  const setupPath = await resolveSetupPath(scopedTenantId);

  try {
    const res = await fetchWithJwtRetry(
      `${getApiBaseUrl()}/api/payment-gateway-credentials?tenantId=${encodeURIComponent(scopedTenantId)}`,
      {
        cache: 'no-store',
        headers: { 'X-Tenant-ID': scopedTenantId },
      }
    );
    if (!res.ok) {
      console.warn(
        '[fetchTenantPaymentReadinessServer] credentials fetch failed:',
        res.status,
        await res.text().catch(() => '')
      );
      return evaluateTenantPaymentReadiness(scopedTenantId, [], setupPath);
    }
    const rows = normalizeCredentialRows(await res.json());
    return evaluateTenantPaymentReadiness(scopedTenantId, rows, setupPath);
  } catch (err) {
    console.error('[fetchTenantPaymentReadinessServer] error:', err);
    return evaluateTenantPaymentReadiness(scopedTenantId, [], setupPath);
  }
}
