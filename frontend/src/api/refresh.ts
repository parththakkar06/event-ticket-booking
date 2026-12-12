import type { QueryClient } from '@tanstack/react-query';

/**
 * For after every change, failed ones too: a failure means the screen is
 * out of date, or that it worked and the answer got lost. 'all' also loads the list that
 * isn't on the screen, so the other page never opens on old data. Not awaited,
 * so no dialog waits for it.
 */
export function refreshEventsAndBookings(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: ['events'], refetchType: 'all' });
  void queryClient.invalidateQueries({ queryKey: ['bookings'], refetchType: 'all' });
}
