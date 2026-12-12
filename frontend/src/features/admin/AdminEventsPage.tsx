import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { EVENTS_PER_PAGE, useEvents } from '../../api/events';
import type { Event } from '../../api/types';
import { buttonStyles } from '../../components/buttonStyles';
import { MessagePage } from '../../components/MessagePage';
import { PagedList } from '../../components/PagedList';
import { TicketSkeletons } from '../../components/Ticket';
import { formatStartLine } from '../../lib/dates';
import { formatPrice } from '../../lib/money';
import { latest } from '../../lib/latest';
import { readPage } from '../../lib/paging';
import { useFocusOnPageChange } from '../../lib/useFocusOnPageChange';
import { AddSeatsDialog } from './AddSeatsDialog';
import { DeleteEventDialog } from './DeleteEventDialog';

const NO_FILTERS = new URLSearchParams();

/** Every event that can still be changed. Started events are read-only (A7), so not listed. */
export function AdminEventsPage() {
  const [searchParams] = useSearchParams();
  const pageNumber = readPage(searchParams);
  const heading = useFocusOnPageChange(pageNumber);
  const result = useEvents(NO_FILTERS, pageNumber);

  const [addingTo, setAddingTo] = useState<Event | null>(null);
  const [deleting, setDeleting] = useState<Event | null>(null);
  // The button that had the focus goes away with the event, so the heading takes it. An
  // effect, because the closing dialog first gives the focus back to the button.
  const [deletedId, setDeletedId] = useState<string | null>(null);
  useEffect(() => {
    if (deletedId) heading.current?.focus();
  }, [deletedId, heading]);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 ref={heading} tabIndex={-1} className="text-heading font-semibold condensed">
          Manage events
        </h1>
        <Link to="/admin/events/new" className={buttonStyles.primary}>
          Add an event
        </Link>
      </div>
      <PagedList
        result={result}
        noun="event"
        pageNumber={pageNumber}
        perPage={EVENTS_PER_PAGE}
        skeleton={<TicketSkeletons />}
        empty={
          <MessagePage
            heading="h2"
            title="No upcoming events"
            message="Events you add appear here and on the events page."
          >
            <Link to="/admin/events/new" className={buttonStyles.secondary}>
              Add an event
            </Link>
          </MessagePage>
        }
      >
        {(events) => <EventTable events={events} onAddSeats={setAddingTo} onDelete={setDeleting} />}
      </PagedList>
      {addingTo && (
        <AddSeatsDialog event={latest(addingTo, result.data)} onClose={() => setAddingTo(null)} />
      )}
      {deleting && (
        <DeleteEventDialog
          event={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={() => setDeletedId(deleting.id)}
        />
      )}
    </>
  );
}

interface EventTableProps {
  events: Event[];
  onAddSeats: (event: Event) => void;
  onDelete: (event: Event) => void;
}

function EventTable({ events, onAddSeats, onDelete }: EventTableProps) {
  return (
    <table>
      <thead>
        <tr>
          <th scope="col">Event</th>
          <th scope="col">Starts</th>
          <th scope="col">Price</th>
          <th scope="col">Seats left</th>
          <th scope="col">Actions</th>
        </tr>
      </thead>
      <tbody>
        {events.map((event) => (
          <tr key={event.id}>
            <td>
              <p>{event.name}</p>
              <p>{event.venue}</p>
              <p>{event.code}</p>
            </td>
            <td>{formatStartLine(event.starts_at)}</td>
            <td>{formatPrice(event.price_paise)}</td>
            <td>{event.seats_available}</td>
            <td>
              <Link to={`/admin/events/${event.id}/edit`} className={buttonStyles.secondary}>
                Edit <span className="sr-only">{event.name}</span>
              </Link>
              <button
                type="button"
                className={buttonStyles.secondary}
                onClick={() => onAddSeats(event)}
              >
                Add seats <span className="sr-only">to {event.name}</span>
              </button>
              <button
                type="button"
                className={buttonStyles.secondary}
                onClick={() => onDelete(event)}
              >
                Delete <span className="sr-only">{event.name}</span>
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
