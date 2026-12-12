import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { EVENTS_PER_PAGE, useEvents } from '../../api/events';
import type { Event } from '../../api/types';
import { buttonStyles } from '../../components/buttonStyles';
import { MessagePage } from '../../components/MessagePage';
import { PagedList } from '../../components/PagedList';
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
        skeleton={<TableSkeleton />}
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

const HEADING = 'px-4 py-3 font-medium';
const CELL = 'block lg:table-cell lg:border-t lg:border-hairline lg:px-4 lg:py-4 lg:align-middle';
const ACTION = `${buttonStyles.secondary} whitespace-nowrap`;

interface EventTableProps {
  events: Event[];
  onAddSeats: (event: Event) => void;
  onDelete: (event: Event) => void;
}

function EventTable({ events, onAddSeats, onDelete }: EventTableProps) {
  return (
    <div className="mt-3 lg:overflow-hidden lg:rounded-ticket lg:border lg:border-hairline lg:bg-card">
      {/* On narrow screens each row is a card of its own. */}
      <table className="block w-full lg:table">
        <thead className="sr-only lg:not-sr-only lg:table-header-group">
          <tr className="text-left text-meta text-secondary">
            <th scope="col" className={HEADING}>
              Event
            </th>
            <th scope="col" className={HEADING}>
              Starts
            </th>
            <th scope="col" className={`${HEADING} text-right`}>
              Price
            </th>
            <th scope="col" className={`${HEADING} text-right`}>
              Seats left
            </th>
            <th scope="col" className={HEADING}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="flex flex-col gap-3 lg:table-row-group">
          {events.map((event) => (
            <tr
              key={event.id}
              className="block rounded-ticket border border-hairline bg-card p-4 lg:table-row lg:border-0 lg:p-0"
            >
              <td className={CELL}>
                <p className="text-title font-semibold break-words condensed">{event.name}</p>
                <p className="text-secondary">{event.venue}</p>
                <p className="text-meta text-muted">{event.code}</p>
              </td>
              <td className={`${CELL} mt-2`}>{formatStartLine(event.starts_at)}</td>
              <td className={`${CELL} mt-2 font-medium lg:text-right`}>
                {formatPrice(event.price_paise)}
              </td>
              <td className={`${CELL} lg:text-right`}>
                {event.seats_available}
                <span className="lg:hidden">
                  {event.seats_available === 1 ? ' seat left' : ' seats left'}
                </span>
              </td>
              <td className={`${CELL} mt-4`}>
                <div className="flex flex-wrap gap-2 lg:flex-nowrap lg:justify-end">
                  <Link to={`/admin/events/${event.id}/edit`} className={ACTION}>
                    Edit <span className="sr-only">{event.name}</span>
                  </Link>
                  <button type="button" className={ACTION} onClick={() => onAddSeats(event)}>
                    Add seats <span className="sr-only">to {event.name}</span>
                  </button>
                  <button type="button" className={ACTION} onClick={() => onDelete(event)}>
                    Delete <span className="sr-only">{event.name}</span>
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Blank rows that hold the space while the events load. */
function TableSkeleton() {
  return (
    <div aria-hidden="true" className="mt-3 flex flex-col gap-3">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="h-24 rounded-ticket border border-hairline bg-card p-4">
          <div className="h-5 w-1/3 rounded-control bg-raised" />
          <div className="mt-3 h-4 w-1/4 rounded-control bg-raised" />
        </div>
      ))}
    </div>
  );
}
