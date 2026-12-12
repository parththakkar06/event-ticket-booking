import { formatPrice } from './money';

/** "1 ticket", "2 tickets". */
export const countTickets = (tickets: number) =>
  tickets === 1 ? '1 ticket' : `${tickets} tickets`;

/** "2 tickets, ₹2,400" or "2 free tickets". */
export function describeTickets(tickets: number, totalPaise: number): string {
  if (totalPaise === 0) return countTickets(tickets).replace(' ', ' free ');
  return `${countTickets(tickets)}, ${formatPrice(totalPaise)}`;
}
