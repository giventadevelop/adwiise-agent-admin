export type TenantPaymentReadinessMissing =
  | 'stripe_row'
  | 'payment_method_domain_id'
  | 'webhook_secret'
  | 'inactive';

export type TenantPaymentReadiness = {
  ready: boolean;
  tenantId: string;
  paymentMethodDomainId?: string;
  missing: TenantPaymentReadinessMissing[];
  setupPath: string;
  message: string;
};

export type TenantPaymentCredentialSnapshot = {
  providerName?: string | null;
  paymentUseCase?: string | null;
  isActive?: boolean | null;
  paymentMethodDomainId?: string | null;
  configurationJson?: string | null;
  webhookSecretConfigured?: boolean | null;
};

function pmdFromConfigurationJson(raw: string | null | undefined): string | undefined {
  if (!raw || !raw.trim()) return undefined;
  try {
    const cfg = JSON.parse(raw) as Record<string, unknown>;
    const value =
      cfg.paymentMethodDomainId || cfg.payment_method_domain_id || cfg.stripePaymentMethodDomainId;
    return typeof value === 'string' && value.trim() ? value.trim() : undefined;
  } catch {
    return undefined;
  }
}

export function resolvePaymentMethodDomainIdFromCredential(
  row: TenantPaymentCredentialSnapshot
): string | undefined {
  const direct = row.paymentMethodDomainId?.trim();
  if (direct) return direct;
  return pmdFromConfigurationJson(row.configurationJson ?? undefined);
}

/** Evaluate Stripe ticketing readiness from gateway credential rows. */
export function evaluateTenantPaymentReadiness(
  tenantId: string,
  rows: TenantPaymentCredentialSnapshot[],
  setupPath: string
): TenantPaymentReadiness {
  const stripeRows = rows.filter((row) => String(row.providerName || '').toUpperCase() === 'STRIPE');
  if (stripeRows.length === 0) {
    return {
      ready: false,
      tenantId,
      missing: ['stripe_row'],
      setupPath,
      message: `Payment provider not configured for tenant ${tenantId}. Add an active Stripe gateway with Payment Method Domain ID and webhook secret before selling tickets.`,
    };
  }

  const preferred =
    stripeRows.find((row) => row.isActive !== false && resolvePaymentMethodDomainIdFromCredential(row)) ||
    stripeRows.find((row) => row.isActive !== false) ||
    stripeRows[0];

  const missing: TenantPaymentReadinessMissing[] = [];
  if (preferred.isActive === false) missing.push('inactive');
  const paymentMethodDomainId = resolvePaymentMethodDomainIdFromCredential(preferred);
  if (!paymentMethodDomainId) missing.push('payment_method_domain_id');
  if (!preferred.webhookSecretConfigured) missing.push('webhook_secret');

  const ready = missing.length === 0;
  return {
    ready,
    tenantId,
    paymentMethodDomainId,
    missing,
    setupPath,
    message: ready
      ? `Stripe payment provider is ready for tenant ${tenantId}.`
      : `Payment provider incomplete for tenant ${tenantId}: missing ${missing.join(', ')}. Configure Stripe (Payment Method Domain ID + webhook secret) before checkout or Add Sold Ticket.`,
  };
}

export function defaultPaymentSetupPath(): string {
  return '/admin/tenant-management/settings?tab=integrations';
}

export function paymentSetupPathForSettingsId(settingsId: number | string): string {
  return `/admin/tenant-management/settings/${settingsId}/edit?tab=integrations`;
}

/** Stripe gateway (PMD + webhook) is required only when the event can take card checkout. */
export function eventRequiresStripeProvider(paymentFlowMode?: string | null): boolean {
  return String(paymentFlowMode || 'STRIPE_ONLY').toUpperCase() !== 'MANUAL_ONLY';
}
