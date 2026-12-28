import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { post } from '../../api/client';
import { useApiQuery } from '../../api/hooks';
import type { MasterData, NotaItem, NotaList } from '../../api/types';
import Field from '../../components/Field';
import { EmptyState, ErrorState, LoadingRows } from '../../components/StateBlocks';
import { hariIni, intPos, pesanError, wajib } from '../../components/form';
import { useToast } from '../../components/ToastProvider';

export default function PenerimaanPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const notaQ = useApiQuery<NotaList[]>(['notaList'], 'getNotaList');
  const masterQ = useApiQuery<MasterData>(['master'], 'getMasterData');
  const wadahList = masterQ.data?.wadah ?? [];

  const [noNota, setNoNota] = useState('');
  const [items, setItems] = useState<NotaItem[]>([]);
  const [qtyVal, setQtyVal] = useState<Record<string, string>>({});
  const [wadah, setWadah] = useState('');
  const [tanggal, setTanggal] = useState(hariIni());
  const [loadingItems, setLoadingItems] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function pilihNota(value: string) {
    setNoNota(value);
    setItems([]);
    setQtyVal({});
    setError('');
    if (!value) return;
    setLoadingItems(true);
    try {
      const res = await post<NotaItem[]>('getDistribusiByNota', { noNota: value });
      setItems(res);
      const map: Record<string, string> = {};
      res.forEach(it => { map[it.kode] = String(it.qtyDist); });
      setQtyVal(map);
    } catch (e) {
      setError(pesanError(e));
    } finally {
      setLoadingItems(false);
    }
  }

  function reset() {
    setNoNota('');
    setItems([]);
    setQtyVal({});
    setWadah('');
    setTanggal(hariIni());
    setError('');
  }

  function susun() {
    const w = wajib(wadah, 'Wadah Tanam');
    if (!items.length) throw new Error('Nota belum dipilih');
    const list = items.map(it => {
      const val = intPos(qtyVal[it.kode] ?? '', 'Qty Validasi ' + it.kode);
      if (val > it.qtyDist) throw new Error(`Qty Validasi ${it.kode} tidak boleh melebihi Qty Distribusi (${it.qtyDist})`);
      return { kode: it.kode, qtyDist: it.qtyDist, qtyVal: val, idCust: it.idCust, tanggal: it.tanggal || tanggal || hariIni() };
    });
    return { noNota, wadah: w, tanggal: tanggal || hariIni(), items: list };
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const payload = susun();
      setError('');
      setBusy(true);
      await post('simpanValidasi', payload);
      toast('Validasi penerimaan disimpan.');
      reset();
      qc.invalidateQueries({ queryKey: ['notaList'] });
      qc.invalidateQueries({ queryKey: ['stok'] });
    } catch (err) {
      setError(pesanError(err));
    } finally {
      setBusy(false);
    }
  }

  const selisihTotal = items.reduce((s, it) => {
    const v = Number(qtyVal[it.kode]);
    return s + (Number.isFinite(v) ? v - it.qtyDist : 0);
  }, 0);

  return (
    <div>
      <div className="mb-4">
        <p className="micro mb-0.5">Transaksi</p>
        <h1 className="font-heading text-xl font-extrabold tracking-tight">Penerimaan</h1>
        <p className="mt-0.5 text-[11.5px] font-light text-mist">Validasi qty diterima dari nota distribusi ke wadah tanam tujuan.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,340px)_1fr]">
        <form onSubmit={submit} className="card p-4">
          <h2 className="font-heading text-[15px] font-bold">Data Penerimaan</h2>
          <div className="mt-3 space-y-3">
            <Field label="Nota Distribusi" htmlFor="terima-nota" hint="Hanya nota yang belum tervalidasi.">
              <select id="terima-nota" className="input" value={noNota} onChange={e => pilihNota(e.target.value)} disabled={busy}>
                <option value="">Pilih nota</option>
                {(notaQ.data ?? []).map(n => (
                  <option key={n.noNota} value={n.noNota}>{n.noNota} — {n.nama} ({n.totalQty} qty)</option>
                ))}
              </select>
            </Field>
            {notaQ.isError && <ErrorState message={pesanError(notaQ.error)} onRetry={() => notaQ.refetch()} />}
            <Field label="Wadah Tanam Tujuan" htmlFor="terima-wadah">
              <select id="terima-wadah" className="input" value={wadah} onChange={e => setWadah(e.target.value)} disabled={busy}>
                <option value="">Pilih wadah</option>
                {wadahList.map(w => <option key={w.wadah} value={w.wadah}>{w.wadah}</option>)}
              </select>
            </Field>
            <Field label="Tanggal Penerimaan" htmlFor="terima-tanggal">
              <input id="terima-tanggal" type="date" className="input" value={tanggal} onChange={e => setTanggal(e.target.value)} disabled={busy} />
            </Field>
          </div>
          {error && <p className="error-text mt-3" role="alert">{error}</p>}
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={reset} disabled={busy}>Reset</button>
            <button type="submit" className="btn btn-primary" disabled={busy || !noNota || !items.length}>
              <i className="fa-solid fa-check text-[11px]" /> {busy ? 'Menyimpan…' : 'Simpan Validasi'}
            </button>
          </div>
        </form>

        <section className="card flex flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
            <div>
              <p className="micro">Item Nota</p>
              <h2 className="mt-0.5 font-heading text-[15px] font-bold">{noNota || 'Belum ada nota dipilih'}</h2>
            </div>
            {items.length > 0 && (
              <span className="badge badge-neutral">Selisih: {selisihTotal}</span>
            )}
          </div>
          {loadingItems ? (
            <LoadingRows rows={3} />
          ) : !noNota ? (
            <div className="p-4"><EmptyState title="Pilih nota" text="Item distribusi dari nota akan tampil di sini." /></div>
          ) : items.length === 0 ? (
            <div className="p-4"><EmptyState title="Nota tidak memiliki item" /></div>
          ) : (
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Kode</th>
                    <th>Nama</th>
                    <th className="num">Qty Dist</th>
                    <th className="num">Qty Validasi</th>
                    <th>ID Cust</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map(it => (
                    <tr key={it.kode}>
                      <td className="font-semibold">{it.kode}</td>
                      <td>{it.nama || '—'}</td>
                      <td className="num">{it.qtyDist}</td>
                      <td className="num">
                        <input
                          aria-label={`Qty Validasi ${it.kode}`}
                          type="number"
                          min={1}
                          max={it.qtyDist}
                          className="input !w-24 !py-1 text-right text-[12.5px]"
                          value={qtyVal[it.kode] ?? ''}
                          onChange={e => setQtyVal(m => ({ ...m, [it.kode]: e.target.value }))}
                          disabled={busy}
                        />
                      </td>
                      <td>{it.idCust || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

    </div>
  );
}
