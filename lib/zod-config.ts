import { z } from "zod";

/**
 * Turns off Zod's JIT compiler. Its first-parse probe runs `new Function("")`,
 * which a strict CSP (no 'unsafe-eval') reports as a `securitypolicyviolation`
 * and a console error on every page that validates a form, even though Zod
 * catches the throw. Import this before any schema is built. Parsing is a touch
 * slower without JIT; every schema here is tiny, so it does not show up.
 */
z.config({ jitless: true });
