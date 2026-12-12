import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { errorMessage } from '../../api/errorMessage';
import { EVENTS_PER_PAGE, useEvents } from '../../api/events';
import type { Event, EventPage } from '../../api/types';
import { buttonStyles } from '../../components/buttonStyles';
import { MessagePage } from '../../components/MessagePage';
import { Pagination } from '../../components/Pagination';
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

  // The page links are at the bottom, so a new page starts again from the top. Focusing
  // the heading also scrolls to it.
  const heading = useRef<HTMLHeadingElement>(null);
  const shownPage = useRef(pageNumber);
  useEffect(() => {
    if (shownPage.current !== pageNumber) heading.current?.focus();
    shownPage.current = pageNumber;
  }, [pageNumber]);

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
  const query = toApiQuery(filters);
  const result = useEvents(query, pageNumber);
  const total = result.data?.total;
  const [booking, setBooking] = useState<Event | null>(null);

  return (
    <>
      {/* Always present, so screen readers announce each change of its text. */}
      <p role="status" className="mt-6 text-secondary">
        {result.isPending && 'Loading events…'}
        {total !== undefined && (total === 1 ? '1 event' : `${total} events`)}
      </p>
      <EventList result={result} filters={filters} pageNumber={pageNumber} onBook={setBooking} />
      {booking && (
        <BookDialog event={latest(booking, result.data)} onClose={() => setBooking(null)} />
      )}
    </>
  );
}

const GRID = 'mt-3 grid gap-5 sm:grid-cols-2 lg:grid-cols-3';

/** Blank tickets that hold the space while the events load. */
function EventSkeletons() {
  return (
    <div aria-hidden="true" className={GRID}>
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="ticket-edge flex h-44">
          <div className="w-28 shrink-0 rounded-l-ticket bg-raised perforated-r" />
          <div className="grow rounded-r-ticket bg-card p-5 perforated-l">
            <div className="h-5 w-3/4 rounded-control bg-raised" />
            <div className="mt-3 h-4 w-1/2 rounded-control bg-raised" />
          </div>
        </div>
      ))}
    </div>
  );
}

interface EventListProps extends EventResultsProps {
  result: ReturnType<typeof useEvents>;
  onBook: (event: Event) => void;
}

/** The events, or why there are none and what to do about it. */
function EventList({ result, filters, pageNumber, onBook }: EventListProps) {
  const { data: page, isPending, error, refetch } = result;
  const now = useNow();

  if (isPending) return <EventSkeletons />;
  // A failed refresh keeps the events it already has.
  if (!page) {
    return (
      <MessagePage heading="h2" title="We couldn’t load the events" message={errorMessage(error)}>
        <button type="button" className={buttonStyles.primary} onClick={() => void refetch()}>
          Try again
        </button>
      </MessagePage>
    );
  }
  if (page.total === 0 && toUrlQuery(filters).size > 0) {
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
  if (page.items.length === 0) {
    return (
      <MessagePage
        heading="h2"
        title="This page is empty"
        message="There are fewer events than there used to be."
      >
        <Link to={{ search: toUrlQuery(filters).toString() }} className={buttonStyles.secondary}>
          Go to the first page
        </Link>
      </MessagePage>
    );
  }
  return (
    <>
      <ul className={GRID}>
        {page.items.map((event) => (
          <EventCard key={event.id} event={event} now={now} onBook={onBook} />
        ))}
      </ul>
      <Pagination page={pageNumber} pageCount={Math.ceil(page.total / EVENTS_PER_PAGE)} />
    </>
  );
}
