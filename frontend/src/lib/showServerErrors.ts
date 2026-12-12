import type { FieldPath, FieldValues, UseFormSetError } from 'react-hook-form';
import { ApiError } from '../api/errors';

/** Puts each field error from a VALIDATION_ERROR under the form field it is about. */
export function showServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: FieldPath<T>[],
) {
  const details = error instanceof ApiError ? error.details : [];
  for (const field of fields) {
    const detail = details.find((candidate) => candidate.field === field);
    if (detail) setError(field, { message: detail.message });
  }
}
