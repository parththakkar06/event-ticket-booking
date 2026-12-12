import { useId, type ComponentProps } from 'react';
import { fieldStyle } from './fieldStyle';

interface SelectFieldProps extends ComponentProps<'select'> {
  label: string;
  /** For the field's place in its form's layout. */
  className?: string;
}

/** A labelled drop-down; the options are its children. */
export function SelectField({ label, className, ...select }: SelectFieldProps) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block font-medium">
        {label}
      </label>
      <select id={id} className={fieldStyle} {...select} />
    </div>
  );
}
