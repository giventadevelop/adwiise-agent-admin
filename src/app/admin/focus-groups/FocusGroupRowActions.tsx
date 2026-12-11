'use client';

import AdminLabeledIconButton from '@/components/admin/AdminLabeledIconButton';
import DeleteFocusGroupButton from './DeleteFocusGroupButton';

type FocusGroupRowActionsProps = {
  id: number;
  name?: string;
  slug?: string;
  tenantId?: string;
};

export default function FocusGroupRowActions({ id, name, slug, tenantId }: FocusGroupRowActionsProps) {
  const tenantQuery = tenantId ? `?tenant=${encodeURIComponent(tenantId)}` : '';

  return (
    <div className="flex flex-wrap gap-2 justify-end">
      <AdminLabeledIconButton
        label="Edit"
        intent="edit"
        size="sm"
        href={`/admin/focus-groups/${id}/edit${tenantQuery}`}
      />
      <AdminLabeledIconButton
        label="Events"
        intent="view"
        size="sm"
        href={`/admin/focus-groups/${id}/events${tenantQuery}`}
      />
      <AdminLabeledIconButton
        label="Members"
        intent="violet"
        size="sm"
        href={`/admin/focus-groups/${id}/members${tenantQuery}`}
      />
      <DeleteFocusGroupButton id={id} name={name} slug={slug} tenantId={tenantId} />
    </div>
  );
}