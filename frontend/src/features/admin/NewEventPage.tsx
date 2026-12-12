import { PageHeading } from '../../components/PageHeading';
import { EventForm } from './EventForm';

export function NewEventPage() {
  return (
    <>
      <PageHeading>Add an event</PageHeading>
      <EventForm />
    </>
  );
}
