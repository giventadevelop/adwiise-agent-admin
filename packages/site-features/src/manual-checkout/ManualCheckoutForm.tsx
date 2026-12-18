'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import type {
  ManualPaymentMethodType,
  SfCheckoutData,
  SfManualPaymentMethodOption,
  SfManualPaymentRequestInput,
  SfTicketType,
} from '../types';
import { useSiteFeaturesUI } from '../ui/SiteFeaturesProvider';
import { MANUAL_PAYMENT_METHODS, payToLines } from './paymentMethods';

export interface ManualCheckoutOptions {
  /** Show the optional "Notes for the organizer" field (stored as buyer_notes, max 1000). Default true. */
  buyerNotes?: boolean;
  /** Require a phone number (requesterPhone) on manual checkout. Default false (read from event.manualPaymentPhoneRequired in ManualCheckoutPage). */
  requirePhone?: boolean;
  /** Image shown on sold-out ticket rows. */
  soldOutImageSrc?: string;
  /** Base path of the event routes (default "/events"). */
  eventsBasePath?: string;
}

export interface ManualCheckoutFormProps {
  initialData: SfCheckoutData;
  eventId: string;
  tenantId: string;
  /** Site server action: list of enabled manual payment providers. */
  fetchPaymentMethods: () => Promise<Array<{ providerName: string; enabled: boolean }>>;
  /**
   * Methods this event accepts, with pay-to details. When non-empty, only these are shown, in
   * this order, and `fetchPaymentMethods` is not called.
   */
  methodOptions?: SfManualPaymentMethodOption[];
  /** Site server action: creates the manual payment request and returns it with its id. */
  /**
   * Creates the request. Return `error` (a message for the buyer) instead of throwing: a server
   * action that throws reaches the browser in production as a generic error, never the reason.
   */
  createPaymentRequest: (payload: SfManualPaymentRequestInput) => Promise<{ id?: number | null; error?: string }>;
  options?: ManualCheckoutOptions;
}

/** Tickets with 20 or fewer left are shown as sold out to avoid overselling (same rule as checkout). */
const SOLD_OUT_THRESHOLD = 20;

function remainingOf(ticket: SfTicketType | undefined): number {
  if (!ticket) return 0;
  if (ticket.remainingQuantity != null) return Math.max(0, ticket.remainingQuantity);
  const available = ticket.availableQuantity ?? 0;
  const sold = ticket.soldQuantity ?? 0;
  if (!available) return Infinity;
  return Math.max(0, available - sold);
}

function isSoldOut(remaining: number): boolean {
  return Number.isFinite(remaining) && remaining <= SOLD_OUT_THRESHOLD;
}

export default function ManualCheckoutForm({
  initialData,
  eventId,
  tenantId,
  fetchPaymentMethods,
  methodOptions = [],
  createPaymentRequest,
  options = {},
}: ManualCheckoutFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const formTopRef = useRef<HTMLDivElement>(null);
  const { cn, components } = useSiteFeaturesUI();

  const scrollToFormTop = () => {
    requestAnimationFrame(() => {
      formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start', inline: 'nearest' });
    });
  };
  const { SubmitButton } = components;
  const basePath = options.eventsBasePath ?? '/events';
  const showBuyerNotes = options.buyerNotes ?? true;
  const requirePhone = options.requirePhone ?? false;
  const soldOutImageSrc = options.soldOutImageSrc ?? '/images/tickets_sold_out.jpg';

  const eventData = initialData.event;
  const ticketTypes = initialData.ticketTypes;
  const heroImageUrl = initialData.heroImageUrl;

  const cartFromParams = useMemo(() => {
    const cartParam = searchParams?.get('cart');
    if (!cartParam) return [];
    try {
      return JSON.parse(cartParam) as Array<{ ticketTypeId: number; quantity: number }>;
    } catch {
      return [];
    }
  }, [searchParams]);

  const [selectedTickets, setSelectedTickets] = useState<Record<number, number>>(() => {
    const tickets: Record<number, number> = {};
    cartFromParams.forEach((item) => {
      tickets[item.ticketTypeId] = item.quantity;
    });
    return tickets;
  });
  const [email, setEmail] = useState(searchParams?.get('email') || '');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [buyerNotes, setBuyerNotes] = useState('');
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<ManualPaymentMethodType | ''>('');
  const [proofOfPaymentFile, setProofOfPaymentFile] = useState<File | null>(null);
  const [proofOfPaymentUrl, setProofOfPaymentUrl] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [availableMethods, setAvailableMethods] = useState<Array<{ providerName: string; enabled: boolean }>>([]);
  const [paymentMethodError, setPaymentMethodError] = useState(false);
  const [contactInfoError, setContactInfoError] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [firstNameError, setFirstNameError] = useState(false);
  const [lastNameError, setLastNameError] = useState(false);
  const [phoneError, setPhoneError] = useState(false);
  const [copiedValue, setCopiedValue] = useState<string | null>(null);
  const [ticketSelectionError, setTicketSelectionError] = useState(false);
  const [acknowledgmentChecked, setAcknowledgmentChecked] = useState(false);
  const [acknowledgmentError, setAcknowledgmentError] = useState(false);

  const hasEventMethods = methodOptions.length > 0;

  /** Methods the buyer can choose, each with its pay-to details when the event provides them. */
  const methodsToShow = useMemo(() => {
    if (hasEventMethods) {
      return [...methodOptions]
        .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
        .map((option) => {
          const base = MANUAL_PAYMENT_METHODS.find((m) => m.value === option.paymentMethodType);
          return base ? { ...base, option } : null;
        })
        .filter((m): m is (typeof MANUAL_PAYMENT_METHODS)[number] & { option: SfManualPaymentMethodOption } => m !== null);
    }
    return MANUAL_PAYMENT_METHODS.filter(
      (method) => availableMethods.length === 0 || availableMethods.some((m) => m.providerName === method.value && m.enabled),
    ).map((method) => ({ ...method, option: undefined as SfManualPaymentMethodOption | undefined }));
  }, [hasEventMethods, methodOptions, availableMethods]);

  // One accepted method: choose it for the buyer.
  useEffect(() => {
    if (methodsToShow.length === 1 && !selectedPaymentMethod) setSelectedPaymentMethod(methodsToShow[0].value);
  }, [methodsToShow, selectedPaymentMethod]);

  const selectedMethod = methodsToShow.find((m) => m.value === selectedPaymentMethod);
  const selectedPayTo = payToLines(selectedMethod?.option);

  const copyToClipboard = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedValue(value);
      window.setTimeout(() => setCopiedValue((current) => (current === value ? null : current)), 2000);
    } catch {
      // Clipboard can be blocked (insecure context, permissions); the value stays visible to copy by hand.
    }
  };

  useEffect(() => {
    if (hasEventMethods) return undefined;
    let cancelled = false;
    fetchPaymentMethods()
      .then((methods) => {
        if (!cancelled) setAvailableMethods(methods || []);
      })
      .catch((err) => console.error('[sf/manual-checkout] Error fetching manual payment methods:', err));
    return () => {
      cancelled = true;
    };
  }, [fetchPaymentMethods, hasEventMethods]);

  const handleTicketChange = (ticketId: number, quantity: number) => {
    const ticketType = ticketTypes.find((t) => t.id === ticketId);
    if (!ticketType) return;

    const remaining = remainingOf(ticketType);
    const currentQty = selectedTickets[ticketId] || 0;
    // Allow decreasing a sold-out ticket, never increasing it.
    if (isSoldOut(remaining) && quantity > currentQty) return;

    if (ticketSelectionError && quantity > 0) {
      setTicketSelectionError(false);
      setError(null);
    }

    const maxOrder = ticketType.maxQuantityPerOrder ?? Infinity;
    const minOrder = ticketType.minQuantityPerOrder ?? 1;
    const maxSelectable = maxOrder === Infinity ? remaining : Math.min(remaining, maxOrder);

    let newQuantity = quantity;
    if (quantity === 0) {
      newQuantity = 0;
    } else if (quantity < currentQty) {
      newQuantity = Math.min(quantity, maxSelectable, remaining);
    } else {
      if (quantity > 0 && quantity < minOrder) newQuantity = minOrder;
      if (quantity > maxSelectable) newQuantity = maxSelectable;
      if (quantity > remaining) newQuantity = remaining;
    }

    if (newQuantity >= 0) {
      setSelectedTickets((prev) => {
        if (newQuantity === 0) {
          const { [ticketId]: _removed, ...rest } = prev;
          return rest;
        }
        return { ...prev, [ticketId]: newQuantity };
      });
    }
  };

  const totalAmount = useMemo(
    () =>
      Object.entries(selectedTickets).reduce((total, [ticketId, quantity]) => {
        const ticket = ticketTypes.find((t) => t.id === parseInt(ticketId, 10));
        return total + (ticket?.price || 0) * quantity;
      }, 0),
    [selectedTickets, ticketTypes],
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setProofOfPaymentFile(file);
      setProofOfPaymentUrl(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();

    setError(null);
    setContactInfoError(false);
    setEmailError(null);
    setFirstNameError(false);
    setLastNameError(false);
    setPhoneError(false);
    setTicketSelectionError(false);
    setPaymentMethodError(false);
    setAcknowledgmentError(false);

    const validationErrors: string[] = [];
    const hasTickets = Object.values(selectedTickets).some((qty) => qty > 0);
    const trimmedEmail = email.trim();
    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);
    const trimmedFirst = firstName.trim();
    const trimmedLast = lastName.trim();
    const trimmedPhone = phone.trim();
    const hasPhoneError = requirePhone && !trimmedPhone;

    if (!hasTickets) validationErrors.push('Please select at least one ticket');
    if (!trimmedEmail) validationErrors.push('Email is required');
    else if (!emailValid) validationErrors.push('Please enter a valid email address');
    if (!trimmedFirst) validationErrors.push('First name is required');
    if (!trimmedLast) validationErrors.push('Last name is required');
    if (hasPhoneError) validationErrors.push('Phone number is required');
    if (!selectedPaymentMethod) validationErrors.push('Please select a payment method');
    if (!acknowledgmentChecked) {
      validationErrors.push('Please acknowledge that tickets will be issued after payment confirmation');
    }

    if (validationErrors.length > 0) {
      const hasEmailError = !trimmedEmail || !emailValid;
      setTicketSelectionError(!hasTickets);
      setContactInfoError(hasEmailError || !trimmedFirst || !trimmedLast || hasPhoneError);
      setFirstNameError(!trimmedFirst);
      setLastNameError(!trimmedLast);
      setPhoneError(hasPhoneError);
      setEmailError(hasEmailError ? (trimmedEmail ? 'Please enter a valid email address' : 'Email is required') : null);
      setPaymentMethodError(!selectedPaymentMethod);
      setAcknowledgmentError(!acknowledgmentChecked);
      setError(validationErrors.join('. '));
      scrollToFormTop();
      return;
    }

    setIsSubmitting(true);
    try {
      const selectedTicketsArray = Object.entries(selectedTickets)
        .filter(([, quantity]) => quantity > 0)
        .map(([ticketTypeId, quantity]) => ({ ticketTypeId: parseInt(ticketTypeId, 10), quantity }));
      const trimmedNotes = buyerNotes.trim().slice(0, 1000);

      const payload: SfManualPaymentRequestInput = {
        tenantId,
        eventId: parseInt(eventId, 10),
        ticketTransactionId: null, // created after the organizer confirms payment
        manualPaymentMethodType: selectedPaymentMethod as ManualPaymentMethodType,
        amountDue: totalAmount,
        status: 'REQUESTED',
        requesterEmail: trimmedEmail,
        requesterFirstName: trimmedFirst,
        requesterLastName: trimmedLast,
        requesterName: `${trimmedFirst} ${trimmedLast}`,
        requesterPhone: phone.trim() || undefined,
        proofOfPaymentFileUrl: proofOfPaymentUrl || undefined,
        selectedTickets: selectedTicketsArray.length > 0 ? JSON.stringify(selectedTicketsArray) : undefined,
        ...(showBuyerNotes && trimmedNotes ? { buyerNotes: trimmedNotes } : {}),
      };

      const paymentRequest = await createPaymentRequest(payload);
      if (paymentRequest?.error) throw new Error(paymentRequest.error);
      if (!paymentRequest?.id) throw new Error('Payment request created but no ID returned');
      router.push(`${basePath}/${eventId}/manual-checkout/success?requestId=${paymentRequest.id}`);
    } catch (err: unknown) {
      console.error('[sf/manual-checkout] Error creating manual payment request:', err);
      // A thrown server action arrives as a minified framework error; never show that to a buyer.
      const raw = err instanceof Error ? err.message : '';
      const message =
        raw && !/Minified React error|Server Components render|digest/i.test(raw)
          ? raw
          : 'We could not submit your payment request. Please try again, or contact the organizer if it keeps failing.';
      setError(message);
      setIsSubmitting(false);
      scrollToFormTop();
    }
  };

  const activeTickets = ticketTypes.filter((t) => t.isActive !== false);
  const selectedEntries = Object.entries(selectedTickets).filter(([, qty]) => qty > 0);

  return (
    <div className={cn('root', 'sf-manual-checkout')} data-sf-feature="manual-checkout">
      {heroImageUrl && (
        <div className={cn('flyer')}>
          <Image src={heroImageUrl} alt={eventData.title} width={1200} height={600} className="sf-flyer-img" priority />
        </div>
      )}

      <div className="sf-container">
        <div ref={formTopRef} className={cn('card', 'sf-card--page')} style={{ scrollMarginTop: '6rem' }}>
          <h2 className={cn('title')}>Manual Payment Checkout</h2>

          {error && (
            <div className={cn('alert')} role="alert" data-sf-part="alert">
              <svg className="sf-alert-icon" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
              <div className="sf-alert-body">
                <h3 className="sf-alert-title">Unable to Submit Payment Request</h3>
                <p>{error}</p>
                <button type="button" className="sf-link-button" onClick={() => setError(null)}>
                  Dismiss
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="sf-stack" noValidate>
            {/* Tickets */}
            <section className={cn('section', ticketSelectionError && 'is-invalid')} data-sf-part="tickets">
              <h2 className={cn('sectionHeading', 'sf-section-heading--lg')}>
                Select Your Tickets
                {ticketSelectionError && <span className="sf-required-note">(Required)</span>}
              </h2>
              <div className="sf-stack">
                {activeTickets.length === 0 && <p className="sf-empty">No active ticket types available for this event.</p>}
                {activeTickets.map((ticket) => {
                  const remaining = remainingOf(ticket);
                  const soldOut = isSoldOut(remaining);
                  const maxOrder = ticket.maxQuantityPerOrder ?? Infinity;
                  const minOrder = ticket.minQuantityPerOrder ?? 1;
                  const currentQty = selectedTickets[ticket.id] || 0;
                  const maxAllowed = maxOrder === Infinity ? remaining : Math.min(remaining, maxOrder);

                  return (
                    <div key={ticket.id} className={cn('ticketRow', soldOut && 'is-sold-out')}>
                      {soldOut && (
                        <Image src={soldOutImageSrc} alt="Tickets Sold Out" width={60} height={60} className="sf-sold-out-badge" />
                      )}
                      <div className="sf-ticket-info">
                        <h3 className="sf-ticket-name">{ticket.name}</h3>
                        <p className={cn('price')}>${ticket.price.toFixed(2)}</p>
                        {ticket.description && <p className="sf-muted sf-small">{ticket.description}</p>}
                        {minOrder > 1 && <p className="sf-muted sf-xsmall">Min {minOrder} per order</p>}
                        {maxOrder !== Infinity && <p className="sf-muted sf-xsmall">Max {maxOrder} per order</p>}
                        {!soldOut && remaining <= 30 && remaining > SOLD_OUT_THRESHOLD && (
                          <p className="sf-low-stock">⚠️ Low stock - only {remaining} left!</p>
                        )}
                      </div>

                      <div className="sf-ticket-controls">
                        <div className={soldOut ? 'sf-qty is-disabled' : 'sf-qty'}>
                          <button
                            type="button"
                            className={cn('qtyButton')}
                            aria-label={`Remove one ${ticket.name}`}
                            disabled={soldOut || currentQty <= 0}
                            onClick={() => handleTicketChange(ticket.id, currentQty - 1)}
                          >
                            -
                          </button>
                          <span className="sf-qty-value" aria-live="polite">{currentQty}</span>
                          <button
                            type="button"
                            className={cn('qtyButton')}
                            aria-label={`Add one ${ticket.name}`}
                            disabled={soldOut || currentQty >= maxAllowed}
                            onClick={() => handleTicketChange(ticket.id, currentQty + 1)}
                          >
                            +
                          </button>
                        </div>
                        {currentQty > 0 && currentQty < minOrder && (
                          <p className="sf-hint is-error"><strong>Min {minOrder} required.</strong> Select {minOrder} or set to 0 to cancel.</p>
                        )}
                        {currentQty > remaining && (
                          <p className="sf-hint is-error"><strong>Only {remaining} available.</strong> Please reduce selection.</p>
                        )}
                        {maxOrder !== Infinity && currentQty > maxOrder && currentQty <= remaining && (
                          <p className="sf-hint is-error"><strong>Max {maxOrder} per order.</strong> Please reduce selection.</p>
                        )}
                        {maxOrder !== Infinity && currentQty === maxOrder && remaining > maxOrder && currentQty >= minOrder && (
                          <p className="sf-hint is-info">ℹ️ Max {maxOrder} per order</p>
                        )}
                        {currentQty === minOrder && minOrder > 1 && currentQty <= remaining && (
                          <p className="sf-hint is-ok">✓ Min requirement met ({minOrder} tickets)</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              {ticketSelectionError && <p className={cn('notice', 'is-error')}>⚠️ Please select at least one ticket to continue</p>}
            </section>

            {/* Summary */}
            <section className={cn('section')} data-sf-part="summary">
              <h2 className={cn('sectionHeading', 'sf-section-heading--lg')}>Order Summary</h2>
              <h3 className="sf-subheading">Selected Tickets</h3>
              <div className="sf-stack sf-stack--tight">
                {selectedEntries.map(([ticketId, quantity]) => {
                  const ticket = ticketTypes.find((t) => t.id === parseInt(ticketId, 10));
                  if (!ticket) return null;
                  return (
                    <div key={ticketId} className={cn('summaryRow')}>
                      <span>{ticket.name} × {quantity}</span>
                      <span className="sf-strong">${(ticket.price * quantity).toFixed(2)}</span>
                    </div>
                  );
                })}
                {selectedEntries.length === 0 && <p className="sf-muted sf-small">No tickets selected. Please select tickets above.</p>}
              </div>
              <div className="sf-total">
                <span>Total:</span>
                <span>${totalAmount.toFixed(2)}</span>
              </div>
            </section>

            {/* Contact */}
            <section className={cn('section', contactInfoError && 'is-invalid')} data-sf-part="contact">
              <h3 className={cn('sectionHeading')}>
                Contact Information
                {contactInfoError && <span className="sf-required-note">(Required fields missing)</span>}
              </h3>
              <div className="sf-grid-2">
                <div>
                  <label className={cn('label')} htmlFor="sf-mc-email">
                    Email <span className="sf-required">*</span>
                  </label>
                  <input
                    id="sf-mc-email"
                    aria-required="true"
                    type="email"
                    autoComplete="email"
                    value={email}
                    aria-invalid={!!emailError}
                    className={cn('input', emailError && 'is-invalid')}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (emailError) {
                        setEmailError(null);
                        setContactInfoError(false);
                        setError(null);
                      }
                    }}
                  />
                  {emailError && <p className="sf-field-error">{emailError}</p>}
                </div>
                <div>
                  <label className={cn('label')} htmlFor="sf-mc-first">
                    First Name <span className="sf-required">*</span>
                  </label>
                  <input
                    id="sf-mc-first"
                    type="text"
                    autoComplete="given-name"
                    value={firstName}
                    aria-invalid={firstNameError}
                    aria-required="true"
                    className={cn('input', firstNameError && 'is-invalid')}
                    onChange={(e) => {
                      setFirstName(e.target.value);
                      if (firstNameError && e.target.value.trim()) setFirstNameError(false);
                    }}
                  />
                  {firstNameError && <p className="sf-field-error">First name is required</p>}
                </div>
                <div>
                  <label className={cn('label')} htmlFor="sf-mc-last">
                    Last Name <span className="sf-required">*</span>
                  </label>
                  <input
                    id="sf-mc-last"
                    type="text"
                    autoComplete="family-name"
                    value={lastName}
                    aria-invalid={lastNameError}
                    aria-required="true"
                    className={cn('input', lastNameError && 'is-invalid')}
                    onChange={(e) => {
                      setLastName(e.target.value);
                      if (lastNameError && e.target.value.trim()) setLastNameError(false);
                    }}
                  />
                  {lastNameError && <p className="sf-field-error">Last name is required</p>}
                </div>
                <div>
                  <label className={cn('label')} htmlFor="sf-mc-phone">
                    Phone {requirePhone && <span className="sf-required">*</span>}
                  </label>
                  <input
                    id="sf-mc-phone"
                    type="tel"
                    autoComplete="tel"
                    value={phone}
                    aria-invalid={phoneError}
                    aria-required={requirePhone || undefined}
                    className={cn('input', phoneError && 'is-invalid')}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (phoneError && e.target.value.trim()) setPhoneError(false);
                    }}
                  />
                  {phoneError && <p className="sf-field-error">Phone number is required</p>}
                </div>
              </div>
            </section>

            {/* Payment method */}
            <section className={cn('section', paymentMethodError && 'is-invalid')} data-sf-part="payment-method">
              <h3 className={cn('sectionHeading')}>
                Select Payment Method <span className="sf-required">*</span>
                {paymentMethodError && <span className="sf-required-note">(Required)</span>}
              </h3>
              <div className="sf-grid-2" role="radiogroup" aria-label="Payment method">
                {methodsToShow.map((method) => {
                  const isSelected = selectedPaymentMethod === method.value;
                  const payTo = payToLines(method.option);
                  return (
                    <label key={method.value} className={cn('methodOption', isSelected && 'is-selected')}>
                      <input
                        type="radio"
                        name="paymentMethod"
                        value={method.value}
                        checked={isSelected}
                        className="sf-radio"
                        onChange={() => {
                          setSelectedPaymentMethod(method.value);
                          setPaymentMethodError(false);
                          setError(null);
                        }}
                      />
                      <span className="sf-method-logo" aria-hidden="true">{method.logo}</span>
                      <span className="sf-method-text">
                        <span className="sf-method-label">{method.label}</span>
                        <span className="sf-muted sf-small">{method.description}</span>
                        {payTo.map((line) => (
                          <span key={line.label} className="sf-method-payto">
                            <span className="sf-method-payto-label">{line.label}:</span> {line.value}
                          </span>
                        ))}
                      </span>
                    </label>
                  );
                })}
              </div>
              {paymentMethodError && <p className={cn('notice', 'is-error')}>⚠️ Please select a payment method to continue</p>}

              {selectedMethod && (selectedPayTo.length > 0 || selectedMethod.option?.instructions) && (
                <div className={cn('payTo')} data-sf-part="pay-to" aria-live="polite">
                  <h4 className="sf-pay-to-title">How to pay with {selectedMethod.label}</h4>
                  <dl className="sf-pay-to-list">
                    {selectedPayTo.map((line) => (
                      <div key={line.label} className="sf-pay-to-row">
                        <dt>{line.label}</dt>
                        <dd>
                          <span className="sf-pay-to-value">{line.value}</span>
                          {line.copyable && (
                            <button type="button" className="sf-link-button sf-copy" onClick={() => copyToClipboard(line.value)}>
                              {copiedValue === line.value ? 'Copied' : 'Copy'}
                            </button>
                          )}
                        </dd>
                      </div>
                    ))}
                    <div className="sf-pay-to-row">
                      <dt>Amount</dt>
                      <dd><span className="sf-pay-to-value">${totalAmount.toFixed(2)}</span></dd>
                    </div>
                  </dl>
                  {selectedMethod.option?.instructions && (
                    <p className="sf-pay-to-note">{selectedMethod.option.instructions}</p>
                  )}
                </div>
              )}
            </section>

            {/* Proof of payment */}
            <section className="sf-plain-section" data-sf-part="proof">
              <h3 className={cn('sectionHeading')}>Proof of Payment (Optional)</h3>
              <p className="sf-muted sf-small">Upload a screenshot or photo of your payment confirmation if available.</p>
              <input type="file" accept="image/*,.pdf" onChange={handleFileChange} className={cn('input', 'sf-file')} aria-label="Proof of payment" />
              {proofOfPaymentUrl && (
                <div className="sf-preview">
                  <p className="sf-muted sf-small">Preview:</p>
                  {proofOfPaymentFile?.type.startsWith('image/') ? (
                    // eslint-disable-next-line @next/next/no-img-element -- local blob preview
                    <img src={proofOfPaymentUrl} alt="Proof of payment preview" className="sf-preview-img" />
                  ) : (
                    <p className="sf-muted sf-small">File: {proofOfPaymentFile?.name}</p>
                  )}
                </div>
              )}
            </section>

            {/* Optional buyer notes for the organizer (buyer_notes, max 1000 chars) */}
            {showBuyerNotes && (
              <section className={cn('section')} data-sf-part="buyer-notes">
                <h3 className={cn('sectionHeading')}>
                  Notes for the organizer <span className="sf-muted sf-normal">(optional)</span>
                </h3>
                <p className="sf-muted sf-small">
                  Add a transfer memo, who paid, seating preference, or any other note the organizer should see.
                </p>
                <textarea
                  value={buyerNotes}
                  onChange={(e) => setBuyerNotes(e.target.value.slice(0, 1000))}
                  rows={4}
                  maxLength={1000}
                  placeholder="e.g. Zelle from Jane Doe; need aisle seats; paid for family of 4…"
                  className={cn('input', 'sf-textarea')}
                  aria-label="Notes for the organizer"
                />
                <p className="sf-muted sf-xsmall sf-right">{buyerNotes.length}/1000</p>
              </section>
            )}

            {/* Acknowledgment */}
            <section className={cn('section', 'sf-section--warning', acknowledgmentError && 'is-invalid')} data-sf-part="acknowledgment">
              <h3 className={cn('sectionHeading')}>
                Acknowledgment
                {acknowledgmentError && <span className="sf-required-note">(Required)</span>}
              </h3>
              <label className="sf-check">
                <input
                  type="checkbox"
                  className="sf-checkbox"
                  checked={acknowledgmentChecked}
                  onChange={(e) => {
                    setAcknowledgmentChecked(e.target.checked);
                    if (e.target.checked) {
                      setAcknowledgmentError(false);
                      setError(null);
                    }
                  }}
                />
                <span>I understand that tickets will be issued after the organizer confirms receipt of my payment.</span>
              </label>
              {acknowledgmentError && <p className={cn('notice', 'is-error')}>⚠️ Please acknowledge this statement to continue</p>}
            </section>

            <div className="sf-actions">
              <SubmitButton type="submit" disabled={isSubmitting} busy={isSubmitting} className={cn('submitButton')}>
                {isSubmitting ? 'Submitting...' : 'Submit Payment Request'}
              </SubmitButton>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
