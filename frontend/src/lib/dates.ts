// The locale is fixed so the wording matches the rest of the app. The time zone is the
// browser's, which is why every time shown names its zone (A13).
const LOCALE = 'en-IN';
const weekday = new Intl.DateTimeFormat(LOCALE, { weekday: 'short' });
const day = new Intl.DateTimeFormat(LOCALE, { day: 'numeric' });
const monthAndYear = new Intl.DateTimeFormat(LOCALE, { month: 'short', year: 'numeric' });
const time = new Intl.DateTimeFormat(LOCALE, {
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
  timeZoneName: 'short',
});

/** The parts of an event's start that a ticket shows, in the browser's time zone. */
export function formatStart(iso: string) {
  const start = new Date(iso);
  return {
    weekday: weekday.format(start),
    day: day.format(start),
    monthAndYear: monthAndYear.format(start),
    time: time.format(start),
  };
}

/** An event's start in one line, such as "Sun, 20 Dec 2026, 7:00 pm IST". */
export function formatStartLine(iso: string): string {
  const { weekday, day, monthAndYear, time } = formatStart(iso);
  // Lines may break between the date and the time, but not inside either.
  const unbroken = (text: string) => text.replaceAll(/\s/g, '\u00a0');
  return `${weekday}, ${unbroken(`${day} ${monthAndYear}`)}, ${unbroken(time)}`;
}

/** A time as a datetime-local input holds it: local, to the minute, like 2026-12-20T19:00. */
export function toLocalInput(iso: string): string {
  const time = new Date(iso);
  const two = (part: number) => String(part).padStart(2, '0');
  const day = `${time.getFullYear()}-${two(time.getMonth() + 1)}-${two(time.getDate())}`;
  return `${day}T${two(time.getHours())}:${two(time.getMinutes())}`;
}
