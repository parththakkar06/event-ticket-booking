import { ApiError, type ErrorCode } from './errors';

const GENERAL_MESSAGE = 'Something went wrong. Try again in a moment.';

// A Record, so adding an ErrorCode without a message is a compile error.
const MESSAGES: Record<ErrorCode, string> = {
  VALIDATION_ERROR: 'Some of the details aren’t valid. Check them and try again.',
  UNAUTHENTICATED: 'Your session has ended. Log in again to continue.',
  INVALID_CREDENTIALS: 'That email and password don’t match. Check both and try again.',
  ADMIN_ONLY: 'Only admins can do this.',
  NOT_BOOKING_OWNER: 'Only the person who made a booking can cancel it.',
  EVENT_NOT_FOUND: 'This event no longer exists.',
  BOOKING_NOT_FOUND: 'This booking no longer exists.',
  NOT_FOUND: GENERAL_MESSAGE,
  METHOD_NOT_ALLOWED: GENERAL_MESSAGE,
  EMAIL_ALREADY_REGISTERED: 'An account with this email already exists. Log in instead.',
  EVENT_CODE_TAKEN: 'Another event already uses this code. Choose a different one.',
  EVENT_ALREADY_STARTED: 'This event has already started, so this isn’t possible any more.',
  INSUFFICIENT_SEATS: 'There aren’t that many seats left. Choose fewer tickets and try again.',
  EVENT_HAS_BOOKINGS: 'This event has confirmed bookings, so it can’t be deleted.',
  BOOKING_ALREADY_CANCELLED: 'This booking is already cancelled.',
  IDEMPOTENCY_KEY_REUSED: 'This booking was already sent with other details. Start again.',
  RATE_LIMITED: 'Too many attempts. Wait a minute, then try again.',
  INTERNAL_ERROR: 'Something went wrong on our side. Try again in a moment.',
  SERVICE_UNAVAILABLE: 'The service is temporarily unavailable. Try again in a moment.',
  NETWORK_ERROR: 'We couldn’t reach the server. Check your connection and try again.',
  UNEXPECTED_RESPONSE: 'The server isn’t answering properly. Try again in a moment.',
};

/** What to tell the user about an error, decided by its code and never its raw text. */
export function errorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return GENERAL_MESSAGE;
  // The cast covers a code added to the API after this version was built.
  return (MESSAGES as Partial<Record<string, string>>)[error.code] ?? GENERAL_MESSAGE;
}
