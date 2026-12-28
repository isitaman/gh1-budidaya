import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import SplittingPage from './SplittingPage';
import { ToastProvider } from '../../components/ToastProvider';
import { post } from '../../api/client';

vi.mock('../../api/client', () => ({
  post: vi.fn(),
  ApiError: class ApiError extends Error { code = ''; }
}));
const mockPost = vi.mocked(post);

const batchRiwayat = {
  batchId: 'SPL-1',
  tanggal: '2026-01-02T00:00:00.000Z',
  jenisMutasi: 'Split',
  wadah: 'Wadah A',
  totalQtyAwal: 6,
  items: [{ kode: 'K1', qtyAwal: 6, qtyAkhir: 2 }]
};

function baseMock(simpan?: (payload: any, call: number) => Promise<unknown>) {
  let n = 0;
  mockPost.mockImplementation((async (action: string, payload?: any) => {
    if (action === 'getMasterData') return {
      fase: ['Seedling'], pot: [], media: [],
      wadah: [{ wadah: 'Wadah A', pot: 'Pot A', media: 'Pakis', fase: 'Seedling' }]
    };
    if (action === 'getKatalogList') return [{ kode: 'K1', nama: 'Anggrek 1' }];
    if (action === 'getRiwayatSplit') return [batchRiwayat];
    if (action === 'simpanSplit' && simpan) return simpan(payload, ++n);
    return { ok: true };
  }) as any);
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <SplittingPage />
      </ToastProvider>
    </QueryClientProvider>
  );
}

async function pilihWadah(user: ReturnType<typeof userEvent.setup>) {
  await screen.findByRole('option', { name: 'Wadah A' });
  await user.selectOptions(screen.getByLabelText('Wadah Tanam'), 'Wadah A');
}

afterEach(() => vi.clearAllMocks());

describe('SplittingPage', () => {
  it('qtyAkhir kosong dianggap 0 dan valid', async () => {
    baseMock();
    renderPage();
    const user = userEvent.setup();
    await pilihWadah(user);
    await user.type(screen.getByLabelText('Kode'), 'K1');
    await user.type(screen.getByLabelText('Qty Awal'), '5');
    await user.click(screen.getByRole('button', { name: /Tambah Item/ }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    const row = screen.getByRole('button', { name: 'Hapus item K1' }).closest('tr');
    expect(row).not.toBeNull();
    expect(within(row as HTMLElement).getByText('0')).toBeInTheDocument();
  });

  it('qtyAwal 0 ditolak', async () => {
    baseMock();
    renderPage();
    const user = userEvent.setup();
    await pilihWadah(user);
    await user.type(screen.getByLabelText('Kode'), 'K1');
    await user.type(screen.getByLabelText('Qty Awal'), '0');
    await user.click(screen.getByRole('button', { name: /Tambah Item/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Qty Awal K1 harus bilangan bulat > 0/);
  });

  it('simpan mengirim payload berisi jenisMutasi Keiki', async () => {
    baseMock();
    renderPage();
    const user = userEvent.setup();
    await pilihWadah(user);
    await user.selectOptions(screen.getByLabelText('Jenis Mutasi'), 'Keiki');
    await user.type(screen.getByLabelText('Kode'), 'K1');
    await user.type(screen.getByLabelText('Qty Awal'), '4');
    await user.type(screen.getByLabelText('Qty Akhir'), '1');
    await user.click(screen.getByRole('button', { name: /Tambah Item/ }));
    await user.click(screen.getByRole('button', { name: /Simpan Splitting/ }));
    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith(
        'simpanSplit',
        expect.objectContaining({
          jenisMutasi: 'Keiki',
          wadah: 'Wadah A',
          items: [{ kode: 'K1', qtyAwal: 4, qtyAkhir: 1 }]
        })
      );
    });
  });

  it('STOK_KURANG → modal → resend izinkanMinus tanpa kehilangan item', async () => {
    baseMock(async () => {
      throw Object.assign(new Error('Stok kurang: K1 @ Wadah A'), { code: 'STOK_KURANG' });
    });
    renderPage();
    const user = userEvent.setup();
    await pilihWadah(user);
    await user.type(screen.getByLabelText('Kode'), 'K1');
    await user.type(screen.getByLabelText('Qty Awal'), '9');
    await user.type(screen.getByLabelText('Qty Akhir'), '2');
    await user.click(screen.getByRole('button', { name: /Tambah Item/ }));
    await user.click(screen.getByRole('button', { name: /Simpan Splitting/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Stok Tidak Cukup')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Lanjutkan Simpan' }));
    await waitFor(() => {
      const calls = mockPost.mock.calls.filter(c => c[0] === 'simpanSplit');
      expect(calls.length).toBeGreaterThanOrEqual(2);
      const last = calls[calls.length - 1][1] as any;
      expect(last.izinkanMinus).toBe(true);
      expect(last.items).toEqual([{ kode: 'K1', qtyAwal: 9, qtyAkhir: 2 }]);
    });
  });

  it('edit batch mengisi form dan simpan memanggil gantiSplit', async () => {
    baseMock();
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Edit batch SPL-1' }));
    expect(screen.getByLabelText('Wadah Tanam')).toHaveValue('Wadah A');
    await user.click(screen.getByRole('button', { name: /Simpan Perubahan/ }));
    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith(
        'gantiSplit',
        expect.objectContaining({
          batchId: 'SPL-1',
          data: expect.objectContaining({
            jenisMutasi: 'Split',
            wadah: 'Wadah A',
            items: [{ kode: 'K1', qtyAwal: 6, qtyAkhir: 2 }]
          })
        })
      );
    });
  });
});
