import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { useCreateEvent } from '../../api/events';
import { buttonStyles } from '../../components/buttonStyles';
import { SelectField } from '../../components/SelectField';
import { TextField } from '../../components/TextField';
import { useToast } from '../../components/Toast';
import { CategoryOptions } from '../events/CategoryOptions';
import { eventSchema, toRequest, type EventFormValues } from './eventSchema';

export function EventForm() {
  const create = useCreateEvent();
  const navigate = useNavigate();
  const showToast = useToast();
  const { register, handleSubmit } = useForm<EventFormValues>({
    resolver: zodResolver(eventSchema),
  });

  const submit = handleSubmit((values) =>
    create.mutate(toRequest(values), {
      onSuccess: (event) => {
        showToast(`Added ${event.name}.`);
        void navigate('/admin/events');
      },
    }),
  );

  return (
    <form noValidate onSubmit={(event) => void submit(event)}>
      <TextField label="Event code" {...register('code')} />
      <TextField label="Name" {...register('name')} />
      <TextField label="Venue" {...register('venue')} />
      <SelectField label="Category" {...register('category')}>
        <option value="">Choose a category</option>
        <CategoryOptions />
      </SelectField>
      <TextField
        label="Starts (your local time)"
        type="datetime-local"
        {...register('starts_at')}
      />
      <TextField
        label="Price in rupees (0 for free)"
        inputMode="decimal"
        {...register('price_paise')}
      />
      <TextField label="Seats" inputMode="numeric" {...register('seats_available')} />
      <Link to="/admin/events" className={buttonStyles.secondary}>
        Cancel
      </Link>
      <button type="submit" className={buttonStyles.primary}>
        Add event
      </button>
    </form>
  );
}
