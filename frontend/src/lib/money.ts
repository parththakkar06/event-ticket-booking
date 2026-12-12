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
