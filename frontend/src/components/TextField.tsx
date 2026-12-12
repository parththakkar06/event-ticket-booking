import { useId, type ComponentProps } from 'react';

interface TextFieldProps extends ComponentProps<'input'> {
  label: string;
  /** What is wrong with the value. Read out together with the input. */
  error?: string;
}

/** A labelled input. Accepts everything react-hook-form's `register` returns. */
export function TextField({ label, error, ...input }: TextFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        aria-invalid={error !== undefined}
        aria-describedby={error && errorId}
        {...input}
      />
      {error && <p id={errorId}>{error}</p>}
    </div>
  );
}
