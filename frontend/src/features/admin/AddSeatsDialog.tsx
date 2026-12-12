import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { isFinalRefusal } from '../../api/errors';
import { useAddSeats } from '../../api/events';
import type { Event } from '../../api/types';
import { buttonStyles } from '../../components/buttonStyles';
import { Dialog } from '../../components/Dialog';
import { SubmitError } from '../../components/SubmitError';
import { TextField } from '../../components/TextField';
import { useToast } from '../../components/Toast';
import { seatCount } from './eventSchema';

const schema = z.object({ seats: seatCount });

interface AddSeatsDialogProps {
  event: Event;
  onClose: () => void;
}

export function AddSeatsDialog({ event, onClose }: AddSeatsDialogProps) {
  const addSeats = useAddSeats();
  const showToast = useToast();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { seats: '' },
  });
  const { isPending, error } = addSeats;
  const isRefused = isFinalRefusal(error);
  const left = event.seats_available;

  const submit = handleSubmit(({ seats }) =>
    addSeats.mutate(
      { id: event.id, seats: Number(seats) },
      {
        onSuccess: (updated) => {
          showToast(`${updated.name} now has ${updated.seats_available} seats left.`);
          onClose();
        },
      },
    ),
  );

  return (
    <Dialog title={`Add seats to ${event.name}`} onClose={onClose} isBusy={isPending}>
      <p className="mt-1 text-secondary">
        {left === 1 ? '1 seat is left now.' : `${left} seats are left now.`}
      </p>
      <form
        className="mt-5 flex flex-col gap-5"
        noValidate
        onSubmit={(submitted) => void submit(submitted)}
      >
        <TextField
          label="Seats to add"
          inputMode="numeric"
          error={errors.seats?.message}
          {...register('seats')}
        />
        {error && <SubmitError error={error} />}
        <div className="flex flex-wrap justify-end gap-3">
          <button
            type="button"
            className={buttonStyles.secondary}
            disabled={isPending}
            onClick={onClose}
          >
            {isRefused ? 'Close' : 'Cancel'}
          </button>
          {!isRefused && (
            <button type="submit" className={buttonStyles.primary} disabled={isPending}>
              {isPending ? 'Adding…' : 'Add seats'}
            </button>
          )}
        </div>
      </form>
    </Dialog>
  );
}
