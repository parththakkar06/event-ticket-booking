# ADR-0013: TanStack Query, React Router, react-hook-form and zod

- **Status:** Accepted, 11 Dec 2026
- **Covers:** D12

## Context

The SPA has server state (lists, bookings), mutations that invalidate lists, and several forms with server-side validation errors.

## Options

1. **TanStack Query + React Router + react-hook-form + zod** (chosen)
2. Plain `fetch` + `useEffect` + Context, controlled forms
3. Redux Toolkit + RTK Query

## Decision

TanStack Query owns server state and mutation status (which also disables buttons while pending); react-hook-form + zod handle forms; one `apiClient` turns the error envelope into `ApiError`. Tests use Vitest, React Testing Library and MSW.

`@hookform/resolvers` connects zod schemas to react-hook-form. Styling is Tailwind 4, whose design tokens live in CSS (`@theme`), not in a JavaScript config file. Dialogs use the browser's `<dialog>` element, so there is no component library.

## Consequences

- Less hand-written loading, error and race handling.
- Three libraries to know and explain.
- No global client-state store needed beyond the auth context.
