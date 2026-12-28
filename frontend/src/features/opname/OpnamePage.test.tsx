import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import OpnamePage from './OpnamePage';
import { ToastProvider } from '../../components/ToastProvider';
import { post } from '../../api/client';

vi.mock('../../api/client', () => ({
  post: vi.fn(),
  ApiError: class ApiError extends Error { code = ''; }
}));
const mockPost = vi.mocked(post);

function baseMock() {
  mockPost.mockImplementation(async (action: string) => {
    if (action === 'getDashboardOpname') return { totalProduk: 2, totalStok: 10, jumlahOpname: 1, totalSelisih: 0 };
    if (action === 'getRiwayatOpname') return [
      { rowIndex: 7, tanggal: '2026-01-02T00:00:00.000Z', kode: 'K1', wadah: 'Wadah A', stokFisik: 10, stokSistem: 10, selisih: 0, keterangan: '', status: 'disetujui' }
    ];
    if (action === 'getMasterData') return {
      fase: ['Seedling'], pot: [], media: [],
      wadah: [{ wadah: 'Wadah A', pot: 'Pot A', media: 'Pakis', fase: 'Seedling' }]
    };
    if (action === 'getKatalogList') return [{ kode: 'K1', nama: 'Anggrek 1' }];
    if (action === 'getStokSistem') return { sisa: 10 };
    return { ok: true };
  });
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <OpnamePage />
      </ToastProvider>
    </QueryClientProvider>
  );
}

afterEach(() => vi.clearAllMocks());

describe('OpnamePage', () => {
  it('tambah baris, pilih kode+wadah memanggil getStokSistem, fisik 7 → selisih -3 merah, simpan tanpa field sistem', async () => {
    baseMock();
    renderPage();
    const user = userEvent.setup();
    await screen.findByText('Seedling', { exact: false }).catch(() => undefined);
    await user.click(screen.getByRole('button', { name: /Tambah Baris/ }));
    await user.type(screen.getByLabelText('Kode baris 1'), 'K1');
    await screen.findByRole('option', { name: 'Wadah A' });
    await user.selectOptions(screen.getByLabelText('Wadah baris 1'), 'Wadah A');
    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith('getStokSistem', { kode: 'K1', wadah: 'Wadah A' });
    });
    await waitFor(() => expect(screen.getByTestId('sistem-1')).toHaveTextContent('10'));

    await user.type(screen.getByLabelText('Stok fisik baris 1'), '7');
    const selisih = screen.getByTestId('selisih-1');
    expect(selisih).toHaveTextContent('-3');
    expect(selisih).toHaveClass('neg');

    await user.click(screen.getByRole('button', { name: /Simpan Opname/ }));
    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith(
        'simpanOpnameMassal',
        expect.objectContaining({
          tanggal: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
          items: [{ kode: 'K1', wadah: 'Wadah A', stokFisik: 7, keterangan: '' }]
        })
      );
    });
    const payload = mockPost.mock.calls.find(c => c[0] === 'simpanOpnameMassal')?.[1] as any;
    expect(payload.items[0]).not.toHaveProperty('sistem');
  });

  it('edit modal mempertahankan stokSistem read-only dan mengirim ubahOpname', async () => {
    baseMock();
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Edit opname K1 7' }));
    const dialog = await screen.findByRole('dialog');
    const sistem = within(dialog).getByLabelText('Stok Sistem (read-only)');
    expect(sistem).toHaveValue(10);
    expect(sistem).toHaveAttribute('readonly');
    const fisik = within(dialog).getByLabelText('Stok Fisik');
    await user.clear(fisik);
    await user.type(fisik, '8');
    await user.click(within(dialog).getByRole('button', { name: /Simpan Perubahan/ }));
    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith('ubahOpname', {
        rowIndex: 7,
        data: { kode: 'K1', wadah: 'Wadah A', stokFisik: 8, keterangan: '' }
      });
    });
  });
});
