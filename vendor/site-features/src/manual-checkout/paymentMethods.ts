import type { ManualPaymentMethodType, SfManualPaymentMethodOption } from '../types';

export const MANUAL_PAYMENT_METHODS: Array<{
  value: ManualPaymentMethodType;
  label: string;
  description: string;
  logo: string;
}> = [
  { value: 'ZELLE_MANUAL', label: 'Zelle', description: 'Send money directly to the organizer via Zelle', logo: '💸' },
  { value: 'VENMO_MANUAL', label: 'Venmo', description: 'Send money directly to the organizer via Venmo', logo: '💳' },
  { value: 'CASH_APP_MANUAL', label: 'Cash App', description: 'Send money directly to the organizer via Cash App', logo: '💵' },
  { value: 'CASH', label: 'Cash', description: 'Pay with cash at the event', logo: '💵' },
  { value: 'CHECK', label: 'Check', description: 'Pay with a check', logo: '📝' },
  { value: 'OTHER_MANUAL', label: 'Other', description: 'Other manual payment method', logo: '💼' },
];

export function paymentMethodLabel(methodType?: string | null): string {
  return MANUAL_PAYMENT_METHODS.find((m) => m.value === methodType)?.label || methodType || '';
}

/** Labels for the pay-to fields of each method, as the buyer reads them. */
const PAY_TO_LABELS: Record<ManualPaymentMethodType, { payee: string; handle: string }> = {
  ZELLE_MANUAL: { payee: 'Zelle recipient', handle: 'Send Zelle to' },
  VENMO_MANUAL: { payee: 'Venmo account name', handle: 'Venmo username' },
  CASH_APP_MANUAL: { payee: 'Cash App account name', handle: 'Cash App $Cashtag' },
  CASH: { payee: 'Pay cash to', handle: 'Where to pay' },
  CHECK: { payee: 'Make check payable to', handle: 'Mail or hand in check to' },
  OTHER_MANUAL: { payee: 'Pay to', handle: 'Payment details' },
};

export interface PayToLine {
  label: string;
  value: string;
  /** Offer a copy button (handles people paste into their payment app). */
  copyable: boolean;
}

/** The pay-to details of a method as labelled lines, skipping empty fields. */
export function payToLines(option?: SfManualPaymentMethodOption | null): PayToLine[] {
  if (!option) return [];
  const labels = PAY_TO_LABELS[option.paymentMethodType] ?? PAY_TO_LABELS.OTHER_MANUAL;
  const lines: PayToLine[] = [];
  const payee = option.payeeName?.trim();
  const handle = option.paymentHandle?.trim();
  if (payee) lines.push({ label: labels.payee, value: payee, copyable: false });
  if (handle) {
    lines.push({
      label: labels.handle,
      value: handle,
      copyable: option.paymentMethodType !== 'CASH' && option.paymentMethodType !== 'CHECK',
    });
  }
  return lines;
}
