import { useParams } from 'react-router';
import { useEvent } from '../../api/events';
import { EventForm } from './EventForm';

export function EditEventPage() {
  const { eventId = '' } = useParams();
  const { data: event } = useEvent(eventId);

  if (!event) return null;
  return (
    <>
      <h1 className="text-heading font-semibold break-words condensed">Edit {event.name}</h1>
      <EventForm event={event} />
    </>
  );
}
