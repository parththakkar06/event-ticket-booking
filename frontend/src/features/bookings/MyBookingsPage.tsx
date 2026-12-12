import { Link } from 'react-router';
import { useMyBookings } from '../../api/bookings';
import { errorMessage } from '../../api/errorMessage';
import { buttonStyles } from '../../components/buttonStyles';
import { MessagePage } from '../../components/MessagePage';
import { TICKET_GRID, TicketSkeletons } from '../../components/Ticket';
import { BookingCard } from './BookingCard';

export function MyBookingsPage() {
  const result = useMyBookings(1);
  const total = result.data?.total;
  return (
    <>
      <h1 className="text-heading font-semibold condensed">My bookings</h1>
      {/* Always present, so screen readers announce each change of its text. */}
      <p role="status" className="mt-6 text-secondary">
        {result.isPending && 'Loading your bookings…'}
        {total !== undefined && (total === 1 ? '1 booking' : `${total} bookings`)}
      </p>
      <BookingList result={result} />
    </>
  );
}

/** The bookings, or why there are none and what to do about it. */
function BookingList({ result }: { result: ReturnType<typeof useMyBookings> }) {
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
  return (
    <ul className={TICKET_GRID}>
      {page.items.map((booking) => (
        <BookingCard key={booking.id} booking={booking} />
      ))}
    </ul>
  );
}
