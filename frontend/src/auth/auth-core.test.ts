import { describe, expect, it } from 'vitest';
import { decodeJwtPayload, tokenMasihValid } from './auth-core';

function b64url(obj: unknown) {
  return btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function jwt(payload: unknown) {
  return b64url({ alg: 'RS256' }) + '.' + b64url(payload) + '.sig';
}

describe('auth-core', () => {
  it('decodeJwtPayload membaca email, name, exp', () => {
    const p = decodeJwtPayload(jwt({ email: 'a@b.c', name: 'Ani', exp: 1000 }));
    expect(p).toEqual({ email: 'a@b.c', name: 'Ani', exp: 1000 });
  });

  it('token tidak valid → null', () => {
    expect(decodeJwtPayload('bukan.jwt')).toBeNull();
    expect(decodeJwtPayload('')).toBeNull();
  });

  it('tokenMasihValid: exp - 60s vs now', () => {
    const now = 1_700_000_000_000;
    expect(tokenMasihValid(jwt({ exp: Math.floor(now / 1000) + 120 }), now)).toBe(true);
    expect(tokenMasihValid(jwt({ exp: Math.floor(now / 1000) + 30 }), now)).toBe(false);
    expect(tokenMasihValid(jwt({ exp: Math.floor(now / 1000) - 10 }), now)).toBe(false);
    expect(tokenMasihValid('rusak', now)).toBe(false);
  });
});
