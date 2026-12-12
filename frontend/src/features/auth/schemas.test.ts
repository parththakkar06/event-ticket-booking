import { expect, test } from 'vitest';
import { loginSchema } from './schemas';

const accepts = (email: string) => loginSchema.safeParse({ email, password: 'x' }).success;

test.each(['asha@example.com', ' asha@example.com ', 'आशा@उदाहरण.भारत'])(
  'accepts %j, as the server does',
  (email) => {
    expect(accepts(email)).toBe(true);
  },
);

test.each(['asha', 'asha@nowhere', 'asha rao@example.com', '@example.com'])(
  'rejects %j, as the server does',
  (email) => {
    expect(accepts(email)).toBe(false);
  },
);
