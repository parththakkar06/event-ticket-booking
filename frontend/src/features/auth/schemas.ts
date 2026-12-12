import { z } from 'zod';

// The HTML5 rule, which is looser than the server's: the form catches typing mistakes and
// the server decides, so the form never refuses an address the server would take.
const email = z
  .string()
  .trim()
  .regex(z.regexes.html5Email, 'Enter an email address, like name@example.com.');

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
