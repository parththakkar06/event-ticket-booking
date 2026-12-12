/** What to tell the user about an error. */
export function errorMessage(error: unknown): string {
  return String(error);
}
