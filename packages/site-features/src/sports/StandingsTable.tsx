import type { SfLeagueStandingRow } from './types';

export interface StandingsTableProps {
  rows: SfLeagueStandingRow[];
  /** Caption above the table, for example the league name and season. */
  caption?: string;
  /** Show goals for / against columns (default true). Off for sports without goals. */
  showGoals?: boolean;
  emptyText?: string;
}

/**
 * League table for any sports site (sf-* classes, themed by --sf-* tokens). Server or client.
 * Rows come from loadLeagueStandings; the site's home club row gets `is-home-club`.
 */
export default function StandingsTable({ rows, caption, showGoals = true, emptyText = 'No standings yet.' }: StandingsTableProps) {
  if (!rows.length) return <p className="sf-notice" data-sf-part="standings">{emptyText}</p>;
  const sorted = [...rows].sort((a, b) => (a.position ?? 999) - (b.position ?? 999) || b.points - a.points);
  return (
    <div className="sf-table-wrap sf-standings" data-sf-part="standings">
      <table className="sf-table">
        {caption ? <caption className="sf-standings-caption">{caption}</caption> : null}
        <thead>
          <tr>
            <th className="sf-center" scope="col">#</th>
            <th scope="col">Club</th>
            <th className="sf-center" scope="col" title="Played">P</th>
            <th className="sf-center" scope="col" title="Won">W</th>
            <th className="sf-center" scope="col" title="Drawn">D</th>
            <th className="sf-center" scope="col" title="Lost">L</th>
            {showGoals ? (
              <>
                <th className="sf-center" scope="col" title="Goals for">GF</th>
                <th className="sf-center" scope="col" title="Goals against">GA</th>
                <th className="sf-center" scope="col" title="Goal difference">GD</th>
              </>
            ) : null}
            <th className="sf-center" scope="col" title="Points">Pts</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((row, i) => (
            <tr key={row.leagueClubId} className={row.homeClub ? 'is-home-club' : undefined}>
              <td className="sf-center">{row.position ?? i + 1}</td>
              <td>
                <span className="sf-standings-club">
                  {row.logoUrl ? <img src={row.logoUrl} alt="" className="sf-standings-logo" loading="lazy" /> : null}
                  {row.clubName}
                </span>
              </td>
              <td className="sf-center">{row.played}</td>
              <td className="sf-center">{row.won}</td>
              <td className="sf-center">{row.drawn}</td>
              <td className="sf-center">{row.lost}</td>
              {showGoals ? (
                <>
                  <td className="sf-center">{row.goalsFor}</td>
                  <td className="sf-center">{row.goalsAgainst}</td>
                  <td className="sf-center">{row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}</td>
                </>
              ) : null}
              <td className="sf-center sf-standings-points">{row.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
