import { useId, type ComponentProps } from 'react';
import { fieldStyle } from './fieldStyle';

interface TextFieldProps extends ComponentProps<'input'> {
  label: string;
  /** For the field's place in its form's layout. */
  className?: string;
  /** What is wrong with the value. Read out together with the input. */
  error?: string;
}

/** A labelled input. Accepts everything react-hook-form's `register` returns. */
export function TextField({ label, className, error, ...input }: TextFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block font-medium">
        {label}
      </label>
      <input
        className={fieldStyle}
        id={id}
        aria-invalid={error !== undefined}
        aria-describedby={error && errorId}
        {...input}
      />
      {error && (
        <p id={errorId} className="mt-1 text-meta text-error">
          {error}
        </p>
      )}
    </div>
  );
}
