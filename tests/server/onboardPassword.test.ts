import { describe, it, expect } from 'vitest';
import { checkOnboardPassword } from '../../src/server/auth/onboardPassword';

describe('checkOnboardPassword', () => {
  const expected = 'onboard-secret-123';

  it('accepts the exact password', () => {
    expect(checkOnboardPassword('onboard-secret-123', expected)).toBe(true);
  });

  it('rejects a wrong password, including a prefix of the right one', () => {
    expect(checkOnboardPassword('wrong', expected)).toBe(false);
    expect(checkOnboardPassword('onboard-secret-12', expected)).toBe(false);
  });

  it('rejects missing, empty and non-string input', () => {
    expect(checkOnboardPassword(undefined, expected)).toBe(false);
    expect(checkOnboardPassword('', expected)).toBe(false);
    expect(checkOnboardPassword(123456, expected)).toBe(false);
    expect(checkOnboardPassword(['onboard-secret-123'], expected)).toBe(false);
  });

  it('rejects everything when no password is configured', () => {
    expect(checkOnboardPassword(undefined, undefined)).toBe(false);
    expect(checkOnboardPassword('', '')).toBe(false);
    expect(checkOnboardPassword('anything', undefined)).toBe(false);
  });
});
