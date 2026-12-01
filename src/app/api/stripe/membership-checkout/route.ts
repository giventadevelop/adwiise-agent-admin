import { NextRequest, NextResponse } from 'next/server';
import { getAppUrl } from '@/lib/env';
import { createMembershipCheckout, MembershipBillingError } from '@/lib/membership/membershipBillingServer';

/**
 * Start Stripe Checkout for a membership plan. The backend creates the session in the tenant's
 * chosen Stripe account (platform or the tenant's own).
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const membershipPlanId = Number(body.membershipPlanId);
    if (!membershipPlanId) {
      return NextResponse.json({ error: 'Membership plan ID is required' }, { status: 400 });
    }

    const baseUrl = getAppUrl();
    const successUrl: string = body.successUrl || `${baseUrl}/membership/success?session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl: string = body.cancelUrl || `${baseUrl}/membership?canceled=true`;

    const { sessionUrl } = await createMembershipCheckout(membershipPlanId, successUrl, cancelUrl);
    return NextResponse.json({ sessionUrl });
  } catch (err) {
    if (err instanceof MembershipBillingError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    console.error('[MEMBERSHIP-CHECKOUT] Error creating checkout session:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
