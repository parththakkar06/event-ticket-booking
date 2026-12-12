import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from './client';
import { refreshEventsAndBookings } from './refresh';
import type { Event, EventCreate, EventPage, EventUpdate } from './types';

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

/**
 * One event, for editing. Never from the cache: the form starts from this, and saving old
 * values would undo someone else's changes.
 */
export function useEvent(id: string) {
  return useQuery({
    queryKey: ['events', id],
    queryFn: () => apiRequest<Event>(`/api/events/${encodeURIComponent(id)}`),
    gcTime: 0,
  });
}

interface SaveRequest {
  /** The event to change, or undefined for a new one. */
  id?: string;
  body: EventCreate | EventUpdate;
}

export function useSaveEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: SaveRequest) =>
      id === undefined
        ? apiRequest<Event>('/api/events', { method: 'POST', body })
        : apiRequest<Event>(`/api/events/${id}`, { method: 'PUT', body }),
    onSettled: () => refreshEventsAndBookings(queryClient),
  });
}

export function useDeleteEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiRequest<undefined>(`/api/events/${id}`, { method: 'DELETE' }),
    onSettled: () => refreshEventsAndBookings(queryClient),
  });
}

export function useAddSeats() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, seats }: { id: string; seats: number }) =>
      apiRequest<Event>(`/api/events/${id}/add-seats`, { method: 'POST', body: { seats } }),
    onSettled: () => refreshEventsAndBookings(queryClient),
  });
}
