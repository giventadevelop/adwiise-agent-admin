import type { Metadata } from 'next';
import Link from 'next/link';
import HubPageShell from '@/components/hub-landing/HubPageShell';

export const metadata: Metadata = {
  title: 'About Us | Adwiise Agent',
  description:
    'Adwiise Agent by Giventa Inc hosts many public sites from one admin dashboard: communities, schools, sports teams, churches, and shops.',
};

const siteTypes = [
  { title: 'Event organization', body: 'Events, calendar, gallery, and sponsors. Live at mcefee-temp.com.' },
  { title: 'Community and cultural', body: 'Events, sponsors, and galleries. Live at keralacenter.org.' },
  { title: 'Church', body: 'Events plus leadership pages.' },
  { title: 'Sports team', body: 'Roster, leagues, and tournaments. Live at md-strikers.com.' },
  { title: 'Music', body: 'Its own pages and admin tiles.' },
  { title: 'School', body: 'Staff, departments, news, and fee invoices. Template at bst-school-demo.com.' },
  { title: 'Personal and hybrid profile', body: 'Profile-first public sites.' },
  { title: 'Retail and shop packs', body: 'Gas station, liquor, restaurant, and clinic, with an operator dashboard.' },
];

const liveSites = [
  { name: 'Kerala Center', href: 'https://www.keralacenter.org/', body: 'Parsippany Malayali community. Events, sponsors, galleries, and a public homepage. Designed and developed by Giventa Inc.' },
  { name: 'MD Strikers', href: 'https://www.md-strikers.com/', body: 'Roster, leagues, tournaments, events, and gallery.' },
  { name: 'MCEFEE', href: 'https://www.mcefee-temp.com/', body: 'Event listings, ticketing, media, and community pages.' },
  { name: 'School template', href: 'https://www.bst-school-demo.com', body: 'Staff, departments, facilities, activities, pages, highlights, news, events, gallery, downloads, and fee invoices.' },
];

export default function AboutPage() {
  return (
    <HubPageShell>
      <p className="aa-kicker">Adwiise Agent by Giventa Inc</p>
      <h1>About Us</h1>
      <div className="aa-intro">
        <p className="aa-lede">Many sites. One platform. Days, not a new build.</p>
        <p className="aa-lede">
          One admin dashboard onboards, brands, and runs public websites for communities, schools, sports teams, and churches. Each organization gets a site on its own domain. Staff manage it from the same hub, with AI-based tools built in.
        </p>
      </div>

      <section className="aa-card aa-card-cream">
        <h2>A new website used to take a season</h2>
        <p>
          A one-off site meant its own design, its own hosting, its own payments, and its own maintenance. A modernization planned in September 2025 ran 16–20 weeks. That proposal was a donated one-off build, with a monthly operating fee. It is not Adwiise Agent pricing. Every next parish, school, or club would start that clock again.
        </p>
      </section>

      <section className="aa-card aa-card-cyan">
        <h2>One platform. Many public sites.</h2>
        <div className="aa-grid">
          <div className="aa-tile">
            <strong>Onboard a tenant</strong>
            <span>Site type, Tenant ID, branding, and its own domain.</span>
          </div>
          <div className="aa-tile">
            <strong>Public site goes live</strong>
            <span>On the organization’s own domain.</span>
          </div>
          <div className="aa-tile">
            <strong>Staff manage it</strong>
            <span>In the same admin dashboard.</span>
          </div>
        </div>
        <p>keralacenter.org, md-strikers.com, and mcefee-temp.com are three hostnames on one system.</p>
      </section>

      <section className="aa-card aa-card-lavender">
        <h2>Site types from one switch</h2>
        <p>The site type decides which admin tiles appear.</p>
        <div className="aa-grid">
          {siteTypes.map((item) => (
            <div className="aa-tile" key={item.title}>
              <strong>{item.title}</strong>
              <span>{item.body}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="aa-card aa-card-pink">
        <h2>The next site is a configuration, not a rebuild</h2>
        <ol className="aa-steps">
          {['Onboarding request', 'Approve', 'Set site type and domain', 'Brand it', 'Publish'].map((step, index) => (
            <li key={step}>
              <b>{index + 1}</b>
              {step}
            </li>
          ))}
        </ol>
        <p>
          The same dashboard runs keralacenter.org, the Strikers site, and the MCEFEE site. A platform admin can see every tenant. Presets and shared tools make the turnaround quick.
        </p>
      </section>

      <section className="aa-card aa-card-mint">
        <h2>Sell tickets. Collect fees. Take donations.</h2>
        <p>Event management covers dates, ticket types, sponsors, performers, contacts, and check-in. Payments stay on the same tenant.</p>
        <div className="aa-grid">
          <div className="aa-tile"><strong>Stripe</strong><span>Tickets and memberships.</span></div>
          <div className="aa-tile"><strong>Givebutter</strong><span>Donations.</span></div>
          <div className="aa-tile"><strong>Razorpay</strong><span>India school fees.</span></div>
          <div className="aa-tile"><strong>Zelle, cash, check</strong><span>Manual methods, where enabled.</span></div>
        </div>
        <p>Each tenant keeps its own gateway credentials. The gateway stays on that tenant.</p>
      </section>

      <section className="aa-card aa-card-peach">
        <h2>Media that keeps the homepage current</h2>
        <div className="aa-grid">
          <div className="aa-tile"><strong>Galleries</strong><span>Staff upload in the dashboard.</span></div>
          <div className="aa-tile"><strong>Event photos</strong><span>Public pages pick them up.</span></div>
          <div className="aa-tile"><strong>Sponsor banners</strong><span>Searchable by the words on the picture.</span></div>
          <div className="aa-tile"><strong>Homepage hero</strong><span>Cycles through current images.</span></div>
        </div>
        <p>
          Image text is read from banners, so a visitor can find a sponsor from the words on the picture. The same media tools run on keralacenter.org, the sports site, and the school gallery.
        </p>
      </section>

      <section className="aa-card aa-card-ice">
        <h2>Four sites already live</h2>
        <div className="aa-grid">
          {liveSites.map((site) => (
            <div className="aa-tile" key={site.name}>
              <strong>{site.name}</strong>
              <span>{site.body} </span>
              <a href={site.href}>{site.href.replace(/^https?:\/\//, '')}</a>
            </div>
          ))}
        </div>
      </section>

      <section className="aa-card aa-card-sand">
        <h2>We build the platform. We run your site.</h2>
        <p>
          Giventa Inc builds and operates the platform, then delivers customer sites as a service. One system covers community websites, sports sites, event ticketing, school operations, church presence, and retail operator tools.
        </p>
        <p>Giventa’s service is setup, site type, domain, payments, and ongoing operation. The customer gets a finished site and a dashboard. Providing AI-based solutions.</p>
        <p>
          <Link href="/contact" style={{ color: '#4a21e0', fontWeight: 700 }}>
            Talk with Giventa
          </Link>
        </p>
      </section>
    </HubPageShell>
  );
}
