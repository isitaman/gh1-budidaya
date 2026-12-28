import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import MonitoringPage from './MonitoringPage';
import { ToastProvider } from '../../components/ToastProvider';
import { post } from '../../api/client';

vi.mock('../../api/client', () => ({
  post: vi.fn(),
  ApiError: class ApiError extends Error { code = ''; }
}));
const mockPost = vi.mocked(post);

const rows = [
  ['K1', 'Anggrek 1', 'Wadah A', 'Seedling', '2026-01-02T00:00:00.000Z', 10, 3, 7, 'Dendrobium', 'KP1', 'Spesies'],
  ['K2', 'Anggrek 2', 'Wadah B', 'Remaja', '2026-01-03T00:00:00.000Z', 2, 6, -4, 'Phalaenopsis', '', 'Hybrid']
];

function mockApi() {
  mockPost.mockImplementation(async (action: string) => {
    if (action === 'getStokData') return rows;
    return { ok: true };
  });
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <MonitoringPage />
      </ToastProvider>
    </QueryClientProvider>
  );
}

afterEach(() => vi.clearAllMocks());

describe('MonitoringPage', () => {
  it('menampilkan baris stok, menandai sisa negatif, filter wadah', async () => {
    mockApi();
    renderPage();
    expect(await screen.findByText('Anggrek 1')).toBeInTheDocument();
    expect(screen.getByText('Anggrek 2')).toBeInTheDocument();
    const neg = screen.getByText('-4');
    expect(neg).toHaveClass('neg');

    const user = userEvent.setup();
    await user.selectOptions(screen.getByLabelText('Filter wadah'), 'Wadah A');
    expect(screen.getByText('Anggrek 1')).toBeInTheDocument();
    expect(screen.queryByText('Anggrek 2')).not.toBeInTheDocument();
  });

  it('Refresh Stok memanggil updateRingkasanStok lalu memuat ulang getStokData', async () => {
    mockApi();
    renderPage();
    await screen.findByText('Anggrek 1');
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Refresh Stok/ }));
    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith('updateRingkasanStok', {});
    });
    await waitFor(() => {
      const calls = mockPost.mock.calls.filter(c => c[0] === 'getStokData');
      expect(calls.length).toBeGreaterThanOrEqual(2);
    });
    expect(within(screen.getByRole('button', { name: /Refresh Stok/ })).getByText(/Refresh Stok/)).toBeInTheDocument();
  });
});
