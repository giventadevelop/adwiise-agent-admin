'use client';

import { createPortal } from 'react-dom';
import { FaTimes } from 'react-icons/fa';
import type { RepositoryDirectoryRow } from './ApiServerActions';

function folderName(path: string): string {
  const trimmed = path.trim();
  if (!trimmed) return '';
  const parts = trimmed.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] || trimmed;
}

function cell(value: string) {
  if (!value) return <span className="text-gray-400 italic">(empty)</span>;
  return <span className="break-all">{value}</span>;
}

export default function RepositoryDetailsTooltip({
  row,
  anchorRect,
  serialNumber,
  onClose,
  onTooltipMouseEnter,
  onTooltipMouseLeave,
}: {
  row: RepositoryDirectoryRow | null;
  anchorRect: DOMRect | null;
  serialNumber?: number;
  onClose: () => void;
  onTooltipMouseEnter: () => void;
  onTooltipMouseLeave: () => void;
}) {
  if (!row || !anchorRect || typeof document === 'undefined') return null;

  const tooltipWidth = 640;
  const spacing = 16;
  const isMobile = window.innerWidth <= 768;
  let top = anchorRect.top;
  let left = anchorRect.right + spacing;
  if (isMobile) {
    left = Math.max(spacing, (window.innerWidth - tooltipWidth) / 2);
    top = Math.max(spacing, anchorRect.top - 40);
  } else if (left + tooltipWidth > window.innerWidth) {
    left = anchorRect.left - tooltipWidth - spacing;
  }
  const estimatedHeight = 420;
  if (top + estimatedHeight > window.innerHeight) top = window.innerHeight - estimatedHeight - spacing;
  if (top < spacing) top = spacing;
  if (left < spacing) left = spacing;

  const details: { label: string; value: string }[] = [
    { label: 'Settings ID', value: String(row.id) },
    { label: 'Organization', value: row.organizationName },
    { label: 'Organization ID', value: row.organizationId != null ? String(row.organizationId) : '' },
    { label: 'Tenant ID', value: row.tenantId },
    { label: 'Repository URL', value: row.repositoryUrl },
    { label: 'Local folder', value: row.repositoryProjectFolder },
    { label: 'Folder name', value: folderName(row.repositoryProjectFolder) },
  ];

  return createPortal(
    <div
      role="dialog"
      aria-label={`Repository details for ${row.tenantId}`}
      onMouseEnter={onTooltipMouseEnter}
      onMouseLeave={onTooltipMouseLeave}
      style={{
        position: 'fixed',
        top,
        left,
        zIndex: 9999,
        width: isMobile ? Math.min(tooltipWidth, window.innerWidth - 32) : tooltipWidth,
        maxHeight: isMobile ? '70vh' : 480,
        overflowY: 'auto',
        background: '#fff',
        border: '2px solid #7c3aed',
        borderRadius: 16,
        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.2)',
        padding: 20,
      }}
    >
      <div className="mb-4 flex items-center justify-between border-b border-gray-200 pb-2">
        <div className="flex items-center gap-3">
          {serialNumber != null && (
            <div className="rounded-full bg-violet-100 px-3 py-1 text-sm font-bold text-violet-800">#{serialNumber}</div>
          )}
          <span className="text-sm font-medium text-gray-600">Repository details</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-red-500 text-white shadow-lg hover:bg-red-600"
          aria-label="Close details"
          title="Close"
        >
          <FaTimes />
        </button>
      </div>
      <table className="w-full border-collapse">
        <tbody>
          {details.map((detail) => (
            <tr key={detail.label} className="border-b border-gray-100">
              <th className="w-44 py-3 pr-4 text-left text-sm font-semibold text-gray-700">{detail.label}</th>
              <td className="py-3 text-sm text-gray-600">{cell(detail.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>,
    document.body,
  );
}
