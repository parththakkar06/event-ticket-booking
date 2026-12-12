import { useQuery } from '@tanstack/react-query';
import { apiRequest } from './client';

const LONGEST_GAP_MS = 10_000;

/** Asks the API whether it is up, once per page load, until it answers. */
export function useServerHealth() {
  return useQuery({
    queryKey: ['health'],
    queryFn: () => apiRequest<{ status: string }>('/api/health'),
    retry: true,
    retryDelay: (failures) => Math.min(1000 * 2 ** failures, LONGEST_GAP_MS),
    staleTime: Infinity,
  });
}
