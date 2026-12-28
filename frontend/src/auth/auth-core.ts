export type JwtPayload = { email?: string; name?: string; exp?: number };

/** Decode payload JWT tanpa verifikasi (verifikasi dilakukan server). */
export function decodeJwtPayload(token: string): JwtPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length < 2) return null;
  try {
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const json = decodeURIComponent(
      atob(padded)
        .split('')
        .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const obj = JSON.parse(json);
    return obj && typeof obj === 'object' ? (obj as JwtPayload) : null;
  } catch {
    return null;
  }
}

/** Token dianggap valid bila exp masih > 60 detik dari sekarang. */
export function tokenMasihValid(token: string, nowMs: number): boolean {
  const p = decodeJwtPayload(token);
  if (!p || typeof p.exp !== 'number') return false;
  return p.exp * 1000 - 60_000 > nowMs;
}
