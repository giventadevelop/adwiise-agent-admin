import type { SfFocusGroupExtras } from './types';

// Stored as a trailing HTML comment in focus_group.description (admin writes it; no DB column).
const START = '<!--KCNJ_FG_EXTRAS:';
const END = ':KCNJ_FG_EXTRAS-->';

export function parseFocusGroupDescription(raw?: string | null): { description: string; extras: SfFocusGroupExtras } {
  const text = raw ?? '';
  const startIdx = text.indexOf(START);
  const endIdx = text.indexOf(END);
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) return { description: text.trim(), extras: {} };
  let extras: SfFocusGroupExtras = {};
  try {
    extras = JSON.parse(text.slice(startIdx + START.length, endIdx).trim()) as SfFocusGroupExtras;
  } catch {
    extras = {};
  }
  return { description: `${text.slice(0, startIdx)}${text.slice(endIdx + END.length)}`.trim(), extras };
}
