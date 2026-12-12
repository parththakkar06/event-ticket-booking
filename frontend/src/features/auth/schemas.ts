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
