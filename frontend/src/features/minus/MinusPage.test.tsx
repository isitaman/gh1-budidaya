import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import MinusPage from './MinusPage';
import { ToastProvider } from '../../components/ToastProvider';
import { post } from '../../api/client';

vi.mock('../../api/client', () => ({
  post: vi.fn(),
  ApiError: class ApiError extends Error { code = ''; }
}));
const mockPost = vi.mocked(post);

// Server sudah mengembalikan reverse; baris pertama di layar = rowIndex 12 (pending), berikutnya rowIndex 5 (disetujui)
const riwayat = [
  { rowIndex: 12, tanggal: '2026-01-03T00:00:00.000Z', kode: 'K1', namaProduk: 'Anggrek 1', wadah: 'Wadah A', jumlah: -4, keterangan: 'koreksi', status: 'pending', disetujuiOleh: '' },
  { rowIndex: 5, tanggal: '2026-01-02T00:00:00.000Z', kode: 'K2', namaProduk: 'Anggrek 2', wadah: 'Wadah B', jumlah: 3, keterangan: '', status: 'disetujui', disetujuiOleh: 'Ani' }
];

function baseMock() {
  mockPost.mockImplementation(async (action: string) => {
    if (action === 'getStokMinus') return {
      daftar: [{ kode: 'K1', nama: 'Anggrek 1', wadah: 'Wadah A', fase: 'Seedling', sisa: -4 }],
      totalProdukMinus: 1,
      totalMinus: 4,
      penyesuaianPending: 1
    };
    if (action === 'getRiwayatPenyesuaian') return riwayat;
    return { ok: true };
  });
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <MinusPage />
      </ToastProvider>
    </QueryClientProvider>
  );
}

afterEach(() => vi.clearAllMocks());

describe('MinusPage', () => {
  it('tombol Buat mengisi kode+wadah readonly; jumlah 0 diblokir; simpan mengirim payload benar', async () => {
    baseMock();
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Buat Penyesuaian K1 Wadah A' }));
    const dialog = await screen.findByRole('dialog');
    const kode = within(dialog).getByLabelText('Kode');
    const wadah = within(dialog).getByLabelText('Wadah');
    expect(kode).toHaveValue('K1');
    expect(wadah).toHaveValue('Wadah A');
    expect(kode).toHaveAttribute('readonly');
    expect(wadah).toHaveAttribute('readonly');

    await user.type(within(dialog).getByLabelText('Jumlah Penyesuaian'), '0');
    await user.click(within(dialog).getByRole('button', { name: /Simpan Penyesuaian/ }));
    expect(await within(dialog).findByText(/harus bilangan bulat != 0/)).toBeInTheDocument();
    expect(mockPost).not.toHaveBeenCalledWith('simpanPenyesuaian', expect.anything());

    await user.clear(within(dialog).getByLabelText('Jumlah Penyesuaian'));
    await user.type(within(dialog).getByLabelText('Jumlah Penyesuaian'), '5');
    await user.type(within(dialog).getByLabelText('Keterangan'), 'tambah');
    await user.click(within(dialog).getByRole('button', { name: /Simpan Penyesuaian/ }));
    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith('simpanPenyesuaian', {
        tanggal: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        kode: 'K1',
        wadah: 'Wadah A',
        jumlah: 5,
        keterangan: 'tambah'
      });
    });
  });

  it('tombol Setujui hanya untuk status pending; klik → confirm → setujuiPenyesuaian dengan rowIndex asli', async () => {
    baseMock();
    renderPage();
    const user = userEvent.setup();
    await screen.findByRole('button', { name: 'Setujui penyesuaian K1 12' });
    expect(screen.getAllByRole('button', { name: /^Setujui penyesuaian/ })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Setujui penyesuaian K2 5' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit penyesuaian K2 5' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Setujui penyesuaian K1 12' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Setujui' }));
    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith('setujuiPenyesuaian', {
        rowIndex: 12,
        lama: { kode: 'K1', wadah: 'Wadah A', jumlah: -4 }
      });
    });
  });
});
