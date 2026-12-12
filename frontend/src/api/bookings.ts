import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from './client';
import type { Booking } from './types';

interface BookRequest {
  eventId: string;
  tickets: number;
  /** The same for every try of one booking, so a repeat can't book twice (ADR-0023). */
  idempotencyKey: string;
}

export function useBook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ eventId, tickets, idempotencyKey }: BookRequest) =>
      apiRequest<Booking>(`/api/events/${eventId}/book`, {
        method: 'POST',
        body: { tickets },
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
    // After a failure too: it means the seats on the screen are out of date, or that a
    // booking may have been made whose answer got lost. Not awaited, so the dialog doesn't
    // wait for the refresh.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['events'] });
      void queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
  });
}
