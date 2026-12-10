'use client';

import { useEffect, useRef, useState } from 'react';
import { useSiteFeaturesUI } from '../ui/SiteFeaturesProvider';
import { agendaDateLabel, agendaTimeLabel, groupAgendaItems } from './data';
import type { SfEventAgenda } from './types';

export interface EventAgendaProps {
  eventId: number;
  /** Event start date (ISO); items without a scheduleDate are listed under it. */
  eventStartDate?: string | null;
  /** The site's 'use server' action that calls loadEventAgenda. */
  load?: (eventId: number) => Promise<SfEventAgenda>;
  /** Already loaded agenda (server pages); skips `load`. */
  agenda?: SfEventAgenda;
  heading?: string;
  /** Which parts to show: both (default), only the timed program, or only the flyer. */
  parts?: 'all' | 'program' | 'flyer';
  /** Flyer as a compact card with View/Download (default) or as a full-width banner. */
  flyerLayout?: 'card' | 'banner';
}

// Two instances on one page (program in the details panel, flyer banner lower down) share one request.
const inflight = new Map<number, Promise<SfEventAgenda>>();
function loadOnce(eventId: number, load: (id: number) => Promise<SfEventAgenda>): Promise<SfEventAgenda> {
  let p = inflight.get(eventId);
  if (!p) {
    p = load(eventId);
    inflight.set(eventId, p);
    const clear = () => setTimeout(() => inflight.delete(eventId), 5000);
    p.then(clear, clear);
  }
  return p;
}

/** Agenda flyer (view and download) and the timed program as a day-grouped table. Renders nothing when the event has neither. */
export default function EventAgenda({ eventId, eventStartDate, load, agenda: initial, heading = 'Event Day Agenda', parts = 'all', flyerLayout = 'card' }: EventAgendaProps) {
  const { cn } = useSiteFeaturesUI();
  const [agenda, setAgenda] = useState<SfEventAgenda | null>(initial ?? null);
  const [failed, setFailed] = useState<Set<string>>(new Set());
  const [viewing, setViewing] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (initial || !load || !eventId) return;
    let live = true;
    loadOnce(eventId, load).then((a) => { if (live) setAgenda(a); }).catch(() => { if (live) setAgenda({ items: [], flyer: null }); });
    return () => { live = false; };
  }, [eventId, load, initial]);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (viewing && !d.open) d.showModal();
    if (!viewing && d.open) d.close();
  }, [viewing]);

  if (!agenda) return null;
  const items = parts === 'flyer' ? [] : agenda.items;
  const flyer = parts === 'program' ? null : agenda.flyer;
  if (items.length === 0 && !flyer) return null;

  return (
    <section className={cn('root', 'sf-agenda')} data-sf-part="event-agenda" aria-label={heading}>
      {flyer && flyerLayout === 'banner' && (
        <figure className="sf-agenda-banner" data-sf-part="event-agenda-flyer">
          <img className="sf-agenda-banner-bg" src={flyer.url} alt="" aria-hidden="true" />
          <button type="button" className="sf-agenda-banner-hit" onClick={() => setViewing(true)} aria-label={`View ${flyer.title}`}>
            <img src={flyer.url} alt={flyer.title} />
          </button>
        </figure>
      )}

      {flyer && flyerLayout === 'card' && (
        <div className={cn('card', 'sf-agenda-flyer')}>
          <button type="button" className="sf-agenda-flyer-thumb" onClick={() => setViewing(true)} aria-label={`View ${flyer.title}`}>
            <img src={flyer.url} alt={flyer.title} loading="lazy" />
          </button>
          <div className="sf-agenda-flyer-body">
            <h2 className={cn('sectionHeading')}>{flyer.title}</h2>
            <p className="sf-small sf-muted">View or download the full-day event schedule.</p>
            <div className="sf-agenda-flyer-actions">
              <button type="button" className="sf-button sf-button--primary" onClick={() => setViewing(true)}>View</button>
              <a href={flyer.url} download className="sf-button" target="_blank" rel="noopener noreferrer">Download</a>
            </div>
          </div>
        </div>
      )}

      {items.length > 0 && (
        <div className="sf-agenda-program">
          <h2 className={cn('sectionHeading')}>{heading}</h2>
          {groupAgendaItems(items, eventStartDate).map((group) => (
            <div key={group.dateKey} className="sf-agenda-day">
              <h3 className="sf-agenda-date">{agendaDateLabel(group.dateKey)}</h3>
              <div className={cn('table', 'sf-agenda-table-wrap')}>
                <table className="sf-agenda-table">
                  <thead>
                    <tr>
                      <th scope="col" className="sf-agenda-col-time">Time</th>
                      <th scope="col" className="sf-agenda-col-program">Program</th>
                      <th scope="col" className="sf-agenda-col-desc">Details</th>
                      <th scope="col" className="sf-agenda-col-media">
                        <span className="sf-sr-only">Image</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.items.map((item, i) => {
                      const key = `agenda-${item.id ?? i}`;
                      const thumb = item.imageUrl && !failed.has(key) ? item.imageUrl : null;
                      const time = agendaTimeLabel(item);
                      return (
                        <tr key={item.id ?? `${item.title}-${i}`} className="sf-agenda-row">
                          <td className="sf-agenda-col-time" data-label="Time">
                            {time ? (
                              <span className="sf-agenda-time">{time}</span>
                            ) : (
                              <span className="sf-agenda-time-empty sf-muted">—</span>
                            )}
                          </td>
                          <td className="sf-agenda-col-program" data-label="Program">
                            <span className="sf-agenda-title">{item.title}</span>
                          </td>
                          <td className="sf-agenda-col-desc" data-label="Details">
                            {item.description?.trim() ? (
                              <p className="sf-small sf-muted sf-agenda-desc">{item.description}</p>
                            ) : (
                              <span className="sf-agenda-desc-empty sf-muted">—</span>
                            )}
                          </td>
                          <td className="sf-agenda-col-media" data-label="Image">
                            {thumb ? (
                              <img
                                className="sf-agenda-thumb"
                                src={thumb}
                                alt=""
                                loading="lazy"
                                onError={() => setFailed((s) => new Set(s).add(key))}
                              />
                            ) : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {flyer && (
        <dialog ref={dialogRef} className={cn('card', 'sf-sp-viewer')} onClose={() => setViewing(false)} aria-label={flyer.title}>
          <button type="button" className="sf-team-close" onClick={() => setViewing(false)} aria-label="Close">×</button>
          <div className="sf-sp-viewer-media"><img src={flyer.url} alt={flyer.title} /></div>
        </dialog>
      )}
    </section>
  );
}
