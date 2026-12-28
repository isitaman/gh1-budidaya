import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, onAuthError, post, setTokenProvider } from './client';
import { API_URL } from '../config';

function mockFetch(body: unknown, ok = true) {
  const fn = vi.fn().mockResolvedValue({
    ok,
    status: ok ? 200 : 500,
    json: async () => body
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

afterEach(() => {
  vi.unstubAllGlobals();
  setTokenProvider(() => null);
  onAuthError(null);
});

describe('api client', () => {
  it('sukses: kirim POST text/plain JSON dan kembalikan data', async () => {
    setTokenProvider(() => 'tok-1');
    const f = mockFetch({ ok: true, data: { fase: ['Seedling'] } });
    const data = await post<{ fase: string[] }>('getMasterData', { x: 1 });
    expect(data).toEqual({ fase: ['Seedling'] });
    expect(f).toHaveBeenCalledTimes(1);
    const [url, init] = f.mock.calls[0];
    expect(url).toBe(API_URL);
    expect(init.method).toBe('POST');
    expect(init.headers['Content-Type']).toBe('text/plain;charset=utf-8');
    expect(JSON.parse(init.body)).toEqual({ action: 'getMasterData', token: 'tok-1', payload: { x: 1 } });
  });

  it('STOK_KURANG dipetakan ke ApiError dengan pesan server', async () => {
    mockFetch({ ok: false, error: { code: 'STOK_KURANG', message: 'Stok kurang: K1 @ W' } });
    await expect(post('simpanDistribusi', {})).rejects.toMatchObject({
      name: 'ApiError',
      code: 'STOK_KURANG',
      message: 'Stok kurang: K1 @ W'
    });
  });

  it('TOKEN_KEDALUWARSA memicu handler auth error', async () => {
    const cb = vi.fn();
    onAuthError(cb);
    mockFetch({ ok: false, error: { code: 'TOKEN_KEDALUWARSA', message: 'TOKEN_KEDALUWARSA' } });
    await expect(post('getMasterData', {})).rejects.toBeInstanceOf(ApiError);
    expect(cb).toHaveBeenCalledWith(expect.objectContaining({ code: 'TOKEN_KEDALUWARSA' }));
  });

  it('AKSES_DITOLAK memicu handler auth error', async () => {
    const cb = vi.fn();
    onAuthError(cb);
    mockFetch({ ok: false, error: { code: 'AKSES_DITOLAK', message: 'AKSES_DITOLAK' } });
    await expect(post('getMasterData', {})).rejects.toMatchObject({ code: 'AKSES_DITOLAK' });
    expect(cb).toHaveBeenCalled();
  });

  it('fetch gagal / respons bukan JSON → JARINGAN', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));
    await expect(post('getMasterData', {})).rejects.toMatchObject({ code: 'JARINGAN' });

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => { throw new Error('bad json'); } }));
    await expect(post('getMasterData', {})).rejects.toMatchObject({ code: 'JARINGAN' });
  });
});
