import { redirect } from 'next/navigation';
import { unstable_noStore } from 'next/cache';
import type { SfCheckoutData, SfEventDetails, SfManualPaymentMethodOption, SfManualPaymentRequestInput } from '../types';
import ManualCheckoutForm, { type ManualCheckoutOptions } from './ManualCheckoutForm';
import StatusPanel from './StatusPanel';

/**
 * What a site supplies so the shared page can reach its backend. `loadEvent` and
 * `loadCheckoutData` run on the server; the two actions must be the site's own
 * 'use server' functions because the client form calls them.
 */
export interface ManualCheckoutAdapter {
  loadEvent: (eventId: string) => Promise<{ status: number; event?: SfEventDetails | null }>;
  loadCheckoutData: (eventId: string) => Promise<SfCheckoutData>;
  fetchPaymentMethods: () => Promise<Array<{ providerName: string; enabled: boolean }>>;
  /**
   * Methods this event accepts, with pay-to details (server side). When it returns a non-empty
   * list, the buyer sees only those methods; when empty or missing, the form falls back to
   * `fetchPaymentMethods` (tenant methods, or every method when none are configured).
   */
  loadEventPaymentMethods?: (eventId: string) => Promise<SfManualPaymentMethodOption[]>;
  /**
   * Creates the request. Return `error` (a message for the buyer) instead of throwing: a server
   * action that throws reaches the browser in production as a generic error, never the reason.
   */
  createPaymentRequest: (payload: SfManualPaymentRequestInput) => Promise<{ id?: number | null; error?: string }>;
}

export interface ManualCheckoutPageProps {
  params: Promise<{ id: string }> | { id: string };
  tenantId: string;
  adapter: ManualCheckoutAdapter;
  options?: ManualCheckoutOptions;
}

function isRedirectError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'digest' in error &&
    String((error as { digest?: unknown }).digest).startsWith('NEXT_REDIRECT');
}

export default async function ManualCheckoutPage({ params, tenantId, adapter, options }: ManualCheckoutPageProps) {
  unstable_noStore();
  const { id: eventId } = await params;
  const base = options?.eventsBasePath ?? '/events';

  try {
    const { status, event } = await adapter.loadEvent(eventId);

    if (status === 404) {
      return (
        <StatusPanel
          tone="neutral"
          title="Event Not Found"
          message="We couldn't find the event you're looking for. It may have been removed or the link may be incorrect."
          actions={[
            { href: base, label: 'Browse All Events', variant: 'primary' },
            { href: '/', label: 'Return to Home' },
          ]}
        />
      );
    }
    if (status < 200 || status >= 300 || !event) {
      throw new Error(`Failed to fetch event: ${status}`);
    }

    if (!event.manualPaymentEnabled || event.paymentFlowMode === 'STRIPE_ONLY') {
      redirect(`${base}/${eventId}/checkout`);
    }

    const [checkoutData, methodOptions] = await Promise.all([
      adapter.loadCheckoutData(eventId),
      adapter.loadEventPaymentMethods
        ? adapter.loadEventPaymentMethods(eventId).catch((err) => {
            console.error('[sf/manual-checkout] Could not load event payment methods; using the fallback list:', err);
            return [] as SfManualPaymentMethodOption[];
          })
        : Promise.resolve([] as SfManualPaymentMethodOption[]),
    ]);

    const mergedOptions: ManualCheckoutOptions = {
      ...options,
      requirePhone: options?.requirePhone ?? Boolean(event.manualPaymentPhoneRequired),
    };

    return (
      <ManualCheckoutForm
        initialData={checkoutData}
        eventId={eventId}
        tenantId={tenantId}
        fetchPaymentMethods={adapter.fetchPaymentMethods}
        methodOptions={methodOptions}
        createPaymentRequest={adapter.createPaymentRequest}
        options={mergedOptions}
      />
    );
  } catch (error) {
    if (isRedirectError(error)) throw error;
    console.error('[sf/manual-checkout] Error loading manual payment checkout page:', error);

    const msg = error instanceof Error ? error.message : String(error);
    let message = "We're having trouble loading the manual payment checkout page. This might be a temporary issue.";
    let hint = 'If the problem persists, please contact support or try again later.';
    let showTryAgain = true;
    let showReturnToEvent = true;

    if (msg.includes('fetch failed') || msg.includes('Network error') || msg.includes('Unable to reach')) {
      message = 'Unable to connect to the server. Please check your internet connection and try again.';
      hint = "Make sure you're connected to the internet and the server is accessible.";
    } else if (msg.includes('Authentication error') || msg.includes('JWT')) {
      message = "Authentication service is temporarily unavailable. We're working to restore access.";
      hint = 'This is likely a temporary issue. Please try again in a few moments.';
    } else if (msg.includes('not configured') || msg.includes('API_BASE_URL')) {
      message = 'The checkout system is temporarily unavailable due to a configuration issue.';
      hint = 'Please contact support if this problem continues.';
      showReturnToEvent = false;
    } else if (msg.includes('404')) {
      message = "The event you're looking for could not be found. It may have been removed or the link may be incorrect.";
      hint = "Please check the event link or browse our events page to find what you're looking for.";
      showTryAgain = false;
      showReturnToEvent = false;
    }

    return (
      <StatusPanel
        tone="error"
        title="Unable to Load Manual Payment Checkout"
        message={message}
        hint={hint}
        actions={[
          ...(showTryAgain ? [{ href: `${base}/${eventId}/manual-checkout`, label: 'Try Again', variant: 'primary' as const }] : []),
          ...(showReturnToEvent ? [{ href: `${base}/${eventId}`, label: 'Return to Event' }] : []),
          { href: base, label: 'Browse All Events' },
          { href: '/', label: 'Return to Home', variant: 'quiet' as const },
        ]}
      />
    );
  }
}
