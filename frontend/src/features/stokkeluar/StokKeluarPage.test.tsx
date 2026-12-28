import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import StokKeluarPage from './StokKeluarPage';
import { ToastProvider } from '../../components/ToastProvider';
import { post } from '../../api/client';

vi.mock('../../api/client', () => ({
  post: vi.fn(),
  ApiError: class ApiError extends Error { code = ''; }
}));
const mockPost = vi.mocked(post);

const rows = Array.from({ length: 6 }).map((_, i) => ({
  rowIndex: 10 + i,
  tanggal: '2026-01-02T00:00:00.000Z',
  noRef: 'SK-' + (i + 1),
  mutasi: i === 2 ? 'Buang' : 'Rusak',
  kode: 'K' + (i + 1),
  wadah: 'Wadah A',
  qty: i + 1,
  catatan: ''
}));
// Urutan tampilan riwayat: server sudah reverse; baris ke-6 di layar adalah rows[0] (rowIndex 10)
const riwayat = [...rows].reverse();

function baseMock(ubah?: (payload: any) => Promise<unknown>) {
  mockPost.mockImplementation((async (action: string, payload?: any) => {
    if (action === 'getMasterData') return {
      fase: ['Seedling'], pot: [], media: [],
      wadah: [{ wadah: 'Wadah A', pot: 'Pot A', media: 'Pakis', fase: 'Seedling' }]
    };
    if (action === 'getKatalogList') return [{ kode: 'K1', nama: 'Anggrek 1' }];
    if (action === 'getRiwayatStokKeluar') return riwayat;
    if (action === 'ubahStokKeluar' && ubah) return ubah(payload);
    return { ok: true };
  }) as any);
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <StokKeluarPage />
      </ToastProvider>
    </QueryClientProvider>
  );
}

afterEach(() => vi.clearAllMocks());

describe('StokKeluarPage', () => {
  it('filter menyimpan rowIndex asli dan edit mengirim payload lama benar', async () => {
    baseMock();
    renderPage();
    const user = userEvent.setup();
    await screen.findByText('SK-3');
    await user.selectOptions(screen.getByLabelText('Filter mutasi riwayat'), 'Buang');
    expect(screen.getByText('SK-3')).toBeInTheDocument();
    expect(screen.queryByText('SK-1')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Edit K3 SK-3' }));
    const dialog = await screen.findByRole('dialog');
    await user.clear(within(dialog).getByLabelText('Qty'));
    await user.type(within(dialog).getByLabelText('Qty'), '7');
    await user.type(within(dialog).getByLabelText('Catatan'), 'koreksi');
    await user.click(within(dialog).getByRole('button', { name: /Simpan Perubahan/ }));
    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith('ubahStokKeluar', {
        rowIndex: 12,
        data: { qty: 7, catatan: 'koreksi', lama: { kode: 'K3', wadah: 'Wadah A', noRef: 'SK-3' } }
      });
    });
  });

  it('DATA_BERUBAH menampilkan pesan muat ulang dan refetch riwayat', async () => {
    baseMock(async () => {
      throw Object.assign(new Error('Data sudah berubah, muat ulang'), { code: 'DATA_BERUBAH' });
    });
    renderPage();
    const user = userEvent.setup();
    await screen.findByText('SK-6');
    const before = mockPost.mock.calls.filter(c => c[0] === 'getRiwayatStokKeluar').length;
    await user.click(screen.getByRole('button', { name: 'Berikutnya' }));
    await user.click(screen.getByRole('button', { name: 'Edit K1 SK-1' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /Simpan Perubahan/ }));
    expect(await within(dialog).findByText('Data sudah berubah, muat ulang')).toBeInTheDocument();
    await waitFor(() => {
      const after = mockPost.mock.calls.filter(c => c[0] === 'getRiwayatStokKeluar').length;
      expect(after).toBeGreaterThan(before);
    });
  });

  it('hapus di halaman 2 mengirim rowIndex asli', async () => {
    baseMock();
    renderPage();
    const user = userEvent.setup();
    await screen.findByText('SK-6');
    await user.click(screen.getByRole('button', { name: 'Berikutnya' }));
    await user.click(screen.getByRole('button', { name: 'Hapus K1 SK-1' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Hapus' }));
    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith('hapusStokKeluar', {
        rowIndex: 10,
        lama: { kode: 'K1', wadah: 'Wadah A', noRef: 'SK-1' }
      });
    });
  });
});
