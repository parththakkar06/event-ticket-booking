import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { EVENTS_PER_PAGE, useEvents } from '../../api/events';
import type { Event, EventPage } from '../../api/types';
import { buttonStyles } from '../../components/buttonStyles';
import { MessagePage } from '../../components/MessagePage';
import { PagedList } from '../../components/PagedList';
import { TICKET_GRID, TicketSkeletons } from '../../components/Ticket';
import { readPage } from '../../lib/paging';
import { useFocusOnPageChange } from '../../lib/useFocusOnPageChange';
import { useNow } from '../../lib/useNow';
import { BookDialog } from './BookDialog';
import { EventCard } from './EventCard';
import { readFilters, toApiQuery, toUrlQuery, type Filters } from './filters';
import { SearchFilters } from './SearchFilters';

export function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = readFilters(searchParams);
  const pageNumber = readPage(searchParams);

  const heading = useFocusOnPageChange(pageNumber);

  return (
    <>
      <h1 ref={heading} tabIndex={-1} className="text-heading font-semibold condensed">
        Upcoming events
      </h1>
      <SearchFilters filters={filters} onSearch={(next) => setSearchParams(toUrlQuery(next))} />
      <EventResults filters={filters} pageNumber={pageNumber} />
    </>
  );
}

/** The event as the last refresh found it, or as it was if it's no longer listed. */
function latest(event: Event, page?: EventPage): Event {
  return page?.items.find(({ id }) => id === event.id) ?? event;
}

interface EventResultsProps {
  filters: Filters;
  pageNumber: number;
}

function EventResults({ filters, pageNumber }: EventResultsProps) {
  const result = useEvents(toApiQuery(filters), pageNumber);
  const now = useNow();
  const [booking, setBooking] = useState<Event | null>(null);

  return (
    <>
      <PagedList
        result={result}
        noun="event"
        pageNumber={pageNumber}
        perPage={EVENTS_PER_PAGE}
        skeleton={<TicketSkeletons />}
        empty={
          <NoEvents
            isFiltered={toUrlQuery(filters).size > 0}
            onCheckAgain={() => void result.refetch()}
          />
        }
      >
        {(events) => (
          <ul className={TICKET_GRID}>
            {events.map((event) => (
              <EventCard key={event.id} event={event} now={now} onBook={setBooking} />
            ))}
          </ul>
        )}
      </PagedList>
      {booking && (
        <BookDialog event={latest(booking, result.data)} onClose={() => setBooking(null)} />
      )}
    </>
  );
}

interface NoEventsProps {
  isFiltered: boolean;
  onCheckAgain: () => void;
}

function NoEvents({ isFiltered, onCheckAgain }: NoEventsProps) {
  if (isFiltered) {
    return (
      <MessagePage
        heading="h2"
        title="No events match these filters"
        message="Try fewer filters, or a wider range of dates or prices."
      >
        <Link to="/" className={buttonStyles.secondary}>
          Clear filters
        </Link>
      </MessagePage>
    );
  }
  return (
    <MessagePage
      heading="h2"
      title="No upcoming events"
      message="New events appear here as soon as they’re added."
    >
      <button type="button" className={buttonStyles.secondary} onClick={onCheckAgain}>
        Check again
      </button>
    </MessagePage>
  );
}
