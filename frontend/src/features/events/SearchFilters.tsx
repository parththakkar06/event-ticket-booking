import { useId, useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { Link } from 'react-router';
import { buttonStyles } from '../../components/buttonStyles';
import { SelectField } from '../../components/SelectField';
import { TextField } from '../../components/TextField';
import { CategoryOptions } from './CategoryOptions';
import { toUrlQuery, type Filters } from './filters';

interface SearchFiltersProps {
  form: UseFormReturn<Filters>;
  /** The filters in use, which are those in the URL. */
  filters: Filters;
  onSearch: (filters: Filters) => void;
  onClear: () => void;
}

/** The search form. It hands back new filters once they are valid. */
export function SearchFilters({ form, filters, onSearch, onClear }: SearchFiltersProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = form;

  // On phones everything but the name folds away. An invalid field must never stay hidden.
  const [isOpen, setIsOpen] = useState(() => toUrlQuery({ ...filters, name: '' }).size > 0);
  const submit = handleSubmit(onSearch, () => setIsOpen(true));
  const moreId = useId();

  return (
    <form
      role="search"
      className="mt-6 grid items-start gap-4 rounded-ticket border border-hairline bg-card p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-6"
      noValidate
      onSubmit={(event) => void submit(event)}
    >
      <TextField
        label="Event name"
        className="lg:col-span-2"
        error={errors.name?.message}
        {...register('name')}
      />
      <div id={moreId} className={`${isOpen ? 'contents' : 'hidden'} sm:contents`}>
        <TextField
          label="Venue"
          className="lg:col-span-2"
          error={errors.venue?.message}
          {...register('venue')}
        />
        <SelectField label="Category" className="lg:col-span-2" {...register('category')}>
          <option value="">Any category</option>
          <CategoryOptions />
        </SelectField>
        {/* A range's error is on its upper end, so a new lower end checks that again. */}
        <TextField
          label="From"
          type="date"
          error={errors.from?.message}
          {...register('from', { deps: 'to' })}
        />
        <TextField label="To" type="date" error={errors.to?.message} {...register('to')} />
        <TextField
          label="Lowest price (₹)"
          inputMode="decimal"
          error={errors.min?.message}
          {...register('min', { deps: 'max' })}
        />
        <TextField
          label="Highest price (₹)"
          inputMode="decimal"
          error={errors.max?.message}
          {...register('max')}
        />
      </div>
      {/* Lines up with the inputs, below the height of a label. */}
      <div className="flex flex-wrap gap-x-4 gap-y-2 sm:pt-6 lg:col-span-2">
        <button
          type="button"
          className={`${buttonStyles.secondary} grow whitespace-nowrap sm:hidden`}
          aria-expanded={isOpen}
          aria-controls={moreId}
          onClick={() => setIsOpen(!isOpen)}
        >
          {isOpen ? 'Fewer filters' : 'More filters'}
        </button>
        <button type="submit" className={`${buttonStyles.primary} grow`}>
          Search
        </button>
        {toUrlQuery(filters).size > 0 && (
          <Link
            to="/"
            onClick={onClear}
            className="inline-flex min-h-11 items-center font-medium whitespace-nowrap underline underline-offset-4"
          >
            Clear filters
          </Link>
        )}
      </div>
    </form>
  );
}
