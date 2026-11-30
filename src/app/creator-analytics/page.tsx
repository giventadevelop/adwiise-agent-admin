import type { Metadata } from 'next';
import CreatorAnalyticsDashboard from '@/components/creator-analytics/CreatorAnalyticsDashboard';

export const metadata: Metadata = {
  title: 'Creator analytics',
  description: 'Sample creator analytics dashboard for views, watch time, subscribers, and revenue.',
};

export default function CreatorAnalyticsPage() {
  return <CreatorAnalyticsDashboard />;
}
