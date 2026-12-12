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
      <div className="relative">
        <select
          id={id}
          className={`${fieldStyle} appearance-none pr-10`}
          aria-invalid={error !== undefined}
          aria-describedby={error && errorId}
          {...select}
        />
        {/* Drawn here, because the browser's own arrow touches the edge. */}
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 fill-none stroke-ink stroke-[1.5]"
        >
          <path d="m4 6 4 4 4-4" />
        </svg>
      </div>
      {error && (
        <p id={errorId} className="mt-1 text-meta text-error">
          {error}
        </p>
      )}
    </div>
  );
}
