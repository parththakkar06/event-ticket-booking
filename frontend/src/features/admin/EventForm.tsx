import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { useSaveEvent } from '../../api/events';
import type { Event } from '../../api/types';
import { buttonStyles } from '../../components/buttonStyles';
import { SelectField } from '../../components/SelectField';
import { SubmitError } from '../../components/SubmitError';
import { TextField } from '../../components/TextField';
import { useToast } from '../../components/Toast';
import { showServerErrors } from '../../lib/showServerErrors';
import { CategoryOptions } from '../events/CategoryOptions';
import { eventSchema, toFormValues, toRequest, type EventFormValues } from './eventSchema';

const FIELDS = eventSchema.keyof().options;

interface EventFormProps {
  /** The event to change. Without one, the form adds a new event. */
  event?: Event;
}

export function EventForm({ event }: EventFormProps) {
  const save = useSaveEvent();
  const navigate = useNavigate();
  const showToast = useToast();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<EventFormValues>({
    resolver: zodResolver(eventSchema),
    defaultValues: event ? toFormValues(event) : { seats_available: '' },
  });

  const submitLabel = event ? 'Save changes' : 'Add event';

  const submit = handleSubmit((values) =>
    save.mutate(
      { id: event?.id, body: toRequest(values, event) },
      {
        onSuccess: (saved) => {
          showToast(`${event ? 'Saved' : 'Added'} ${saved.name}.`);
          void navigate('/admin/events');
        },
        onError: (error) =>
          showServerErrors(error, setError, {
            fields: FIELDS,
            codes: { EVENT_CODE_TAKEN: 'code' },
          }),
      },
    ),
  );

  return (
    <form
      className="mt-6 grid max-w-3xl gap-5 rounded-ticket border border-hairline bg-card p-4 sm:grid-cols-4 sm:p-6"
      noValidate
      onSubmit={(submitted) => void submit(submitted)}
    >
      <TextField
        label="Event code"
        className="sm:col-span-2"
        error={errors.code?.message}
        {...register('code')}
      />
      <SelectField
        label="Category"
        className="sm:col-span-2"
        error={errors.category?.message}
        {...register('category')}
      >
        <option value="">Choose a category</option>
        <CategoryOptions />
      </SelectField>
      <TextField
        label="Name"
        className="sm:col-span-4"
        error={errors.name?.message}
        {...register('name')}
      />
      <TextField
        label="Venue"
        className="sm:col-span-4"
        error={errors.venue?.message}
        {...register('venue')}
      />
      <TextField
        label="Starts (your local time)"
        className="sm:col-span-2"
        type="datetime-local"
        error={errors.starts_at?.message}
        {...register('starts_at')}
      />
      <TextField
        label="Price (₹, 0 if free)"
        className={event && 'sm:col-span-2'}
        inputMode="decimal"
        error={errors.price_paise?.message}
        {...register('price_paise')}
      />
      {!event && (
        <TextField
          label="Seats"
          inputMode="numeric"
          error={errors.seats_available?.message}
          {...register('seats_available')}
        />
      )}
      {errors.root && save.error && (
        <div className="sm:col-span-4">
          <SubmitError error={save.error} />
        </div>
      )}
      <div className="flex flex-wrap justify-end gap-3 sm:col-span-4">
        <Link to="/admin/events" className={buttonStyles.secondary}>
          Cancel
        </Link>
        <button type="submit" className={buttonStyles.primary} disabled={save.isPending}>
          {save.isPending ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
