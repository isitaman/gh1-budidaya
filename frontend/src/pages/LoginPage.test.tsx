import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AuthProvider } from '../auth/AuthProvider';
import GoogleSignIn from '../auth/GoogleSignIn';
import LoginPage from './LoginPage';

afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
  localStorage.clear();
});

describe('LoginPage', () => {
  it('tanpa client ID menampilkan pesan konfigurasi', () => {
    render(
      <AuthProvider>
        <LoginPage clientId="" />
      </AuthProvider>
    );
    expect(screen.getByText(/Login Google belum dikonfigurasi/i)).toBeInTheDocument();
  });

  it('dengan client ID merender tombol masuk', () => {
    render(
      <AuthProvider>
        <LoginPage clientId="client-123" />
      </AuthProvider>
    );
    expect(screen.getByRole('button', { name: /Masuk dengan Google/i })).toBeInTheDocument();
  });
});

describe('GoogleSignIn', () => {
  it('inisialisasi GIS dan memanggil onCredential dari callback', () => {
    const onCredential = vi.fn();
    const initialize = vi.fn();
    const renderButton = vi.fn();
    const prompt = vi.fn();
    vi.stubGlobal('google', { accounts: { id: { initialize, renderButton, prompt, disableAutoSelect: vi.fn() } } });

    render(<GoogleSignIn clientId="client-123" onCredential={onCredential} />);
    expect(initialize).toHaveBeenCalledTimes(1);
    const cfg = initialize.mock.calls[0][0];
    expect(cfg.client_id).toBe('client-123');
    expect(renderButton).toHaveBeenCalledTimes(1);
    cfg.callback({ credential: 'tok-abc' });
    expect(onCredential).toHaveBeenCalledWith('tok-abc');

    screen.getByRole('button', { name: /Masuk dengan Google/i }).click();
    expect(prompt).toHaveBeenCalled();
  });
});
