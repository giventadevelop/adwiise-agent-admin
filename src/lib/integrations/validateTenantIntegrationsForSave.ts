/** Shared copy for integration save validation dialogs and inline field errors. */
export function integrationDisableHint(featureToggleLabel: string): string {
  return `Or turn off "${featureToggleLabel}" on the Integrations tab if you do not intend to use this feature.`;
}

export type WhatsappIntegrationField =
  | 'twilioWhatsappFrom'
  | 'twilioAccountSid'
  | 'twilioAuthToken';

export type WhatsappIntegrationSaveValidationResult =
  | { valid: true }
  | {
      valid: false;
      fieldErrors: Partial<Record<WhatsappIntegrationField, string>>;
      summary: string;
      details: string[];
    };

const WHATSAPP_TOGGLE = 'Enable WhatsApp Integration';

/**
 * Validates WhatsApp config before save (runs even when Integrations tab is not mounted).
 * The shared platform sender (whatsappSenderMode PLATFORM) needs nothing else. A tenant's own Twilio
 * account (TENANT) needs its WhatsApp number, Account SID, and an auth token unless one is already saved.
 */
export function validateWhatsappIntegrationForSave(data: {
  enableWhatsappIntegration?: boolean;
  whatsappSenderMode?: string | null;
  twilioWhatsappFrom?: string | null;
  twilioAccountSid?: string | null;
  twilioAuthToken?: string | null;
  twilioAuthTokenSet?: boolean | null;
  removeSavedToken?: boolean;
}): WhatsappIntegrationSaveValidationResult {
  if (!data.enableWhatsappIntegration || (data.whatsappSenderMode || 'PLATFORM') !== 'TENANT') {
    return { valid: true };
  }

  const fieldErrors: Partial<Record<WhatsappIntegrationField, string>> = {};
  const missingLabels: string[] = [];

  const phone = (data.twilioWhatsappFrom?.trim() ?? '').replace(/^whatsapp:/i, '');
  const sid = data.twilioAccountSid?.trim() ?? '';
  const token = data.twilioAuthToken?.trim() ?? '';
  const hasSavedToken = !!data.twilioAuthTokenSet && !data.removeSavedToken;

  if (!phone) {
    missingLabels.push('WhatsApp number');
    fieldErrors.twilioWhatsappFrom = 'Enter the WhatsApp number registered in your Twilio account.';
  } else if (!/^\+[1-9]\d{1,14}$/.test(phone)) {
    fieldErrors.twilioWhatsappFrom = 'Enter a valid international phone number (e.g., +15558394609).';
  }

  if (!sid) {
    missingLabels.push('Twilio Account SID');
    fieldErrors.twilioAccountSid = 'Account SID is required for your own Twilio account.';
  } else if (!/^AC[a-f0-9]{32}$/.test(sid)) {
    fieldErrors.twilioAccountSid =
      'Enter a valid Twilio Account SID (AC followed by 32 hex characters).';
  }

  if (!token && !hasSavedToken) {
    missingLabels.push('Twilio Auth Token');
    fieldErrors.twilioAuthToken = 'Auth Token is required for your own Twilio account.';
  } else if (token && token.length < 32) {
    fieldErrors.twilioAuthToken = 'Auth Token must be at least 32 characters.';
  }

  if (Object.keys(fieldErrors).length === 0) {
    return { valid: true };
  }

  if (missingLabels.length > 0) {
    return {
      valid: false,
      fieldErrors,
      summary: 'Your own WhatsApp number is selected but required fields are missing.',
      details: [
        `These fields are required: ${missingLabels.join(', ')}.`,
        'Complete them on the Integrations tab, or choose the shared platform sender.',
        integrationDisableHint(WHATSAPP_TOGGLE),
      ],
    };
  }

  return {
    valid: false,
    fieldErrors,
    summary: 'WhatsApp Integration has invalid configuration.',
    details: [
      'Fix the highlighted fields on the Integrations tab.',
      integrationDisableHint(WHATSAPP_TOGGLE),
    ],
  };
}
