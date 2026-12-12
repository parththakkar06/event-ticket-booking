import { useEvents } from '../../api/events';
import { EventCard } from './EventCard';

export function EventsPage() {
  return (
    <>
      <h1>Upcoming events</h1>
      <EventResults />
    </>
  );
}

function EventResults() {
  const { data: page, isPending } = useEvents();

  if (isPending) return <p role="status">Loading events…</p>;
  return (
    <ul>
      {page?.items.map((event) => (
        <EventCard key={event.id} event={event} />
      ))}
    </ul>
  );
}
