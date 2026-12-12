/** Every code the API can send (04-api-contract.md §2). */
type ServerErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHENTICATED'
  | 'INVALID_CREDENTIALS'
  | 'ADMIN_ONLY'
  | 'NOT_BOOKING_OWNER'
  | 'EVENT_NOT_FOUND'
  | 'BOOKING_NOT_FOUND'
  | 'NOT_FOUND'
  | 'METHOD_NOT_ALLOWED'
  | 'EMAIL_ALREADY_REGISTERED'
  | 'EVENT_CODE_TAKEN'
  | 'EVENT_ALREADY_STARTED'
  | 'INSUFFICIENT_SEATS'
  | 'EVENT_HAS_BOOKINGS'
  | 'BOOKING_ALREADY_CANCELLED'
  | 'IDEMPOTENCY_KEY_REUSED'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR'
  | 'SERVICE_UNAVAILABLE';

/** Failures that never carry an envelope: no answer at all, or not one of ours. */
type ClientErrorCode = 'NETWORK_ERROR' | 'UNEXPECTED_RESPONSE';

export type ErrorCode = ServerErrorCode | ClientErrorCode;

export interface FieldError {
  field: string;
  message: string;
}

/** The body of every non-2xx response. Typed by hand: see ADR-0014. */
export interface ErrorEnvelope {
  error: { code: ServerErrorCode; message: string; details?: FieldError[] };
}

/** The only error apiRequest throws. Components switch on `code`, never `message`. */
export class ApiError extends Error {
  readonly code: ErrorCode;
  readonly details: FieldError[];

  constructor(code: ErrorCode, message: string, details: FieldError[] = []) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.details = details;
  }
}

const FINAL: ReadonlySet<ErrorCode> = new Set<ErrorCode>([
  'EVENT_NOT_FOUND',
  'EVENT_ALREADY_STARTED',
  'EVENT_HAS_BOOKINGS',
]);

/** Whether the API refused to change an event for a reason that trying again won't change. */
export function isFinalRefusal(error: unknown): boolean {
  return error instanceof ApiError && FINAL.has(error.code);
}
