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
    onSuccess: () => {
      // Not awaited: the booking is done, whatever happens to the refresh.
      void queryClient.invalidateQueries({ queryKey: ['events'] });
      void queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
  });
}
