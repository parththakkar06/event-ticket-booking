import { useQuery } from '@tanstack/react-query';
import { apiRequest } from './client';

/** Asks the API whether it is up, once per page load. */
export function useServerHealth() {
  return useQuery({
    queryKey: ['health'],
    queryFn: () => apiRequest<{ status: string }>('/api/health'),
  });
}
