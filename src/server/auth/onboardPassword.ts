import { createHash, timingSafeEqual } from 'node:crypto';

const digest = (s: string) => createHash('sha256').update(s).digest();

/** Constant-time check of a client-supplied onboarding password. False when either side is missing or empty. */
export function checkOnboardPassword(input: unknown, expected: string | undefined = process.env.ONBOARD_PASSWORD): boolean {
  if (typeof input !== 'string' || !input || !expected) return false;
  return timingSafeEqual(digest(input), digest(expected));
}
