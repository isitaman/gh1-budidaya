import { API_URL } from '../config';
import { ApiError, type ApiErrorCode } from './errors';

export { ApiError };
export type { ApiErrorCode };

let tokenProvider: () => string | null = () => null;
let authErrorHandler: ((err: ApiError) => void) | null = null;

export function setTokenProvider(fn: () => string | null) {
  tokenProvider = fn;
}

export function onAuthError(cb: ((err: ApiError) => void) | null) {
  authErrorHandler = cb;
}

type ApiResponse<T> = { ok: true; data: T } | { ok: false; error: { code: string; message: string } };

/** Satu-satunya pintu fetch ke backend API. */
export async function post<T = unknown>(action: string, payload: unknown = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, token: tokenProvider(), payload })
    });
  } catch {
    throw new ApiError('JARINGAN', 'Tidak dapat terhubung ke server. Periksa koneksi internet lalu coba lagi.', action);
  }

  let json: ApiResponse<T>;
  try {
    json = (await res.json()) as ApiResponse<T>;
  } catch {
    throw new ApiError('JARINGAN', 'Respons server tidak dapat dibaca. Coba lagi beberapa saat.', action);
  }

  if (json && json.ok === true) return json.data;
  const code = json && !json.ok && json.error ? json.error.code : 'INTERNAL';
  const message = json && !json.ok && json.error ? json.error.message : 'Terjadi kesalahan server';
  const err = new ApiError(code, message, action);
  if (code === 'TOKEN_KEDALUWARSA' || code === 'AKSES_DITOLAK') {
    authErrorHandler?.(err);
  }
  throw err;
}
