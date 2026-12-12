import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { buttonStyles } from '../../components/buttonStyles';
import { SelectField } from '../../components/SelectField';
import { TextField } from '../../components/TextField';
import { CATEGORIES, filterSchema, type Filters } from './filters';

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
  } = useForm<Filters>({ resolver: zodResolver(filterSchema), defaultValues: filters });

  return (
    <form role="search" noValidate onSubmit={(event) => void handleSubmit(onSearch)(event)}>
      <TextField label="Event name" error={errors.name?.message} {...register('name')} />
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
      <button type="submit" className={buttonStyles.primary}>
        Search
      </button>
    </form>
  );
}
