import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import DistribusiPage from './DistribusiPage';
import { ToastProvider } from '../../components/ToastProvider';
import { post } from '../../api/client';

vi.mock('../../api/client', () => ({
  post: vi.fn(),
  ApiError: class ApiError extends Error { code = ''; }
}));
const mockPost = vi.mocked(post);

function baseMock(simpan?: (payload: any, call: number) => Promise<unknown>) {
  let n = 0;
  mockPost.mockImplementation((async (action: string, payload?: any) => {
    if (action === 'getMasterData') return { fase: ['Seedling'], pot: [{ pot: 'Pot A', fase: 'Seedling' }], media: ['Pakis'], wadah: [{ wadah: 'Wadah A', pot: 'Pot A', media: 'Pakis', fase: 'Seedling' }] };
    if (action === 'getKatalogList') return [{ kode: 'K1', nama: 'Anggrek 1' }];
    if (action === 'getStokData') return [['K1', 'Anggrek 1', 'Wadah A', 'Seedling', '', 10, 0, 10, '', '', '']];
    if (action === 'getRiwayatDistribusi') return [
      { tanggal: '2026-01-02T00:00:00.000Z', noReferensi: 'DIST-1', idPenerima: 'KGH01', namaPenerima: 'Budidaya GH 1', wadah: 'Wadah A', kode: 'K1', qty: 5, hargaSatuan: 1000, subtotal: 5000 }
    ];
    if (action === 'simpanDistribusi' && simpan) return simpan(payload, ++n);
    if (action === 'generateSuratJalanHtml') return '<html><body>Surat</body></html>';
    return { ok: true };
  }) as any);
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <DistribusiPage />
      </ToastProvider>
    </QueryClientProvider>
  );
}

async function isiItem(user: ReturnType<typeof userEvent.setup>, kode: string, qty: string) {
  await user.type(screen.getByLabelText('Kode'), kode);
  await user.type(screen.getByLabelText('Qty'), qty);
  await user.click(screen.getByRole('button', { name: /Tambah Item/ }));
}

async function isiHeader(user: ReturnType<typeof userEvent.setup>) {
  await screen.findByRole('option', { name: 'Wadah A' });
  await user.type(screen.getByLabelText('Nama Penerima'), 'Budidaya GH 1');
  await user.selectOptions(screen.getByLabelText('Wadah Tanam'), 'Wadah A');
}

afterEach(() => vi.clearAllMocks());

describe('DistribusiPage', () => {
  it('menolak item tidak valid (qty 0, kode asing) tanpa memanggil server', async () => {
    baseMock();
    renderPage();
    await screen.findByRole('option', { name: 'Wadah A' });
    const user = userEvent.setup();
    await isiItem(user, 'K1', '0');
    expect(await screen.findByRole('alert')).toHaveTextContent('Qty K1 harus bilangan bulat > 0');
    await user.type(screen.getByLabelText('Kode'), 'ZZZ');
    await user.type(screen.getByLabelText('Qty'), '2');
    await user.click(screen.getByRole('button', { name: /Tambah Item/ }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Kode tidak ditemukan/);
    expect(mockPost).not.toHaveBeenCalledWith('simpanDistribusi', expect.anything());
  });

  it('simpan valid mengirim payload benar', async () => {
    baseMock(async () => ({ ok: true, noRef: 'DIST-2' }));
    renderPage();
    const user = userEvent.setup();
    await isiHeader(user);
    await user.type(screen.getByLabelText('Kode'), 'K1');
    await user.type(screen.getByLabelText('Qty'), '5');
    await user.clear(screen.getByLabelText('Harga Satuan'));
    await user.type(screen.getByLabelText('Harga Satuan'), '1000');
    await user.click(screen.getByRole('button', { name: 'Tambah Item' }));
    expect(screen.getByRole('button', { name: 'Hapus item K1' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Simpan Distribusi/ }));
    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith(
        'simpanDistribusi',
        expect.objectContaining({
          namaPenerima: 'Budidaya GH 1',
          idPenerima: 'KGH01',
          wadah: 'Wadah A',
          items: [{ kode: 'K1', qty: 5, harga: 1000 }]
        })
      );
    });
  });

  it('STOK_KURANG: modal konfirmasi lalu kirim ulang izinkanMinus, batal hanya 1 panggilan', async () => {
    baseMock(async () => {
      throw Object.assign(new Error('Stok kurang: K1 @ Wadah A'), { code: 'STOK_KURANG' });
    });
    renderPage();
    const user = userEvent.setup();
    await isiHeader(user);
    await isiItem(user, 'K1', '100');
    await user.click(screen.getByRole('button', { name: /Simpan Distribusi/ }));

    let dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Stok Tidak Cukup')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Batal' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const calls1 = mockPost.mock.calls.filter(c => c[0] === 'simpanDistribusi');
    expect(calls1).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: /Simpan Distribusi/ }));
    dialog = await screen.findByRole('dialog');
    // Lanjutkan: server masih tolak di mock ini, tapi payload izinkanMinus harus terkirim
    await user.click(within(dialog).getByRole('button', { name: 'Lanjutkan Simpan' }));
    await waitFor(() => {
      const calls = mockPost.mock.calls.filter(c => c[0] === 'simpanDistribusi');
      expect(calls.length).toBeGreaterThanOrEqual(3);
      const last = calls[calls.length - 1][1] as any;
      expect(last.izinkanMinus).toBe(true);
    });
  });

  it('riwayat menampilkan DIST-1 dan tombol Surat Jalan memanggil generateSuratJalanHtml', async () => {
    baseMock();
    renderPage();
    await screen.findByRole('option', { name: 'Wadah A' });
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Riwayat' }));
    expect(await screen.findByText('DIST-1')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Surat Jalan DIST-1' }));
    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith(
        'generateSuratJalanHtml',
        expect.objectContaining({
          noReferensi: 'DIST-1',
          penerima: 'Budidaya GH 1',
          idPenerima: 'KGH01',
          wadah: 'Wadah A',
          itemsJson: JSON.stringify([{ kode: 'K1', qty: 5 }])
        })
      );
    });
  });
});
