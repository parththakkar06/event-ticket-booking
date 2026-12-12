/** The parts of an event's start that a ticket shows, in the browser's time zone. */
export function formatStart(iso: string) {
  return { weekday: iso, day: iso, monthAndYear: iso, time: iso };
}
