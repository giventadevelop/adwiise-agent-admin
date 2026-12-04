import type { ManualPaymentMethodType } from '../types';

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
