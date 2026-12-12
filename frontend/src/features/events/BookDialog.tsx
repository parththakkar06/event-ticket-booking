import { useState } from 'react';
import type { Event } from '../../api/types';
import { Dialog } from '../../components/Dialog';
import { TextField } from '../../components/TextField';
import { formatStart } from '../../lib/dates';
import { formatPrice } from '../../lib/money';

interface BookDialogProps {
  event: Event;
  onClose: () => void;
}

export function BookDialog({ event, onClose }: BookDialogProps) {
  const [quantity, setQuantity] = useState('1');
  const tickets = Number(quantity);
  const start = formatStart(event.starts_at);
  return (
    <Dialog title={`Book ${event.name}`} onClose={onClose}>
      <p>{event.venue}</p>
      <p>
        {start.weekday}, {start.day} {start.monthAndYear}, {start.time}
      </p>
      <button
        type="button"
        aria-label="One ticket fewer"
        disabled={tickets <= 1}
        onClick={() => setQuantity(String(tickets - 1))}
      >
        −
      </button>
      <TextField
        label="Tickets"
        inputMode="numeric"
        value={quantity}
        onChange={(change) => setQuantity(change.target.value)}
      />
      <button
        type="button"
        aria-label="One ticket more"
        disabled={tickets >= event.seats_available}
        onClick={() => setQuantity(String(tickets + 1))}
      >
        +
      </button>
      <p>Total: {formatPrice(tickets * event.price_paise)}</p>
    </Dialog>
  );
}
