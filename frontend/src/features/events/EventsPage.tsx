import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { EVENTS_PER_PAGE, useEvents } from '../../api/events';
import type { Event } from '../../api/types';
import { buttonStyles } from '../../components/buttonStyles';
import { MessagePage } from '../../components/MessagePage';
import { PageHeading } from '../../components/PageHeading';
import { PagedList } from '../../components/PagedList';
import { TICKET_GRID, TicketSkeletons } from '../../components/Ticket';
import { latest } from '../../lib/latest';
import { readPage } from '../../lib/paging';
import { useNow } from '../../lib/useNow';
import { BookDialog } from './BookDialog';
import { EventCard } from './EventCard';
import { readFilters, toApiQuery, toUrlQuery, type Filters } from './filters';
import { SearchFilters } from './SearchFilters';

export function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = readFilters(searchParams);
  const pageNumber = readPage(searchParams);
  // A Clear filters link goes away once used, so the heading takes its focus.
  const [timesCleared, setTimesCleared] = useState(0);
  const onClear = () => setTimesCleared((times) => times + 1);

  return (
    <>
      <PageHeading focusKey={`${pageNumber} ${timesCleared}`}>Upcoming events</PageHeading>
      <SearchFilters
        filters={filters}
        onClear={onClear}
        onSearch={(next) => setSearchParams(toUrlQuery(next))}
      />
      <EventResults filters={filters} onClear={onClear} pageNumber={pageNumber} />
    </>
  );
}

interface EventResultsProps {
  filters: Filters;
  pageNumber: number;
  onClear: () => void;
}

function EventResults({ filters, pageNumber, onClear }: EventResultsProps) {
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
            onClear={onClear}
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
  onClear: () => void;
  onCheckAgain: () => void;
}

function NoEvents({ isFiltered, onClear, onCheckAgain }: NoEventsProps) {
  if (isFiltered) {
    return (
      <MessagePage
        heading="h2"
        title="No events match these filters"
        message="Try fewer filters, or a wider range of dates or prices."
      >
        <Link to="/" className={buttonStyles.secondary} onClick={onClear}>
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
