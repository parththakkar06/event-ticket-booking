import { useState, type SubmitEvent } from 'react';
import { useBook } from '../../api/bookings';
import { errorMessage } from '../../api/errorMessage';
import type { Event } from '../../api/types';
import { buttonStyles } from '../../components/buttonStyles';
import { Dialog } from '../../components/Dialog';
import { TextField } from '../../components/TextField';
import { useToast } from '../../components/Toast';
import { formatStart } from '../../lib/dates';
import { formatPrice } from '../../lib/money';

interface BookDialogProps {
  event: Event;
  onClose: () => void;
}

function rangeMessage(seats: number) {
  if (seats === 0) return 'No seats are left.';
  return seats === 1 ? 'Only 1 seat is left.' : `Enter a number from 1 to ${seats}.`;
}

/** Sending disables the focused button, which drops the focus. The message picks it up. */
const focusOnArrival = (message: HTMLElement | null) => message?.focus();

export function BookDialog({ event, onClose }: BookDialogProps) {
  const [quantity, setQuantity] = useState('1');
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const book = useBook();
  const showToast = useToast();
  const seats = event.seats_available;
  // Digits only: Number() would also take "1e1", " 2" and "".
  const tickets = /^\d+$/.test(quantity.trim()) ? Number(quantity) : 0;
  const isValid = tickets >= 1 && tickets <= seats;

  function choose(next: string) {
    setQuantity(next);
    book.reset(); // an earlier error was about the earlier number
  }

  function submit(submitted: SubmitEvent) {
    submitted.preventDefault();
    book.mutate(
      { eventId: event.id, tickets, idempotencyKey },
      {
        onSuccess: (booking) => {
          const count = booking.tickets === 1 ? '1 ticket' : `${booking.tickets} tickets`;
          const total = formatPrice(booking.total_price_paise);
          showToast(`Booked ${count} for ${booking.event.name}: ${total}.`);
          onClose();
        },
      },
    );
  }

  const start = formatStart(event.starts_at);
  return (
    <Dialog title={`Book ${event.name}`} onClose={onClose} isBusy={book.isPending}>
      <p className="mt-1 text-secondary">{event.venue}</p>
      <p className="mt-1 font-medium">
        {start.weekday}, {start.day} {start.monthAndYear}, {start.time}
      </p>
      <form className="mt-5 flex flex-col gap-5" onSubmit={submit}>
        {/* The buttons start below the label, level with the input. */}
        <fieldset
          disabled={book.isPending}
          className="grid grid-cols-[auto_1fr_auto] items-start gap-3"
        >
          <button
            type="button"
            aria-label="One ticket fewer"
            className={`${buttonStyles.secondary} mt-6 text-title`}
            disabled={tickets <= 1}
            onClick={() => choose(String(tickets - 1))}
          >
            −
          </button>
          <TextField
            label="Tickets"
            inputMode="numeric"
            error={isValid ? undefined : rangeMessage(seats)}
            value={quantity}
            onChange={(change) => choose(change.target.value)}
          />
          <button
            type="button"
            aria-label="One ticket more"
            className={`${buttonStyles.secondary} mt-6 text-title`}
            disabled={tickets >= seats}
            onClick={() => choose(String(tickets + 1))}
          >
            +
          </button>
        </fieldset>
        {isValid && (
          <p className="text-figure font-semibold">
            Total: {formatPrice(tickets * event.price_paise)}
          </p>
        )}
        {book.error && (
          <p ref={focusOnArrival} tabIndex={-1} role="alert" className="text-error">
            {errorMessage(book.error)}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-3">
          <button
            type="button"
            className={buttonStyles.secondary}
            disabled={book.isPending}
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="submit"
            className={buttonStyles.primary}
            disabled={!isValid || book.isPending}
          >
            {book.isPending ? 'Booking…' : 'Confirm booking'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
