import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { apiRequest } from './client';
import type { Booking, BookingPage } from './types';

/** Twelve, like the events: whole rows of one, two or three. */
export const BOOKINGS_PER_PAGE = 12;

/** One page of the user's bookings, newest first. Pages count from 1. */
export function useMyBookings(page: number) {
  const offset = (page - 1) * BOOKINGS_PER_PAGE;
  return useQuery({
    queryKey: ['bookings', page],
    queryFn: () =>
      apiRequest<BookingPage>(`/api/bookings/me?limit=${BOOKINGS_PER_PAGE}&offset=${offset}`),
  });
}

/**
 * For after every booking and cancellation, failed ones too: a failure means the screen is
 * out of date, or that it worked and the answer got lost. 'all' also loads the list that
 * isn't on the screen, so the other page never opens on old seats or bookings. Not awaited,
 * so no dialog waits for it.
 */
function refreshSeatsAndBookings(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: ['events'], refetchType: 'all' });
  void queryClient.invalidateQueries({ queryKey: ['bookings'], refetchType: 'all' });
}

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
    onSettled: () => refreshSeatsAndBookings(queryClient),
  });
}

export function useCancelBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (bookingId: string) =>
      apiRequest<Booking>(`/api/bookings/${bookingId}/cancel`, { method: 'POST' }),
    // Show the answer right away, rather than the old status until the refresh arrives.
    onSuccess: (cancelled) => {
      queryClient.setQueriesData<BookingPage>(
        { queryKey: ['bookings'] },
        (page) =>
          page && {
            ...page,
            items: page.items.map((item) => (item.id === cancelled.id ? cancelled : item)),
          },
      );
    },
    onSettled: () => refreshSeatsAndBookings(queryClient),
  });
}
