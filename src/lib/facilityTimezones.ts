/** Curated IANA zones for facility space admin select. */
export const DEFAULT_FACILITY_TIMEZONE = 'America/New_York';

export const FACILITY_TIMEZONE_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'America/New_York', label: 'Eastern — America/New_York' },
  { value: 'America/Chicago', label: 'Central — America/Chicago' },
  { value: 'America/Denver', label: 'Mountain — America/Denver' },
  { value: 'America/Phoenix', label: 'Arizona — America/Phoenix' },
  { value: 'America/Los_Angeles', label: 'Pacific — America/Los_Angeles' },
  { value: 'America/Anchorage', label: 'Alaska — America/Anchorage' },
  { value: 'Pacific/Honolulu', label: 'Hawaii — Pacific/Honolulu' },
  { value: 'America/Toronto', label: 'Toronto — America/Toronto' },
  { value: 'America/Vancouver', label: 'Vancouver — America/Vancouver' },
  { value: 'UTC', label: 'UTC' },
];

export function normalizeFacilityTimezone(value: string | null | undefined): string {
  const t = (value || '').trim();
  return t || DEFAULT_FACILITY_TIMEZONE;
}
