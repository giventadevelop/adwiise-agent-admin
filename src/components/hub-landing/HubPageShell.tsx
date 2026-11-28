import type { ReactNode } from 'react';
import './hubPages.css';

export default function HubPageShell({ children }: { children: ReactNode }) {
  return (
    <main className="aa-page">
      <div className="aa-page-inner">{children}</div>
    </main>
  );
}
