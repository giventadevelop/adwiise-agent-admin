'use client';

import { useEffect, useState } from 'react';

/**
 * In-field × used by the admin home feature search. Shown by the parent only
 * while the text box has a value.
 */
export default function SearchFieldClearButton({
  onClear,
  label = 'Clear search',
  showLabel = false,
}: {
  onClear: () => void;
  label?: string;
  /** Show a visible "Clear" text next to the × icon. */
  showLabel?: boolean;
}) {
  if (showLabel) {
    return (
      <button
        type="button"
        onClick={onClear}
        className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-gray-50 px-2 py-1 text-xs font-semibold text-gray-600 hover:bg-gray-100 hover:text-gray-800"
        title={label}
        aria-label={label}
      >
        <span aria-hidden="true" className="text-base leading-none">×</span>
        Clear
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onClear}
      className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-1.5 text-gray-400 hover:text-gray-700"
      title="Clear search"
      aria-label={label}
    >
      ×
    </button>
  );
}

/** Clears an uncontrolled form field by id and submits its form. */
export function ClearNativeFieldButton({
  inputId,
  label = 'Clear search',
}: {
  inputId: string;
  label?: string;
}) {
  const [hasValue, setHasValue] = useState(false);

  useEffect(() => {
    const input = document.getElementById(inputId) as HTMLInputElement | null;
    if (!input) return;
    const sync = () => setHasValue(input.value.trim().length > 0);
    sync();
    input.addEventListener('input', sync);
    return () => input.removeEventListener('input', sync);
  }, [inputId]);

  if (!hasValue) return null;

  return (
    <SearchFieldClearButton
      label={label}
      onClear={() => {
        const input = document.getElementById(inputId) as HTMLInputElement | null;
        if (!input) return;
        input.value = '';
        setHasValue(false);
        input.form?.requestSubmit();
      }}
    />
  );
}
