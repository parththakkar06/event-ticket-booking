import { useQuery } from '@tanstack/react-query';
import { apiRequest } from './client';
import type { EventPage } from './types';

/** Upcoming events matching `filters`, the API's own search parameters; all if empty. */
export function useEvents(filters: URLSearchParams) {
  const path = filters.size > 0 ? `/api/events/search?${filters}` : '/api/events';
  return useQuery({
    queryKey: ['events', path],
    queryFn: () => apiRequest<EventPage>(path),
  });
}
