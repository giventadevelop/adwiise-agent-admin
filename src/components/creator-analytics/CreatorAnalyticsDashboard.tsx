'use client';

import { useState } from 'react';
import './creatorAnalytics.css';

type RangeId = '7' | '28' | '90';

type Snapshot = {
  kpis: { label: string; value: string; delta: string; up: boolean; fill: string }[];
  bars: { day: string; views: number }[];
  videos: { title: string; meta: string; fill: string }[];
  audience: { label: string; detail: string }[];
};

const snapshots: Record<RangeId, Snapshot> = {
  '7': {
    kpis: [
      { label: 'Views', value: '128,400', delta: '+12.4%', up: true, fill: '#fff3b8' },
      { label: 'Watch time', value: '6,420 hrs', delta: '+4.1%', up: true, fill: '#c9f8ff' },
      { label: 'Subscribers', value: '+1,086', delta: '+8.0%', up: true, fill: '#ffd9ee' },
      { label: 'Estimated revenue', value: '$2,480.00', delta: '−2.6%', up: false, fill: '#e6deff' },
    ],
    bars: [
      { day: 'Mon', views: 14200 },
      { day: 'Tue', views: 16800 },
      { day: 'Wed', views: 15100 },
      { day: 'Thu', views: 21400 },
      { day: 'Fri', views: 19600 },
      { day: 'Sat', views: 23800 },
      { day: 'Sun', views: 17500 },
    ],
    videos: [
      { title: 'School site, live in four days', meta: '38,200 views · 4:12 avg', fill: '#19e6ff' },
      { title: 'Match day: MD Strikers', meta: '27,640 views · 2:48 avg', fill: '#ff8ad0' },
      { title: 'Parish feast photo walk', meta: '19,110 views · 6:05 avg', fill: '#ffe98a' },
      { title: 'Pricing tickets with the agent', meta: '14,880 views · 5:21 avg', fill: '#5b2eff' },
    ],
    audience: [
      { label: 'Mobile', detail: '61% of views' },
      { label: 'Desktop', detail: '28% of views' },
      { label: 'Tablet', detail: '11% of views' },
      { label: 'Returning viewers', detail: '44% of plays' },
    ],
  },
  '28': {
    kpis: [
      { label: 'Views', value: '486,920', delta: '+9.2%', up: true, fill: '#fff3b8' },
      { label: 'Watch time', value: '24,180 hrs', delta: '+6.4%', up: true, fill: '#c9f8ff' },
      { label: 'Subscribers', value: '+4,312', delta: '+5.1%', up: true, fill: '#ffd9ee' },
      { label: 'Estimated revenue', value: '$9,640.00', delta: '+1.8%', up: true, fill: '#e6deff' },
    ],
    bars: [
      { day: 'W1', views: 98000 },
      { day: 'W2', views: 112400 },
      { day: 'W3', views: 126800 },
      { day: 'W4', views: 149720 },
    ],
    videos: [
      { title: 'School site, live in four days', meta: '121,400 views · 4:06 avg', fill: '#19e6ff' },
      { title: 'How the hub publishes a domain', meta: '88,220 views · 7:14 avg', fill: '#5b2eff' },
      { title: 'Match day: MD Strikers', meta: '74,010 views · 2:51 avg', fill: '#ff8ad0' },
      { title: 'Parish feast photo walk', meta: '51,640 views · 5:48 avg', fill: '#ffe98a' },
    ],
    audience: [
      { label: 'Mobile', detail: '58% of views' },
      { label: 'Desktop', detail: '31% of views' },
      { label: 'Tablet', detail: '11% of views' },
      { label: 'Returning viewers', detail: '49% of plays' },
    ],
  },
  '90': {
    kpis: [
      { label: 'Views', value: '1,402,300', delta: '+18.7%', up: true, fill: '#fff3b8' },
      { label: 'Watch time', value: '71,540 hrs', delta: '+11.0%', up: true, fill: '#c9f8ff' },
      { label: 'Subscribers', value: '+12,904', delta: '+14.2%', up: true, fill: '#ffd9ee' },
      { label: 'Estimated revenue', value: '$28,150.00', delta: '+7.4%', up: true, fill: '#e6deff' },
    ],
    bars: [
      { day: 'Jan', views: 310200 },
      { day: 'Feb', views: 402800 },
      { day: 'Mar', views: 689300 },
    ],
    videos: [
      { title: 'School site, live in four days', meta: '402,100 views · 4:01 avg', fill: '#19e6ff' },
      { title: 'How the hub publishes a domain', meta: '266,440 views · 7:02 avg', fill: '#5b2eff' },
      { title: 'Match day: MD Strikers', meta: '198,770 views · 2:44 avg', fill: '#ff8ad0' },
      { title: 'Gallery search from a banner', meta: '141,220 views · 3:36 avg', fill: '#ffe98a' },
    ],
    audience: [
      { label: 'Mobile', detail: '54% of views' },
      { label: 'Desktop', detail: '34% of views' },
      { label: 'Tablet', detail: '12% of views' },
      { label: 'Returning viewers', detail: '52% of plays' },
    ],
  },
};

const ranges: { id: RangeId; label: string }[] = [
  { id: '7', label: '7 days' },
  { id: '28', label: '28 days' },
  { id: '90', label: '90 days' },
];

export default function CreatorAnalyticsDashboard() {
  const [range, setRange] = useState<RangeId>('7');
  const data = snapshots[range];
  const peak = Math.max(...data.bars.map((bar) => bar.views));

  return (
    <main className="ca-dash">
      <header className="ca-head">
        <div>
          <p className="ca-kicker">
            <span className="ca-kicker-mark" aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path strokeLinecap="round" d="M4 19V5M4 19h16M8 15v-3M12 15V8M16 15v-6" />
              </svg>
            </span>
            Creator analytics
          </p>
          <h1>
            Your audience, <span>in one view.</span>
          </h1>
          <p className="ca-lede">
            Sample figures for the studio channel. Switch the range to see views, watch time, and revenue move together.
          </p>
        </div>
        <div className="ca-ranges" role="group" aria-label="Date range">
          {ranges.map((item) => (
            <button
              key={item.id}
              type="button"
              className="ca-pill"
              aria-pressed={range === item.id}
              onClick={() => setRange(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      <section className="ca-kpis" aria-label="Channel totals">
        {data.kpis.map((kpi) => (
          <article key={kpi.label} className="ca-kpi" style={{ background: kpi.fill }}>
            <p className="ca-kpi-label">{kpi.label}</p>
            <p className="ca-kpi-value">{kpi.value}</p>
            <p className={kpi.up ? 'ca-delta ca-delta-up' : 'ca-delta ca-delta-down'}>
              {kpi.delta} vs previous
            </p>
          </article>
        ))}
      </section>

      <div className="ca-grid">
        <section className="ca-card" aria-labelledby="views-heading">
          <h2 id="views-heading">Views</h2>
          <p className="ca-card-note">Each bar is that period’s published views. The tallest bar is the peak.</p>
          <div className="ca-chart" role="img" aria-label="Views by period">
            {data.bars.map((bar) => (
              <div key={bar.day} className="ca-col">
                <div
                  className="ca-bar"
                  style={{ height: `${Math.max(12, Math.round((bar.views / peak) * 100))}%` }}
                  title={`${bar.day}: ${bar.views.toLocaleString('en-US')} views`}
                />
                <span className="ca-day">{bar.day}</span>
              </div>
            ))}
          </div>
          <table className="ca-sr">
            <caption>Views by period</caption>
            <tbody>
              {data.bars.map((bar) => (
                <tr key={bar.day}>
                  <th scope="row">{bar.day}</th>
                  <td>{bar.views.toLocaleString('en-US')} views</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="ca-card ca-card-pink" aria-labelledby="audience-heading">
          <h2 id="audience-heading">Where they watch</h2>
          <p className="ca-card-note">Share of plays in the selected range.</p>
          <div className="ca-rows">
            {data.audience.map((row) => (
              <div key={row.label} className="ca-row">
                <strong>{row.label}</strong>
                <span>{row.detail}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="ca-card" style={{ marginTop: 24 }} aria-labelledby="videos-heading">
        <h2 id="videos-heading">Top videos</h2>
        <p className="ca-card-note">Ranked by views in this range. Thumbnails are color marks, not screenshots.</p>
        <ol className="ca-videos">
          {data.videos.map((video, index) => (
            <li key={video.title} className="ca-video">
              <div className="ca-thumb" style={{ background: video.fill }} aria-hidden="true" />
              <div>
                <h3>
                  {index + 1}. {video.title}
                </h3>
                <p>{video.meta}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
