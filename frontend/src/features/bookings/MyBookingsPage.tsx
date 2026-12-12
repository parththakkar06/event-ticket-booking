import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { BOOKINGS_PER_PAGE, useMyBookings } from '../../api/bookings';
import { errorMessage } from '../../api/errorMessage';
import type { Booking, BookingPage } from '../../api/types';
import { buttonStyles } from '../../components/buttonStyles';
import { MessagePage } from '../../components/MessagePage';
import { Pagination } from '../../components/Pagination';
import { TICKET_GRID, TicketSkeletons } from '../../components/Ticket';
import { readPage } from '../../lib/paging';
import { useFocusOnPageChange } from '../../lib/useFocusOnPageChange';
import { BookingCard } from './BookingCard';
import { CancelDialog } from './CancelDialog';

export function MyBookingsPage() {
  const [searchParams] = useSearchParams();
  const pageNumber = readPage(searchParams);
  const heading = useFocusOnPageChange(pageNumber);
  const result = useMyBookings(pageNumber);
  const [cancelling, setCancelling] = useState<Booking | null>(null);
  // The booking that lost its Cancel button, and with it the focus.
  const [withoutButton, setWithoutButton] = useState<string | null>(null);
  const current = cancelling && latest(cancelling, result.data);

  function close() {
    setCancelling(null);
    if (current && !current.can_cancel) setWithoutButton(current.id);
  }

  const total = result.data?.total;
  return (
    <>
      <h1 ref={heading} tabIndex={-1} className="text-heading font-semibold condensed">
        My bookings
      </h1>
      {/* Always present, so screen readers announce each change of its text. */}
      <p role="status" className="mt-6 text-secondary">
        {result.isPending && 'Loading your bookings…'}
        {total !== undefined && (total === 1 ? '1 booking' : `${total} bookings`)}
      </p>
      <BookingList
        result={result}
        pageNumber={pageNumber}
        onCancel={setCancelling}
        withoutButton={withoutButton}
      />
      {current && (
        <CancelDialog
          booking={current}
          onClose={close}
          onCancelled={() => setWithoutButton(current.id)}
        />
      )}
    </>
  );
}

/** The booking as the last refresh found it, or as it was if it's not on this page now. */
function latest(booking: Booking, page?: BookingPage): Booking {
  return page?.items.find(({ id }) => id === booking.id) ?? booking;
}

interface BookingListProps {
  result: ReturnType<typeof useMyBookings>;
  pageNumber: number;
  onCancel: (booking: Booking) => void;
  withoutButton: string | null;
}

/** The bookings, or why there are none and what to do about it. */
function BookingList({ result, pageNumber, onCancel, withoutButton }: BookingListProps) {
  const { data: page, isPending, error, refetch } = result;

  if (isPending) return <TicketSkeletons />;
  // A failed refresh keeps the bookings it already has.
  if (!page) {
    return (
      <MessagePage
        heading="h2"
        title="We couldn’t load your bookings"
        message={errorMessage(error)}
      >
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
        title="No bookings yet"
        message="Tickets you book appear here, and this is where you can cancel them."
      >
        <Link to="/" className={buttonStyles.primary}>
          Browse events
        </Link>
      </MessagePage>
    );
  }
  if (page.items.length === 0) {
    return (
      <MessagePage
        heading="h2"
        title="This page is empty"
        message="You have fewer bookings than this."
      >
        <Link to="/bookings" className={buttonStyles.secondary}>
          Go to the first page
        </Link>
      </MessagePage>
    );
  }
  return (
    <>
      <ul className={TICKET_GRID}>
        {page.items.map((booking) => (
          <BookingCard
            key={booking.id}
            booking={booking}
            onCancel={onCancel}
            lostItsButton={booking.id === withoutButton}
          />
        ))}
      </ul>
      <Pagination page={pageNumber} pageCount={Math.ceil(page.total / BOOKINGS_PER_PAGE)} />
    </>
  );
}
