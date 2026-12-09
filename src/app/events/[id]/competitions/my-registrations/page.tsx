import {
  CompetitionAuthGate,
  CompetitionSubpageLayout,
  MyRegistrationsList,
} from '@adwiise/site-features/event-competitions';
import { competitionsAdapter } from '@/lib/site-features/competitionsAdapter';
import '@adwiise/site-features/styles.css';
import '@/styles/site-features-theme.css';

export default async function MyCompetitionRegistrationsPage(props: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ payment?: string }>;
}) {
  const params = await props.params;
  const searchParams = props.searchParams ? await props.searchParams : {};
  const eventId = params.id;
  const competitionsHref = `/events/${eventId}/competitions`;
  const myRegsPath = `${competitionsHref}/my-registrations`;

  const [clerkUserId, settings, signInOk] = await Promise.all([
    competitionsAdapter.getClerkUserId?.() ?? Promise.resolve(null),
    competitionsAdapter.loadSettings(eventId),
    Promise.resolve(competitionsAdapter.isSignInAvailable?.() ?? false).then((v) => !!v),
  ]);
  const signedIn = !!clerkUserId;

  const registrations =
    signedIn && clerkUserId
      ? ((await competitionsAdapter.loadMyRegistrations?.(eventId, clerkUserId)) ?? [])
      : [];

  return (
    <CompetitionSubpageLayout
      eventId={eventId}
      title="My registrations"
      active="my-registrations"
      registrationOpen={settings?.registrationOpen ?? false}
      contentClassName="max-w-3xl"
    >
      <CompetitionAuthGate
        signedIn={signedIn}
        signInAvailable={signInOk}
        signInHref={`/sign-in?redirect_url=${encodeURIComponent(myRegsPath)}`}
        competitionsHref={competitionsHref}
      >
        <MyRegistrationsList
          eventId={eventId}
          registrations={registrations}
          paymentSuccess={searchParams.payment === 'success'}
        />
      </CompetitionAuthGate>
    </CompetitionSubpageLayout>
  );
}
