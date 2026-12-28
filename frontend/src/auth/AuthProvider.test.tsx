import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthProvider, useAuth } from './AuthProvider';
import { post } from '../api/client';

vi.mock('../api/client', () => {
  class ApiError extends Error {
    code: string;
    constructor(code: string, message: string) {
      super(message);
      this.code = code;
    }
  }
  return {
    post: vi.fn(),
    ApiError,
    setTokenProvider: vi.fn(),
    onAuthError: vi.fn()
  };
});
const mockPost = vi.mocked(post);

const jwt = (payload: object) =>
  'x.' + btoa(JSON.stringify(payload)).replace(/=+$/, '') + '.y';

function Probe() {
  const { user, authNotice, login } = useAuth();
  return (
    <div>
      <button type="button" onClick={() => login(jwt({ email: 'a@b.c', name: 'Ani', exp: 1 }))}>Masuk</button>
      <p data-testid="user">{user ? user.email + '|' + user.nama + '|' + user.credential : 'none'}</p>
      <p data-testid="notice">{authNotice}</p>
    </div>
  );
}

afterEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

describe('AuthProvider', () => {
  it('login memanggil action login lalu menyimpan sesi di localStorage dan bertahan setelah remount', async () => {
    mockPost.mockResolvedValue({ token: 's1.payload.sig', email: 'a@b.c' });
    const user = userEvent.setup();
    const first = render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    );
    await user.click(screen.getByRole('button', { name: 'Masuk' }));
    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('a@b.c|Ani|s1.payload.sig');
    });
    expect(mockPost).toHaveBeenCalledWith('login', { credential: expect.stringContaining('.') });
    const simpan = localStorage.getItem('bt_sesi');
    expect(simpan).toContain('s1.payload.sig');
    first.unmount();

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    );
    expect(screen.getByTestId('user')).toHaveTextContent('a@b.c|Ani|s1.payload.sig');
  });

  it('login ditolak AKSES_DITOLAK menampilkan pesan dan tidak menyimpan sesi', async () => {
    const mod = await import('../api/client');
    mockPost.mockRejectedValue(new mod.ApiError('AKSES_DITOLAK', 'AKSES_DITOLAK'));
    const user = userEvent.setup();
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    );
    await user.click(screen.getByRole('button', { name: 'Masuk' }));
    await waitFor(() => {
      expect(screen.getByTestId('notice')).toHaveTextContent(/tidak terdaftar atau tidak aktif/);
    });
    expect(localStorage.getItem('bt_sesi')).toBeNull();
    expect(screen.getByTestId('user')).toHaveTextContent('none');
  });
});
