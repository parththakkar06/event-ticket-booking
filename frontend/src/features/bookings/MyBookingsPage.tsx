import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { BOOKINGS_PER_PAGE, useMyBookings } from '../../api/bookings';
import type { Booking, BookingPage } from '../../api/types';
import { buttonStyles } from '../../components/buttonStyles';
import { MessagePage } from '../../components/MessagePage';
import { PagedList } from '../../components/PagedList';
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

  return (
    <>
      <h1 ref={heading} tabIndex={-1} className="text-heading font-semibold condensed">
        My bookings
      </h1>
      <PagedList
        result={result}
        noun="booking"
        pageNumber={pageNumber}
        perPage={BOOKINGS_PER_PAGE}
        skeleton={<TicketSkeletons />}
        empty={
          <MessagePage
            heading="h2"
            title="No bookings yet"
            message="Tickets you book appear here, and this is where you can cancel them."
          >
            <Link to="/" className={buttonStyles.primary}>
              Browse events
            </Link>
          </MessagePage>
        }
      >
        {(bookings) => (
          <ul className={TICKET_GRID}>
            {bookings.map((booking) => (
              <BookingCard
                key={booking.id}
                booking={booking}
                onCancel={setCancelling}
                lostItsButton={booking.id === withoutButton}
              />
            ))}
          </ul>
        )}
      </PagedList>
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
