import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import RiwayatPage from './RiwayatPage';
import { post } from '../../api/client';

vi.mock('../../api/client', () => ({
  post: vi.fn(),
  ApiError: class ApiError extends Error { code = ''; }
}));
const mockPost = vi.mocked(post);

const riwayat = {
  totalStok: -2,
  perWadah: [
    { wadah: 'Wadah A', fase: 'Seedling', sisa: 3 },
    { wadah: 'Wadah B', fase: 'Remaja', sisa: -5 }
  ],
  baris: [
    { tanggal: '2026-01-02T00:00:00.000Z', wadah: 'Wadah A', fase: 'Seedling', jenis: 'Penerimaan', keterangan: 'No Nota: N1', masuk: 5, keluar: 0, sisaWadah: 5, referensi: 'N1' },
    { tanggal: '2026-01-03T00:00:00.000Z', wadah: 'Wadah B', fase: 'Remaja', jenis: 'Distribusi', keterangan: 'Penerima: X', masuk: 0, keluar: 7, sisaWadah: -2, referensi: 'D1' }
  ]
};

function baseMock() {
  mockPost.mockImplementation(async (action: string) => {
    if (action === 'getKatalogList') return [{ kode: 'K1', nama: 'Anggrek 1' }];
    if (action === 'getRiwayatKode') return riwayat;
    return { ok: true };
  });
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <RiwayatPage />
    </QueryClientProvider>
  );
}

afterEach(() => vi.clearAllMocks());

describe('RiwayatPage', () => {
  it('kode asing ditolak tanpa memanggil server', async () => {
    baseMock();
    renderPage();
    const user = userEvent.setup();
    await waitFor(() => expect(document.querySelector('#katalog-riwayat option')).not.toBeNull());
    await user.type(screen.getByLabelText('Kode Produk'), 'ZZZ');
    await user.click(screen.getByRole('button', { name: /Tampilkan/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Kode tidak ditemukan di katalog/);
    expect(mockPost).not.toHaveBeenCalledWith('getRiwayatKode', expect.anything());
  });

  it('panggil getRiwayatKode → total + per wadah + baris tampil, negatif merah, filter wadah, Refresh', async () => {
    baseMock();
    renderPage();
    const user = userEvent.setup();
    await waitFor(() => expect(document.querySelector('#katalog-riwayat option')).not.toBeNull());
    await user.type(screen.getByLabelText('Kode Produk'), 'k1');
    await user.click(screen.getByRole('button', { name: /Tampilkan/ }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledWith('getRiwayatKode', { kode: 'K1' }));

    expect(await screen.findByText('Total stok saat ini')).toBeInTheDocument();
    const region = screen.getByRole('region', { name: 'Tabel Riwayat Kode' });
    expect(within(region).getByText('N1')).toBeInTheDocument();
    expect(within(region).getByText('D1')).toBeInTheDocument();
    expect(within(region).getByText('-2')).toHaveClass('neg');
    expect(screen.getByText(/Wadah B · Remaja · -5/)).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Filter wadah riwayat'), 'Wadah A');
    expect(within(region).getByText('N1')).toBeInTheDocument();
    expect(within(region).queryByText('D1')).not.toBeInTheDocument();

    const callsBefore = mockPost.mock.calls.filter(c => c[0] === 'getRiwayatKode').length;
    await user.click(screen.getByRole('button', { name: /Refresh/ }));
    await waitFor(() => {
      const callsAfter = mockPost.mock.calls.filter(c => c[0] === 'getRiwayatKode').length;
      expect(callsAfter).toBe(callsBefore + 1);
      expect(mockPost).toHaveBeenLastCalledWith('getRiwayatKode', { kode: 'K1' });
    });
  });
});
