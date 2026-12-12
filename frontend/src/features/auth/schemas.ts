import { z } from 'zod';

// Catches typing mistakes only: something, an @, and a domain with a dot. The server has
// the full rules, so this must never refuse an address the server would take.
const email = z
  .string()
  .trim()
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter an email address, like name@example.com.');

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password.'),
});

/** The server's limits (04-api-contract.md §4), checked early for quick feedback. */
export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name.').max(100, 'Use at most 100 characters.'),
  email,
  password: z.string().min(8, 'Use at least 8 characters.').max(128, 'Use at most 128 characters.'),
});
