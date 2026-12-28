import { afterEach, describe, expect, it, vi } from 'vitest';
import { useEffect } from 'react';
import { render, waitFor } from '@testing-library/react';
import { AuthProvider } from './AuthProvider';
import { post } from '../api/client';

function Child() {
  useEffect(() => {
    post('getMasterData', {}).catch(() => undefined);
  }, []);
  return null;
}

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  sessionStorage.clear();
});

describe('AuthProvider token sinkron', () => {
  it('request pertama dari child effect memakai token sesi tersimpan, bukan null', async () => {
    localStorage.setItem('bt_sesi', JSON.stringify({ token: 's1.token.sig', email: 'a@b.c', nama: 'Ani' }));
    const fetchMock = vi.fn().mockResolvedValue({ json: async () => ({ ok: true, data: {} }) });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <AuthProvider>
        <Child />
      </AuthProvider>
    );

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    const body = JSON.parse(String(init.body));
    expect(body.token).toBe('s1.token.sig');
  });
});
