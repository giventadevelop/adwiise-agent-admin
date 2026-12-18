/**
 * Minimal DTO shapes the shared features read. They mirror the backend DTOs that every
 * satellite already has in `src/types`, so a site's own types are assignable to these.
 */

export type ManualPaymentMethodType =
  | 'ZELLE_MANUAL'
  | 'VENMO_MANUAL'
  | 'CASH_APP_MANUAL'
  | 'CASH'
  | 'CHECK'
  | 'OTHER_MANUAL';

export type ManualPaymentStatus = 'REQUESTED' | 'RECEIVED' | 'VOIDED' | 'CANCELLED' | string;

export interface SfEventDetails {
  id?: number;
  title: string;
  caption?: string | null;
  description?: string | null;
  startDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  timezone?: string | null;
  location?: string | null;
  manualPaymentEnabled?: boolean | null;
  manualPaymentPhoneRequired?: boolean | null;
  paymentFlowMode?: string | null;
}

export interface SfTicketType {
  id: number;
  name: string;
  description?: string | null;
  price: number;
  availableQuantity?: number | null;
  soldQuantity?: number | null;
  remainingQuantity?: number | null;
  maxQuantityPerOrder?: number | null;
  minQuantityPerOrder?: number | null;
  isActive?: boolean | null;
}

export interface SfCheckoutData {
  event: SfEventDetails;
  ticketTypes: SfTicketType[];
  heroImageUrl?: string | null;
}

export interface SfManualPaymentRequest {
  id?: number;
  eventId: number;
  ticketTransactionId?: number | null;
  amountDue: number;
  manualPaymentMethodType?: ManualPaymentMethodType | string;
  paymentMethodType?: string;
  paymentHandle?: string | null;
  paymentInstructions?: string | null;
  status: ManualPaymentStatus;
  createdAt?: string | null;
  buyerNotes?: string | null;
}

export interface SfTicketTransaction {
  id?: number;
  eventId?: number;
  email?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  purchaseDate?: string | null;
  totalAmount?: number | null;
  finalAmount?: number | null;
  transactionReference?: string | null;
}

export interface SfTicketTransactionItem {
  id?: number;
  ticketTypeId?: number;
  eventTicketTransactionId?: number;
  transactionId?: number;
  eventId?: number;
  quantity: number;
  pricePerUnit: number;
  totalAmount: number;
  ticketType?: { name?: string } | null;
}

/**
 * A manual payment method an event accepts, with the pay-to details shown to the buyer.
 * Comes from the backend's /api/event-manual-payment-methods/event/{id}/checkout.
 */
export interface SfManualPaymentMethodOption {
  paymentMethodType: ManualPaymentMethodType;
  /** Who receives the payment, or who a check is made payable to. */
  payeeName?: string | null;
  /** Zelle email/phone, Venmo @username, Cash App $cashtag, or check mailing address. */
  paymentHandle?: string | null;
  /** Extra instructions, such as the memo to include or where to hand in cash. */
  instructions?: string | null;
  displayOrder?: number | null;
}

/** Payload the form hands to the site's create action (site maps it to the backend DTO). */
export interface SfManualPaymentRequestInput {
  tenantId: string;
  eventId: number;
  ticketTransactionId: null;
  manualPaymentMethodType: ManualPaymentMethodType;
  amountDue: number;
  status: 'REQUESTED';
  requesterEmail: string;
  requesterFirstName: string;
  requesterLastName: string;
  /** "First Last", kept for sites whose backend mapping still reads it. */
  requesterName?: string;
  requesterPhone?: string;
  proofOfPaymentFileUrl?: string;
  selectedTickets?: string;
  buyerNotes?: string;
}
