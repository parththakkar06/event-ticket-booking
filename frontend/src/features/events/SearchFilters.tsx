import { zodResolver } from '@hookform/resolvers/zod';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { buttonStyles } from '../../components/buttonStyles';
import { SelectField } from '../../components/SelectField';
import { TextField } from '../../components/TextField';
import { CATEGORIES, filterSchema, toUrlQuery, type Filters } from './filters';

interface SearchFiltersProps {
  filters: Filters;
  onSearch: (filters: Filters) => void;
}

/** The search form. It starts from the filters in the URL and hands back new ones. */
export function SearchFilters({ filters, onSearch }: SearchFiltersProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Filters>({
    resolver: zodResolver(filterSchema),
    // `values`, not `defaultValues`: the form follows the URL, also on Back and Clear.
    values: filters,
  });

  // On phones everything but the name folds away. An invalid field must never stay hidden.
  const [isOpen, setIsOpen] = useState(() => toUrlQuery({ ...filters, name: '' }).size > 0);
  const submit = handleSubmit(onSearch, () => setIsOpen(true));
  const moreId = useId();

  return (
    <form role="search" noValidate onSubmit={(event) => void submit(event)}>
      <TextField label="Event name" error={errors.name?.message} {...register('name')} />
      <div id={moreId} className={`${isOpen ? 'contents' : 'hidden'} sm:contents`}>
        <TextField label="Venue" error={errors.venue?.message} {...register('venue')} />
        <SelectField label="Category" {...register('category')}>
          <option value="">Any category</option>
          {CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {category.charAt(0).toUpperCase() + category.slice(1)}
            </option>
          ))}
        </SelectField>
        <TextField label="From" type="date" error={errors.from?.message} {...register('from')} />
        <TextField label="To" type="date" error={errors.to?.message} {...register('to')} />
        <TextField
          label="Lowest price (₹)"
          inputMode="decimal"
          error={errors.min?.message}
          {...register('min')}
        />
        <TextField
          label="Highest price (₹)"
          inputMode="decimal"
          error={errors.max?.message}
          {...register('max')}
        />
      </div>
      <button
        type="button"
        className={`${buttonStyles.secondary} sm:hidden`}
        aria-expanded={isOpen}
        aria-controls={moreId}
        onClick={() => setIsOpen(!isOpen)}
      >
        {isOpen ? 'Fewer filters' : 'More filters'}
      </button>
      <button type="submit" className={buttonStyles.primary}>
        Search
      </button>
      {toUrlQuery(filters).size > 0 && <Link to="/">Clear filters</Link>}
    </form>
  );
}
