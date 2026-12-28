import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { post } from '../../api/client';
import { useApiQuery } from '../../api/hooks';
import type { StokRow } from '../../api/types';
import DataTable, { type Column } from '../../components/DataTable';
import { pesanError } from '../../components/form';
import { useToast } from '../../components/ToastProvider';

const unik = (rows: StokRow[], idx: number) => Array.from(new Set(rows.map(r => r[idx]).filter(Boolean))).sort();

export default function MonitoringPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useApiQuery<StokRow[]>(['stok'], 'getStokData');
  const [fWadah, setFWadah] = useState('');
  const [fFase, setFFase] = useState('');
  const [fGenus, setFGenus] = useState('');
  const [fPersamaan, setFPersamaan] = useState('');
  const [fJenis, setFJenis] = useState('');

  const refresh = useMutation({
    mutationFn: () => post('updateRingkasanStok', {}),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['stok'] });
      toast('Ringkasan stok diperbarui.');
    },
    onError: e => toast(pesanError(e), 'gagal')
  });

  const rows = q.data ?? [];
  const filtered = useMemo(
    () =>
      rows.filter(
        r =>
          (!fWadah || r[2] === fWadah) &&
          (!fFase || r[3] === fFase) &&
          (!fGenus || r[8] === fGenus) &&
          (!fPersamaan || r[9] === fPersamaan) &&
          (!fJenis || r[10] === fJenis)
      ),
    [rows, fWadah, fFase, fGenus, fPersamaan, fJenis]
  );

  const columns: Column<StokRow>[] = [
    { key: '0', label: 'Kode', render: r => <span className="font-semibold">{r[0]}</span> },
    { key: '1', label: 'Nama Produk', render: r => r[1] || <span className="text-mist">—</span> },
    { key: '2', label: 'Wadah Tanam', render: r => r[2] },
    { key: '3', label: 'Fase', render: r => (r[3] ? <span className="badge badge-neutral">{r[3]}</span> : <span className="text-mist">—</span>) },
    { key: '4', label: 'Tgl Validasi', render: r => <span className="text-[11.5px] text-mist">{r[4] ? r[4].slice(0, 10) : '—'}</span> },
    { key: '5', label: 'Masuk', align: 'right', render: r => r[5] },
    { key: '6', label: 'Keluar', align: 'right', render: r => r[6] },
    { key: '7', label: 'Sisa', align: 'right', render: r => <span className={r[7] < 0 ? 'neg' : 'pos'}>{r[7]}</span> }
  ];

  const totalSisa = filtered.reduce((s, r) => s + r[7], 0);
  const negatif = filtered.filter(r => r[7] < 0).length;
  const selectCls = 'input !w-auto !py-1.5 text-[12px]';

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="micro mb-0.5">Monitoring</p>
          <h1 className="font-heading text-xl font-extrabold tracking-tight">Monitoring Stok</h1>
          <p className="mt-0.5 text-[11.5px] font-light text-mist">
            {filtered.length} baris stok · total sisa {totalSisa} · {negatif} baris minus
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => refresh.mutate()} disabled={refresh.isPending || q.isFetching}>
          <i className="fa-solid fa-rotate-right text-[11px]" /> {refresh.isPending ? 'Memperbarui…' : 'Refresh Stok'}
        </button>
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
          <select aria-label="Filter wadah" className={selectCls} value={fWadah} onChange={e => setFWadah(e.target.value)}>
            <option value="">Semua wadah</option>
            {unik(rows, 2).map(x => <option key={x} value={x}>{x}</option>)}
          </select>
          <select aria-label="Filter fase" className={selectCls} value={fFase} onChange={e => setFFase(e.target.value)}>
            <option value="">Semua fase</option>
            {unik(rows, 3).map(x => <option key={x} value={x}>{x}</option>)}
          </select>
          <select aria-label="Filter genus" className={selectCls} value={fGenus} onChange={e => setFGenus(e.target.value)}>
            <option value="">Semua genus</option>
            {unik(rows, 8).map(x => <option key={x} value={x}>{x}</option>)}
          </select>
          <select aria-label="Filter kode persamaan" className={selectCls} value={fPersamaan} onChange={e => setFPersamaan(e.target.value)}>
            <option value="">Semua kode persamaan</option>
            {unik(rows, 9).map(x => <option key={x} value={x}>{x}</option>)}
          </select>
          <select aria-label="Filter jenis" className={selectCls} value={fJenis} onChange={e => setFJenis(e.target.value)}>
            <option value="">Semua jenis</option>
            {unik(rows, 10).map(x => <option key={x} value={x}>{x}</option>)}
          </select>
        </div>
        <DataTable
          columns={columns}
          rows={filtered}
          rowKey={r => r[0] + '|' + r[2]}
          loading={q.isLoading}
          error={q.isError ? pesanError(q.error) : undefined}
          onRetry={() => q.refetch()}
          searchPlaceholder="Cari kode, nama, wadah…"
          emptyTitle="Belum ada stok"
          emptyText="Stok muncul setelah penerimaan atau mutasi pertama."
          pageSize={15}
        />
      </div>
    </div>
  );
}
