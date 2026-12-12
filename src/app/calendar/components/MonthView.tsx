"use client";
import { eventPath } from '@adwiise/site-features/events';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import type { CalendarEvent } from '../types/calendar.types';
import { EventTooltip } from './EventTooltip';

function getDays(year: number, month: number) {
  const first = new Date(year, month - 1, 1);
  const startDay = first.getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const cells = [] as { day: number | null }[];
  for (let i = 0; i < startDay; i++) cells.push({ day: null });
  for (let d = 1; d <= daysInMonth; d++) cells.push({ day: d });
  while (cells.length % 7 !== 0) cells.push({ day: null });
  return cells;
}

export function MonthView({ events, year, month }: { events: CalendarEvent[]; year: number; month: number }) {
  const [hoveredEvent, setHoveredEvent] = useState<CalendarEvent | null>(null);
  const [tooltipAnchor, setTooltipAnchor] = useState<DOMRect | null>(null);

  const cells = useMemo(() => getDays(year, month), [year, month]);
  const eventsByDay = useMemo(() => {
    const map = new Map<number, CalendarEvent[]>();
    for (const ev of events) {
      const day = Number(ev.startDate.split('-')[2]);
      if (!Number.isFinite(day)) continue;
      const arr = map.get(day) || [];
      arr.push(ev);
      map.set(day, arr);
    }
    return map;
  }, [events]);

  const handleEventMouseEnter = (event: CalendarEvent, e: React.MouseEvent<HTMLDivElement>) => {
    setHoveredEvent(event);
    setTooltipAnchor(e.currentTarget.getBoundingClientRect());
  };

  const handleEventMouseLeave = () => {
    setHoveredEvent(null);
    setTooltipAnchor(null);
  };

  const today = new Date();
  const isToday = (day: number | null) => {
    if (!day) return false;
    return (
      day === today.getDate() &&
      month - 1 === today.getMonth() &&
      year === today.getFullYear()
    );
  };

  return (
    <div className="bg-white rounded-lg overflow-hidden w-full max-w-full min-w-0">
      {/* Calendar Grid — short day labels below md so 7 columns fit ~360–700px */}
      <div className="grid grid-cols-7 gap-px bg-gray-200 w-full min-w-0">
        {/* Day Headers */}
        {["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map(h => (
          <div key={h} className="bg-gradient-to-br from-indigo-50 to-indigo-100 text-[10px] sm:text-xs md:text-sm font-bold text-indigo-700 text-center py-2 md:py-3 px-0.5 md:px-1 min-w-0 overflow-hidden">
            <span className="hidden md:inline">{h}</span>
            <span className="md:hidden">{h.slice(0, 3)}</span>
          </div>
        ))}

        {/* Calendar Days */}
        {cells.map((c, idx) => {
          const evs = c.day ? (eventsByDay.get(c.day) || []) : [];
          const dateStr = c.day ? `${year}-${String(month).padStart(2, '0')}-${String(c.day).padStart(2, '0')}` : null;
          const isTodayCell = isToday(c.day);

          return (
            <div
              key={idx}
              className={`min-h-[88px] sm:min-h-[100px] md:min-h-[120px] p-1 sm:p-2 bg-white min-w-0 overflow-hidden ${
                !c.day ? 'bg-gray-50' : ''
              } ${isTodayCell ? 'bg-gradient-to-br from-blue-50 to-purple-50' : ''} hover:bg-gray-50 transition-colors`}
            >
              {c.day && (
                <>
                  {/* Day Number */}
                  <div className={`text-xs sm:text-sm font-bold mb-1 ${
                    isTodayCell
                      ? 'inline-flex items-center justify-center w-7 h-7 rounded-full bg-indigo-600 text-white'
                      : 'text-gray-700'
                  }`}>
                    {c.day}
                  </div>

                  {/* Events */}
                  <div className="flex flex-col gap-1">
                    {evs.slice(0, 3).map(event => (
                      <Link
                        key={event.id}
                        href={eventPath(event)}
                        className="group text-[10px] sm:text-xs truncate px-1 sm:px-2 py-1 sm:py-1.5 rounded-lg bg-gradient-to-br from-teal-50 to-teal-100 hover:from-teal-100 hover:to-teal-200 text-teal-800 transition-colors cursor-pointer shadow-sm max-w-full"
                        onMouseEnter={(e) => handleEventMouseEnter(event, e)}
                        onMouseLeave={handleEventMouseLeave}
                      >
                        <div className="flex items-center gap-1">
                          <svg className="w-3 h-3 flex-shrink-0 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          <span className="truncate font-medium">{event.title}</span>
                        </div>
                      </Link>
                    ))}
                    {evs.length > 3 && dateStr && (
                      <Link
                        href={`/calendar?view=day&date=${dateStr}`}
                        className="text-xs px-2 py-1 text-indigo-600 hover:text-indigo-800 font-semibold hover:underline transition-colors cursor-pointer flex items-center gap-1"
                      >
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                        </svg>
                        {evs.length - 3} more
                      </Link>
                    )}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      {hoveredEvent && (
        <EventTooltip
          event={hoveredEvent}
          anchorRect={tooltipAnchor}
          onClose={handleEventMouseLeave}
        />
      )}
    </div>
  );
}


