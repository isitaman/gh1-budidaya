import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import MasterPage from './MasterPage';
import { ToastProvider } from '../../components/ToastProvider';
import { post } from '../../api/client';

vi.mock('../../api/client', () => ({
  post: vi.fn(),
  ApiError: class ApiError extends Error { code = ''; }
}));

const mockPost = vi.mocked(post);

function mockApi() {
  mockPost.mockImplementation(async (action: string) => {
    if (action === 'getMasterData') {
      return {
        fase: ['Seedling', 'Remaja'],
        pot: [{ pot: 'netpot 5cm', fase: 'Seedling' }],
        media: ['Pakis'],
        wadah: [{ wadah: 'netpot 5cm + Pakis', pot: 'netpot 5cm', media: 'Pakis', fase: 'Seedling' }]
      };
    }
    return { ok: true };
  });
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <MasterPage />
      </ToastProvider>
    </QueryClientProvider>
  );
}

afterEach(() => {
  vi.clearAllMocks();
});

describe('MasterPage', () => {
  it('menampilkan data master fase, pot, media, wadah', async () => {
    mockApi();
    renderPage();
    expect(await screen.findAllByText('Seedling')).not.toHaveLength(0);
    expect(screen.getAllByText(/netpot 5cm \+ Pakis/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Pakis/).length).toBeGreaterThan(0);
  });

  it('tambah fase mengirim action tambahFase', async () => {
    mockApi();
    renderPage();
    const region = await screen.findByRole('region', { name: 'Master Fase' });
    await within(region).findByText('Seedling');
    const user = userEvent.setup();
    await user.type(within(region).getByLabelText('Nama fase baru'), 'Dewasa');
    await user.click(within(region).getByRole('button', { name: /Tambah Fase/ }));
    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith('tambahFase', { nama: 'Dewasa' });
    });
  });

  it('hapus wadah lewat konfirmasi mengirim hapusWadah', async () => {
    mockApi();
    renderPage();
    await screen.findAllByText('Seedling');
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Hapus wadah netpot 5cm + Pakis' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Hapus' }));
    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith('hapusWadah', { nama: 'netpot 5cm + Pakis' });
    });
  });
});
