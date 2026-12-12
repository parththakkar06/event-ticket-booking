import { useQuery } from '@tanstack/react-query';
import { apiRequest } from './client';
import type { EventPage } from './types';

export function useEvents() {
  return useQuery({
    queryKey: ['events'],
    queryFn: () => apiRequest<EventPage>('/api/events'),
  });
}
