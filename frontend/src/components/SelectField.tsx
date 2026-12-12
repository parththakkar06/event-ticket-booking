import { useId, type ComponentProps } from 'react';
import { fieldStyle } from './fieldStyle';

interface SelectFieldProps extends ComponentProps<'select'> {
  label: string;
  /** For the field's place in its form's layout. */
  className?: string;
  /** What is wrong with the choice. Read out together with the drop-down. */
  error?: string;
}

/** A labelled drop-down; the options are its children. */
export function SelectField({ label, className, error, ...select }: SelectFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block font-medium">
        {label}
      </label>
      <select
        id={id}
        className={fieldStyle}
        aria-invalid={error !== undefined}
        aria-describedby={error && errorId}
        {...select}
      />
      {error && (
        <p id={errorId} className="mt-1 text-meta text-error">
          {error}
        </p>
      )}
    </div>
  );
}
