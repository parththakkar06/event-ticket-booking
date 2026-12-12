import { Link, useParams } from 'react-router';
import { errorMessage } from '../../api/errorMessage';
import { ApiError } from '../../api/errors';
import { useEvent } from '../../api/events';
import { buttonStyles } from '../../components/buttonStyles';
import { MessagePage } from '../../components/MessagePage';
import { PageHeading } from '../../components/PageHeading';
import { EventForm } from './EventForm';

const BACK = (
  <Link to="/admin/events" className={buttonStyles.secondary}>
    Back to all events
  </Link>
);

export function EditEventPage() {
  const { eventId = '' } = useParams();
  const { data: event, isPending, error, refetch } = useEvent(eventId);

  if (isPending) {
    return (
      <p role="status" className="text-secondary">
        Loading the event…
      </p>
    );
  }
  if (!event) {
    const isGone = error instanceof ApiError && error.code === 'EVENT_NOT_FOUND';
    return (
      <MessagePage title="We couldn’t load the event" message={errorMessage(error)}>
        <div className="flex flex-wrap gap-3">
          {!isGone && (
            <button type="button" className={buttonStyles.primary} onClick={() => void refetch()}>
              Try again
            </button>
          )}
          {BACK}
        </div>
      </MessagePage>
    );
  }
  if (new Date(event.starts_at) <= new Date()) {
    return (
      <MessagePage
        title="This event has started"
        message={`${event.name} can’t be changed any more.`}
      >
        {BACK}
      </MessagePage>
    );
  }
  return (
    <>
      <PageHeading>{`Edit ${event.name}`}</PageHeading>
      <EventForm event={event} />
    </>
  );
}
