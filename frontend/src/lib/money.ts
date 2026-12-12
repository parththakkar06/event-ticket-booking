const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  // ₹1,200 but ₹499.50: paise are shown only when there are any.
  trailingZeroDisplay: 'stripIfInteger',
});

/** An amount in paise as rupees, such as ₹1,200. Zero is "Free". */
export function formatPrice(paise: number): string {
  return paise === 0 ? 'Free' : rupees.format(paise / 100);
}

/** Rupees as typed, such as "499.50", in paise. */
export function toPaise(rupees: string): number {
  // Rounded, because 1136.10 * 100 isn't exactly 113610 in floating point.
  return Math.round(Number(rupees) * 100);
}
