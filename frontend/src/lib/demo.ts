/**
 * Demo mode: the shop takes no payments and ships nothing, so a public test
 * deployment must not look like a real store. On unless NEXT_PUBLIC_DEMO_MODE=0
 * (only switch it off once payment, emails and legal pages exist).
 */
export const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE !== "0";
