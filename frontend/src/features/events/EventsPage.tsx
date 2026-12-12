import { useEvents } from '../../api/events';
import { EventCard } from './EventCard';

export function EventsPage() {
  const { data: page } = useEvents();
  return (
    <>
      <h1>Upcoming events</h1>
      <ul>
        {page?.items.map((event) => (
          <EventCard key={event.id} event={event} />
        ))}
      </ul>
    </>
  );
}
