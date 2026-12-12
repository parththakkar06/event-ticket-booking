import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { useCreateEvent } from '../../api/events';
import { buttonStyles } from '../../components/buttonStyles';
import { SelectField } from '../../components/SelectField';
import { SubmitError } from '../../components/SubmitError';
import { TextField } from '../../components/TextField';
import { useToast } from '../../components/Toast';
import { showServerErrors } from '../../lib/showServerErrors';
import { CategoryOptions } from '../events/CategoryOptions';
import { eventSchema, toRequest, type EventFormValues } from './eventSchema';

const FIELDS = eventSchema.keyof().options;

export function EventForm() {
  const create = useCreateEvent();
  const navigate = useNavigate();
  const showToast = useToast();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<EventFormValues>({
    resolver: zodResolver(eventSchema),
  });

  const submit = handleSubmit((values) =>
    create.mutate(toRequest(values), {
      onSuccess: (event) => {
        showToast(`Added ${event.name}.`);
        void navigate('/admin/events');
      },
      onError: (error) =>
        showServerErrors(error, setError, {
          fields: FIELDS,
          codes: { EVENT_CODE_TAKEN: 'code' },
        }),
    }),
  );

  return (
    <form noValidate onSubmit={(event) => void submit(event)}>
      <TextField label="Event code" error={errors.code?.message} {...register('code')} />
      <TextField label="Name" error={errors.name?.message} {...register('name')} />
      <TextField label="Venue" error={errors.venue?.message} {...register('venue')} />
      <SelectField label="Category" error={errors.category?.message} {...register('category')}>
        <option value="">Choose a category</option>
        <CategoryOptions />
      </SelectField>
      <TextField
        label="Starts (your local time)"
        type="datetime-local"
        error={errors.starts_at?.message}
        {...register('starts_at')}
      />
      <TextField
        label="Price in rupees (0 for free)"
        inputMode="decimal"
        error={errors.price_paise?.message}
        {...register('price_paise')}
      />
      <TextField
        label="Seats"
        inputMode="numeric"
        error={errors.seats_available?.message}
        {...register('seats_available')}
      />
      {errors.root && create.error && <SubmitError error={create.error} />}
      <Link to="/admin/events" className={buttonStyles.secondary}>
        Cancel
      </Link>
      <button type="submit" className={buttonStyles.primary} disabled={create.isPending}>
        {create.isPending ? 'Saving…' : 'Add event'}
      </button>
    </form>
  );
}
