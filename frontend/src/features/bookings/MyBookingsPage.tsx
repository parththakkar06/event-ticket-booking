import { useMyBookings } from '../../api/bookings';
import { TICKET_GRID } from '../../components/Ticket';
import { BookingCard } from './BookingCard';

export function MyBookingsPage() {
  const { data: page } = useMyBookings(1);
  return (
    <>
      <h1 className="text-heading font-semibold condensed">My bookings</h1>
      <ul className={TICKET_GRID}>
        {page?.items.map((booking) => (
          <BookingCard key={booking.id} booking={booking} />
        ))}
      </ul>
    </>
  );
}
