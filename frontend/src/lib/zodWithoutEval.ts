import { z } from 'zod';

// Zod tries `new Function` to speed itself up. Our CSP blocks that (06 §3), and the browser
// reports each try as a violation. Imported first, because zod tries while schemas are made.
z.config({ jitless: true });
