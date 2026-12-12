import type { ReactNode, Ref } from 'react';
import type { Category, EventSnapshot } from '../api/types';
import { formatStart } from '../lib/dates';

// Whole class names, because Tailwind finds them by reading the source.
const STUB_COLOUR: Record<Category, string> = {
  concert: 'bg-concert',
  conference: 'bg-conference',
  sports: 'bg-sports',
  theatre: 'bg-theatre',
};

/** How tickets sit next to each other: one, two or three in a row. */
export const TICKET_GRID = 'mt-3 grid gap-5 sm:grid-cols-2 lg:grid-cols-3';

interface TicketProps {
  event: Pick<EventSnapshot, 'name' | 'venue' | 'category' | 'starts_at'>;
  /** Grey, for a ticket that can't be used. */
  isVoid?: boolean;
  /** With the stub torn off. */
  isTorn?: boolean;
  /** For moving the focus to this ticket. */
  headingRef?: Ref<HTMLHeadingElement>;
  children: ReactNode;
}

/** An event as a list item shaped like a ticket: the date on the stub, the rest on the body. */
export function Ticket({
  event,
  isVoid = false,
  isTorn = false,
  headingRef,
  children,
}: TicketProps) {
  const start = formatStart(event.starts_at);
  return (
    <li className={`ticket-edge flex ${isTorn ? 'gap-3' : ''}`}>
      <div
        className={`flex w-28 shrink-0 flex-col items-center rounded-l-ticket px-3 py-4 text-center text-card perforated-r condensed ${isVoid ? 'bg-void' : STUB_COLOUR[event.category]} ${isTorn ? 'origin-bottom-right -rotate-2' : ''}`}
      >
        <span className="font-medium">{start.weekday}</span>
        <span className="text-date font-semibold">{start.day}</span>
        <span className="font-medium whitespace-nowrap">{start.monthAndYear}</span>
        <span className="mt-auto pt-3 text-meta font-semibold uppercase">{event.category}</span>
      </div>
      <div className="@container flex min-w-0 grow flex-col rounded-r-ticket bg-card py-4 pr-4 pl-5 perforated-l">
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="text-title font-semibold wrap-anywhere condensed"
        >
          {event.name}
        </h2>
        <p className="mt-1 wrap-anywhere text-secondary">{event.venue}</p>
        <p className="mt-1 text-meta font-medium">{start.time}</p>
        {children}
      </div>
    </li>
  );
}

/** Blank tickets that hold the space while the real ones load. */
export function TicketSkeletons() {
  return (
    <div aria-hidden="true" className={TICKET_GRID}>
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="ticket-edge flex h-44">
          <div className="w-28 shrink-0 rounded-l-ticket bg-raised perforated-r" />
          <div className="grow rounded-r-ticket bg-card p-5 perforated-l">
            <div className="h-5 w-3/4 rounded-control bg-raised" />
            <div className="mt-3 h-4 w-1/2 rounded-control bg-raised" />
          </div>
        </div>
      ))}
    </div>
  );
}
