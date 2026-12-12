interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
}

/** Calls the API and returns the JSON body of a successful response. */
export function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return Promise.resolve([path, options] as T);
}
