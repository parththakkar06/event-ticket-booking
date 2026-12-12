import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from './client';
import { refreshEventsAndBookings } from './refresh';
import type { Event, EventCreate, EventPage } from './types';

/** Twelve fills whole rows in a grid of one, two or three columns. */
export const EVENTS_PER_PAGE = 12;

/**
 * One page of upcoming events matching `filters`, the API's own search parameters; of all
 * upcoming events if there are none. Pages count from 1.
 */
export function useEvents(filters: URLSearchParams, page: number) {
  const query = new URLSearchParams(filters);
  query.set('limit', String(EVENTS_PER_PAGE));
  query.set('offset', String((page - 1) * EVENTS_PER_PAGE));
  const path = `/api/events${filters.size > 0 ? '/search' : ''}?${query}`;
  return useQuery({
    queryKey: ['events', path],
    queryFn: () => apiRequest<EventPage>(path),
  });
}

export function useCreateEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (event: EventCreate) =>
      apiRequest<Event>('/api/events', { method: 'POST', body: event }),
    onSettled: () => refreshEventsAndBookings(queryClient),
  });
}
