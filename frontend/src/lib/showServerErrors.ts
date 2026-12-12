import type { FieldPath, FieldValues, UseFormSetError } from 'react-hook-form';
import { errorMessage } from '../api/errorMessage';
import { ApiError, type ErrorCode } from '../api/errors';

interface FieldsOf<T extends FieldValues> {
  /** The form's fields, which may be named in a VALIDATION_ERROR's details. */
  fields: FieldPath<T>[];
  /** Codes that are always about one field, such as a taken email. */
  codes?: Partial<Record<ErrorCode, FieldPath<T>>>;
}

/** Puts an API error under the form field it is about. */
export function showServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  { fields, codes = {} }: FieldsOf<T>,
) {
  if (!(error instanceof ApiError)) return;
  const fieldForCode = codes[error.code];
  if (fieldForCode) setError(fieldForCode, { message: errorMessage(error) });

  for (const field of fields) {
    const detail = error.details.find((candidate) => candidate.field === field);
    if (detail) setError(field, { message: detail.message });
  }
}
