import { QueryClient } from '@tanstack/react-query';
import { ApiError, type ErrorCode } from './errors';

const TEMPORARY: ReadonlySet<ErrorCode> = new Set<ErrorCode>([
  'NETWORK_ERROR',
  'UNEXPECTED_RESPONSE',
  'INTERNAL_ERROR',
  'SERVICE_UNAVAILABLE',
]);

const MAX_RETRIES = 2;

function mayPass(error: Error) {
  return error instanceof ApiError && TEMPORARY.has(error.code);
}

/** Queries retry temporary failures. Mutations never do: resending could book twice. */
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: (failures, error) => failures < MAX_RETRIES && mayPass(error) },
    },
  });
}
