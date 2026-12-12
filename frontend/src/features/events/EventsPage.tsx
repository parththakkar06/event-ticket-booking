import { useSearchParams } from 'react-router';
import { errorMessage } from '../../api/errorMessage';
import { useEvents } from '../../api/events';
import { buttonStyles } from '../../components/buttonStyles';
import { MessagePage } from '../../components/MessagePage';
import { EventCard } from './EventCard';
import { readFilters, toApiQuery, type Filters } from './filters';

export function EventsPage() {
  const [searchParams] = useSearchParams();
  const filters = readFilters(searchParams);

  return (
    <>
      <h1>Upcoming events</h1>
      <EventResults filters={filters} />
    </>
  );
}

function EventResults({ filters }: { filters: Filters }) {
  const { data: page, isPending, error, refetch } = useEvents(toApiQuery(filters));

  if (isPending) return <p role="status">Loading events…</p>;
  if (error) {
    return (
      <MessagePage heading="h2" title="We couldn’t load the events" message={errorMessage(error)}>
        <button type="button" className={buttonStyles.primary} onClick={() => void refetch()}>
          Try again
        </button>
      </MessagePage>
    );
  }
  if (page.total === 0) {
    return (
      <MessagePage
        heading="h2"
        title="No upcoming events"
        message="New events appear here as soon as they’re added."
      >
        <button type="button" className={buttonStyles.secondary} onClick={() => void refetch()}>
          Check again
        </button>
      </MessagePage>
    );
  }
  return (
    <ul>
      {page.items.map((event) => (
        <EventCard key={event.id} event={event} />
      ))}
    </ul>
  );
}
