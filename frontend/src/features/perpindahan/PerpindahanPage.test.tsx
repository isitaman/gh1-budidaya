import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import PerpindahanPage from './PerpindahanPage';
import { ToastProvider } from '../../components/ToastProvider';
import { post } from '../../api/client';

vi.mock('../../api/client', () => ({
  post: vi.fn(),
  ApiError: class ApiError extends Error { code = ''; }
}));
const mockPost = vi.mocked(post);

const batchRiwayat = {
  batchId: 'PIN-1',
  tanggal: '2026-01-02T00:00:00.000Z',
  wadahAsal: 'Wadah A',
  wadahTujuan: 'Wadah B',
  totalQty: 4,
  items: [{ kode: 'K1', qty: 4, catatan: '' }]
};

function baseMock(simpan?: (payload: any, call: number) => Promise<unknown>) {
  let n = 0;
  mockPost.mockImplementation((async (action: string, payload?: any) => {
    if (action === 'getMasterData') return {
      fase: ['Seedling'], pot: [], media: [],
      wadah: [
        { wadah: 'Wadah A', pot: 'Pot A', media: 'Pakis', fase: 'Seedling' },
        { wadah: 'Wadah B', pot: 'Pot B', media: 'Pakis', fase: 'Remaja' }
      ]
    };
    if (action === 'getKatalogList') return [{ kode: 'K1', nama: 'Anggrek 1' }];
    if (action === 'getRiwayatPerpindahan') return [batchRiwayat];
    if (action === 'getStokData') return [['K1', 'Anggrek 1', 'Wadah A', 'Seedling', '', 10, 0, 10, '', '', '']];
    if (action === 'simpanPerpindahan' && simpan) return simpan(payload, ++n);
    return { ok: true };
  }) as any);
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <PerpindahanPage />
      </ToastProvider>
    </QueryClientProvider>
  );
}

async function isiForm(user: ReturnType<typeof userEvent.setup>) {
  await screen.findAllByRole('option', { name: 'Wadah B' });
  await user.selectOptions(screen.getByLabelText('Wadah Asal'), 'Wadah A');
  await user.selectOptions(screen.getByLabelText('Wadah Tujuan'), 'Wadah B');
  await user.type(screen.getByLabelText('Kode'), 'K1');
  await user.type(screen.getByLabelText('Qty'), '4');
  await user.click(screen.getByRole('button', { name: /Tambah Item/ }));
}

afterEach(() => vi.clearAllMocks());

describe('PerpindahanPage', () => {
  it('asal == tujuan ditolak tanpa panggil server', async () => {
    baseMock();
    renderPage();
    await screen.findAllByRole('option', { name: 'Wadah B' });
    const user = userEvent.setup();
    await user.selectOptions(screen.getByLabelText('Wadah Asal'), 'Wadah A');
    await user.selectOptions(screen.getByLabelText('Wadah Tujuan'), 'Wadah A');
    await user.type(screen.getByLabelText('Kode'), 'K1');
    await user.type(screen.getByLabelText('Qty'), '4');
    await user.click(screen.getByRole('button', { name: /Tambah Item/ }));
    await user.click(screen.getByRole('button', { name: /Simpan Perpindahan/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/harus berbeda/);
    expect(mockPost).not.toHaveBeenCalledWith('simpanPerpindahan', expect.anything());
  });

  it('tambah item + simpan memanggil simpanPerpindahan', async () => {
    baseMock(async () => ({ ok: true }));
    renderPage();
    const user = userEvent.setup();
    await isiForm(user);
    await user.click(screen.getByRole('button', { name: /Simpan Perpindahan/ }));
    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith(
        'simpanPerpindahan',
        expect.objectContaining({
          wadahAsal: 'Wadah A',
          wadahTujuan: 'Wadah B',
          items: [{ kode: 'K1', qty: 4, catatan: '' }]
        })
      );
    });
  });

  it('STOK_KURANG menampilkan konfirmasi lalu resend izinkanMinus:true', async () => {
    baseMock(async () => {
      throw Object.assign(new Error('Stok kurang: K1 @ Wadah A'), { code: 'STOK_KURANG' });
    });
    renderPage();
    const user = userEvent.setup();
    await isiForm(user);
    await user.click(screen.getByRole('button', { name: /Simpan Perpindahan/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Stok Tidak Cukup')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Lanjutkan Simpan' }));
    await waitFor(() => {
      const calls = mockPost.mock.calls.filter(c => c[0] === 'simpanPerpindahan');
      expect(calls.length).toBeGreaterThanOrEqual(2);
      expect((calls[calls.length - 1][1] as any).izinkanMinus).toBe(true);
    });
  });

  it('edit batch mengisi form dan simpan memanggil gantiPerpindahan', async () => {
    baseMock();
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Edit batch PIN-1' }));
    expect(screen.getByLabelText('Wadah Asal')).toHaveValue('Wadah A');
    expect(screen.getByLabelText('Wadah Tujuan')).toHaveValue('Wadah B');
    await user.click(screen.getByRole('button', { name: /Simpan Perubahan/ }));
    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith(
        'gantiPerpindahan',
        expect.objectContaining({
          batchId: 'PIN-1',
          data: expect.objectContaining({
            wadahAsal: 'Wadah A',
            wadahTujuan: 'Wadah B',
            items: [{ kode: 'K1', qty: 4, catatan: '' }]
          })
        })
      );
    });
  });

  it('hapus item memanggil hapusPerpindahanBaris', async () => {
    baseMock();
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Hapus item K1 pada PIN-1' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Hapus Item' }));
    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith('hapusPerpindahanBaris', { batchId: 'PIN-1', kode: 'K1' });
    });
  });
});
