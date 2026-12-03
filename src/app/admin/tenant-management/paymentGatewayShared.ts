export type PaymentGatewayOption = {
  code: string;
  label: string;
  hint?: string | null;
  checkoutMode?: string | null;
};

export type PaymentUseCaseOption = {
  code: string;
  label: string;
  hint?: string | null;
};

export type TenantGatewayRow = {
  id?: number | null;
  providerName: string;
  paymentUseCase: string;
  publishableKey: string;
  paymentMethodDomainId: string;
  configurationJson: string;
  isActive: boolean;
  fallbackOrder: number;
  apiKeyConfigured: boolean;
  secretKeyConfigured: boolean;
  webhookSecretConfigured: boolean;
};

/** Sync dedicated PMD field into configurationJson for resolvers that read JSON. */
export function mergePaymentMethodDomainIntoConfigJson(
  configurationJson: string,
  paymentMethodDomainId: string
): string {
  const pmd = paymentMethodDomainId.trim();
  let cfg: Record<string, unknown> = {};
  if (configurationJson.trim()) {
    try {
      const parsed = JSON.parse(configurationJson);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        cfg = { ...(parsed as Record<string, unknown>) };
      }
    } catch {
      // start fresh if malformed
    }
  }
  if (pmd) {
    cfg.paymentMethodDomainId = pmd;
  } else {
    delete cfg.paymentMethodDomainId;
    delete cfg.payment_method_domain_id;
    delete cfg.stripePaymentMethodDomainId;
  }
  return Object.keys(cfg).length ? JSON.stringify(cfg) : '';
}

export function isStripeGatewayReady(
  row: Pick<
    TenantGatewayRow,
    'providerName' | 'isActive' | 'paymentMethodDomainId' | 'webhookSecretConfigured'
  >
): boolean {
  return (
    String(row.providerName || '').toUpperCase() === 'STRIPE' &&
    row.isActive !== false &&
    Boolean(row.paymentMethodDomainId?.trim()) &&
    Boolean(row.webhookSecretConfigured)
  );
}
