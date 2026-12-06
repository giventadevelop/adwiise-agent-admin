/**
 * Map facility manual-payment API failures to short operator-facing text.
 * Backend routes may be undeployed (404) while the Next UI is already wired.
 */
export function facilityManualPaymentApiError(
  statusOrBody: number | string,
  bodyText?: string
): string {
  const status = typeof statusOrBody === 'number' ? statusOrBody : undefined;
  const raw =
    typeof statusOrBody === 'string'
      ? statusOrBody
      : bodyText != null
        ? bodyText
        : '';
  const text = String(raw || '');
  const lower = text.toLowerCase();
  const looks404 =
    status === 404 ||
    lower.includes('"status":404') ||
    lower.includes('"status": 404') ||
    (lower.includes('not found') &&
      (lower.includes('facility-manual-payment') || lower.includes('/api/facility-manual')));

  if (looks404) {
    return (
      'Facility manual payments are not available yet: the backend API ' +
      '(/api/facility-manual-payments or /api/facility-manual-payment-methods) returned Not Found. ' +
      'Deploy the routes and tables described in ' +
      'src/app/admin/facilities/help/FACILITY_MANUAL_PAYMENTS_BACKEND.md, then refresh this page.'
    );
  }

  if (text.trim()) {
    // Prefer a short message if Spring JSON is present
    try {
      const parsed = JSON.parse(text) as { message?: string; error?: string; path?: string };
      if (parsed?.path?.includes('facility-manual') || parsed?.message === 'Not Found') {
        return facilityManualPaymentApiError(404, text);
      }
      if (parsed?.message && parsed.message !== 'Not Found') return parsed.message;
    } catch {
      /* keep raw */
    }
    if (text.length > 280) return `${text.slice(0, 280)}…`;
    return text;
  }

  return (
    `Facility manual payment request failed${status != null ? ` (${status})` : ''}. ` +
    'The backend may not be deployed yet — see FACILITY_MANUAL_PAYMENTS_BACKEND.md.'
  );
}
