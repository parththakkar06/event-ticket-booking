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
  const start = formatStart(event.starts_at);
  return (
    <Dialog title={`Book ${event.name}`} onClose={onClose}>
      <p>{event.venue}</p>
      <p>
        {start.weekday}, {start.day} {start.monthAndYear}, {start.time}
      </p>
      <TextField
        label="Tickets"
        inputMode="numeric"
        value={quantity}
        onChange={(change) => setQuantity(change.target.value)}
      />
      <p>Total: {formatPrice(event.price_paise)}</p>
    </Dialog>
  );
}
