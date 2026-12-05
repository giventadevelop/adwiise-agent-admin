import { unstable_noStore } from 'next/cache';
import type { SfBackend } from '../core/backend';
import { loadExecutiveTeam } from './data';
import ExecutiveTeamDirectory, { type ExecutiveTeamDirectoryProps } from './ExecutiveTeamDirectory';

/** Body of /team (executive committee). The site keeps its own page frame around it. */
export async function ExecutiveTeam({ backend, ...props }: { backend: SfBackend } & Omit<ExecutiveTeamDirectoryProps, 'members'>) {
  unstable_noStore();
  const members = await loadExecutiveTeam(backend);
  return <ExecutiveTeamDirectory members={members} {...props} />;
}
