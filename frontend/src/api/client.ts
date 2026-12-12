import { tokenStorage } from '../auth/tokenStorage';
import { ApiError, type ErrorEnvelope } from './errors';

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: object;
  headers?: Record<string, string>;
}

/**
 * Calls the API and returns the JSON body of a successful response, or undefined for a
 * 204. Anything else rejects with an ApiError.
 */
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
    const error = await toApiError(response);
    // Only the token that was refused: the user may have logged in again meanwhile.
    const tokenIsCurrent = token === tokenStorage.get();
    if (error.code === 'UNAUTHENTICATED' && tokenIsCurrent) tokenStorage.clear();
    throw error;
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

async function toApiError(response: Response): Promise<ApiError> {
  const body = (await response.json().catch(() => null)) as Partial<ErrorEnvelope> | null;
  if (!body?.error) return new ApiError('UNEXPECTED_RESPONSE', `HTTP ${response.status}`);
  return new ApiError(body.error.code, body.error.message, body.error.details);
}
