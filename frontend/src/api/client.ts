import { tokenStorage } from '../auth/tokenStorage';

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: object;
  headers?: Record<string, string>;
}

/** Calls the API and returns the JSON body of a successful response. */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers();
  const token = tokenStorage.get();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}${path}`, {
    method: options.method ?? 'GET',
    headers,
  });
  return (await response.json()) as T;
}
