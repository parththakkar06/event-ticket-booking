import { errorMessage } from '../api/errorMessage';

/** Sending disables the focused button, which drops the focus. The message picks it up. */
const focusOnArrival = (message: HTMLElement | null) => message?.focus();

/** Why what the dialog sent didn't work. */
export function DialogError({ error }: { error: Error }) {
  return (
    <p ref={focusOnArrival} tabIndex={-1} role="alert" className="text-error">
      {errorMessage(error)}
    </p>
  );
}
