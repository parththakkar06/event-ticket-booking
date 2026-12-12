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
    <div className="mb-5">
      <label htmlFor={id} className="mb-1 block font-medium">
        {label}
      </label>
      <input
        className="block min-h-11 w-full rounded-control border border-field bg-card px-3 text-input aria-invalid:border-error"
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
