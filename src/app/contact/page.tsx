import type { Metadata } from 'next';
import HubPageShell from '@/components/hub-landing/HubPageShell';
import HubContactForm from '@/components/hub-landing/HubContactForm';
import AdditionalContactsSection from '@/components/AdditionalContactsSection';

export const metadata: Metadata = {
  title: 'Contact Us | Adwiise Agent',
  description: 'Contact Giventa Inc about Adwiise Agent. Email sales@giventa.com or send a message from this page.',
};

export default function ContactPage() {
  return (
    <HubPageShell>
      <p className="aa-kicker">Giventa Inc · New Jersey, USA</p>
      <h1>Contact Us</h1>
      <p className="aa-lede">Your next site is a configuration. One dashboard, many site types, and a public site on your own domain.</p>

      <section className="aa-card aa-card-cream">
        <h2>Reach Giventa</h2>
        <ul className="aa-contact-list">
          <li>
            Sales: <a href="mailto:sales@giventa.com">sales@giventa.com</a>
          </li>
          <li>
            Also: <a href="mailto:info@giventa.com">info@giventa.com</a>
            {' · '}
            <a href="tel:+13123430073">+1 (312) 343-0073</a>
          </li>
          <li>
            Web: <a href="https://www.giventa.com">www.giventa.com</a>
            {' · '}
            <a href="https://www.adwiiseagent.ai/">www.adwiiseagent.ai</a>
          </li>
          <li>New Jersey, USA</li>
        </ul>
      </section>

      <section className="aa-card aa-card-cyan" aria-label="Send a message">
        <h2>Drop a line</h2>
        <p>Send a note to Giventa. We will reply to the email address you enter.</p>
        <HubContactForm />
      </section>

      <AdditionalContactsSection />
    </HubPageShell>
  );
}
