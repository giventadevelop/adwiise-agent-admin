import AdminPageShell from '@/components/admin/AdminPageShell';
import type { LastMatchDTO } from '@/types/lastMatch';
import { listMatchCards } from './ApiServerActions';
import MatchCardsAdminClient from './MatchCardsAdminClient';

export const dynamic = 'force-dynamic';

type MatchCardSearchParams = { tenant?: string };

export default async function MatchCardsAdminPage(props: {
  searchParams?: Promise<MatchCardSearchParams> | MatchCardSearchParams;
}) {
  const searchParams =
    props.searchParams && typeof (props.searchParams as Promise<MatchCardSearchParams>).then === 'function'
      ? await (props.searchParams as Promise<MatchCardSearchParams>)
      : ((props.searchParams as MatchCardSearchParams | undefined) ?? {});

  const tenantId = searchParams.tenant?.trim() || undefined;
  let initialCards: LastMatchDTO[] = [];
  try {
    initialCards = await listMatchCards(tenantId);
  } catch (error) {
    console.error('[MatchCardsAdminPage] Failed to load match cards:', error);
  }

  return (
    <AdminPageShell maxWidth="6xl">
      <MatchCardsAdminClient initialCards={initialCards} />
    </AdminPageShell>
  );
}
