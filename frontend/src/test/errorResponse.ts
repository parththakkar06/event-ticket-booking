import { HttpResponse } from 'msw';
import type { ErrorEnvelope } from '../api/errors';

/** An API error in its real envelope, as 04-api-contract.md §1 defines it. */
export function errorResponse(status: number, error: ErrorEnvelope['error']) {
  return HttpResponse.json<ErrorEnvelope>({ error }, { status });
}
