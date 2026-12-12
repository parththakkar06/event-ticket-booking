import { render } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { App } from '../App';

/** Renders the whole app at `path`; `location()` is the URL it is showing now. */
export function renderApp(path: string) {
  let current = path;
  function LocationProbe() {
    const { pathname, search } = useLocation();
    current = pathname + search;
    return null;
  }
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <App />
      <LocationProbe />
    </MemoryRouter>,
  );
  return { ...view, location: () => current };
}
