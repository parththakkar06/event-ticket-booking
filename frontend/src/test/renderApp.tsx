import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { createQueryClient } from '../api/queryClient';
import { App } from '../App';

/** Renders the whole app at `path`; `location()` is the URL it is showing now. */
export function renderApp(path: string) {
  let current = path;
  function LocationProbe() {
    const { pathname, search } = useLocation();
    current = pathname + search;
    return null;
  }
  const queryClient = createQueryClient();
  // The real retry rules, without the waiting between attempts.
  queryClient.setDefaultOptions({
    queries: { ...queryClient.getDefaultOptions().queries, retryDelay: 0 },
  });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <App />
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...view, location: () => current };
}
