import type { FieldPath, FieldValues, UseFormSetError } from 'react-hook-form';
import { errorMessage } from '../api/errorMessage';
import { ApiError, type ErrorCode } from '../api/errors';

interface FieldsOf<T extends FieldValues> {
  /** The form's fields, which may be named in a VALIDATION_ERROR's details. */
  fields: FieldPath<T>[];
  /** Codes that are always about one field, such as a taken email. */
  codes?: Partial<Record<ErrorCode, FieldPath<T>>>;
}

/**
 * Puts an API error under the form field it is about and moves the focus there, or on the
 * form (`root`) if it's about none.
 */
export function showServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  { fields, codes = {} }: FieldsOf<T>,
) {
  const details = error instanceof ApiError ? error.details : [];
  const fieldForCode = error instanceof ApiError ? codes[error.code] : undefined;

  const messages = new Map<FieldPath<T>, string>();
  if (fieldForCode) messages.set(fieldForCode, errorMessage(error));
  for (const field of fields) {
    const detail = details.find((candidate) => candidate.field === field);
    if (detail) messages.set(field, detail.message);
  }

  if (messages.size === 0) setError('root', { message: errorMessage(error) });
  let shouldFocus = true; // the first one only
  messages.forEach((message, field) => {
    setError(field, { message }, { shouldFocus });
    shouldFocus = false;
  });
}
