import { tokenStorage } from '../auth/tokenStorage';
import { ApiError, type ErrorEnvelope } from './errors';

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: object;
  headers?: Record<string, string>;
}

/** Calls the API and returns the JSON body of a successful response. */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body) headers.set('Content-Type', 'application/json');
  const token = tokenStorage.get();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body && JSON.stringify(options.body),
  }).catch((cause: unknown) => {
    // fetch rejects only when no readable response arrived: offline, server down, or CORS.
    throw new ApiError('NETWORK_ERROR', String(cause));
  });
  if (!response.ok) {
    const { error } = (await response.json()) as ErrorEnvelope;
    throw new ApiError(error.code, error.message, error.details);
  }
  return (await response.json()) as T;
}
