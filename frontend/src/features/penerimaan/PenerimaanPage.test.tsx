import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import PenerimaanPage from './PenerimaanPage';
import { ToastProvider } from '../../components/ToastProvider';
import { post } from '../../api/client';

vi.mock('../../api/client', () => ({
  post: vi.fn(),
  ApiError: class ApiError extends Error { code = ''; }
}));
const mockPost = vi.mocked(post);

function baseMock() {
  mockPost.mockImplementation(async (action: string) => {
    if (action === 'getNotaList') return [{ noNota: 'NOTA-1', nama: 'Budidaya GH 1', tanggal: '2026-01-02T00:00:00.000Z', totalQty: 8 }];
    if (action === 'getMasterData') return { fase: ['Seedling'], pot: [], media: [], wadah: [{ wadah: 'Wadah A', pot: 'Pot A', media: 'Pakis', fase: 'Seedling' }] };
    if (action === 'getDistribusiByNota') return [
      { tanggal: '2026-01-02T00:00:00.000Z', noNota: 'NOTA-1', idCust: 'KGH01', nama: 'Budidaya GH 1', kode: 'K1', qtyDist: 5 },
      { tanggal: '2026-01-02T00:00:00.000Z', noNota: 'NOTA-1', idCust: 'KGH01', nama: 'Budidaya GH 1', kode: 'K2', qtyDist: 3 }
    ];
    return { ok: true };
  });
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <PenerimaanPage />
      </ToastProvider>
    </QueryClientProvider>
  );
}

afterEach(() => vi.clearAllMocks());

describe('PenerimaanPage', () => {
  it('pilih nota memanggil getDistribusiByNota dan render 2 item', async () => {
    baseMock();
    renderPage();
    await screen.findByRole('option', { name: /NOTA-1/ });
    const user = userEvent.setup();
    await user.selectOptions(screen.getByLabelText('Nota Distribusi'), 'NOTA-1');
    await waitFor(() => expect(mockPost).toHaveBeenCalledWith('getDistribusiByNota', { noNota: 'NOTA-1' }));
    expect(await screen.findByLabelText('Qty Validasi K1')).toHaveValue(5);
    expect(screen.getByLabelText('Qty Validasi K2')).toHaveValue(3);
  });

  it('qtyVal > qtyDist diblokir klien', async () => {
    baseMock();
    renderPage();
    await screen.findByRole('option', { name: /NOTA-1/ });
    const user = userEvent.setup();
    await user.selectOptions(screen.getByLabelText('Nota Distribusi'), 'NOTA-1');
    const k1 = await screen.findByLabelText('Qty Validasi K1');
    await user.clear(k1);
    await user.type(k1, '9');
    await screen.findByRole('option', { name: 'Wadah A' });
    await user.selectOptions(screen.getByLabelText('Wadah Tanam Tujuan'), 'Wadah A');
    await user.click(screen.getByRole('button', { name: /Simpan Validasi/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Qty Validasi K1 tidak boleh melebihi/);
    expect(mockPost).not.toHaveBeenCalledWith('simpanValidasi', expect.anything());
  });

  it('submit valid mengirim simpanValidasi lalu memuat ulang getNotaList', async () => {
    baseMock();
    renderPage();
    await screen.findByRole('option', { name: /NOTA-1/ });
    const user = userEvent.setup();
    await user.selectOptions(screen.getByLabelText('Nota Distribusi'), 'NOTA-1');
    const k2 = await screen.findByLabelText('Qty Validasi K2');
    await user.clear(k2);
    await user.type(k2, '2');
    await screen.findByRole('option', { name: 'Wadah A' });
    await user.selectOptions(screen.getByLabelText('Wadah Tanam Tujuan'), 'Wadah A');
    await user.click(screen.getByRole('button', { name: /Simpan Validasi/ }));
    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith(
        'simpanValidasi',
        expect.objectContaining({
          noNota: 'NOTA-1',
          wadah: 'Wadah A',
          items: [
            expect.objectContaining({ kode: 'K1', qtyDist: 5, qtyVal: 5, idCust: 'KGH01' }),
            expect.objectContaining({ kode: 'K2', qtyDist: 3, qtyVal: 2, idCust: 'KGH01' })
          ]
        })
      );
    });
    await waitFor(() => {
      const calls = mockPost.mock.calls.filter(c => c[0] === 'getNotaList');
      expect(calls.length).toBeGreaterThanOrEqual(2);
    });
  });
});
