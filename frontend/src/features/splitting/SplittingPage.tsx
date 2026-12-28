import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { post } from '../../api/client';
import { isStokKurang, useApiQuery } from '../../api/hooks';
import type { KatalogItem, MasterData, SplitBatch, SplitItem } from '../../api/types';
import ConfirmModal from '../../components/ConfirmModal';
import Field from '../../components/Field';
import { EmptyState, ErrorState, LoadingRows } from '../../components/StateBlocks';
import { hariIni, intNonNeg, intPos, pesanError, wajib } from '../../components/form';
import { useToast } from '../../components/ToastProvider';

type PayloadSplit = {
  tanggal: string;
  jenisMutasi: string;
  wadah: string;
  items: SplitItem[];
  izinkanMinus?: boolean;
};

const JENIS = ['Split', 'Keiki'];

export default function SplittingPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const masterQ = useApiQuery<MasterData>(['master'], 'getMasterData');
  const katalogQ = useApiQuery<KatalogItem[]>(['katalog'], 'getKatalogList');
  const riwayatQ = useApiQuery<SplitBatch[]>(['split'], 'getRiwayatSplit');
  const wadahList = masterQ.data?.wadah ?? [];
  const katalog = katalogQ.data ?? [];

  const [editBatch, setEditBatch] = useState('');
  const [tanggal, setTanggal] = useState(hariIni());
  const [jenisMutasi, setJenisMutasi] = useState('Split');
  const [wadah, setWadah] = useState('');
  const [items, setItems] = useState<SplitItem[]>([]);
  const [iKode, setIKode] = useState('');
  const [iAwal, setIAwal] = useState('');
  const [iAkhir, setIAkhir] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [pendingMinus, setPendingMinus] = useState<{ action: string; batchId: string; payload: PayloadSplit } | null>(null);
  const [hapusBatch, setHapusBatch] = useState<SplitBatch | null>(null);

  const wadahInfo = wadahList.find(w => w.wadah === wadah);

  function resetForm() {
    setEditBatch('');
    setTanggal(hariIni());
    setJenisMutasi('Split');
    setWadah('');
    setItems([]);
    setIKode('');
    setIAwal('');
    setIAkhir('');
    setError('');
  }

  function tambahItem() {
    try {
      const kode = wajib(iKode, 'Kode').toUpperCase();
      if (!katalog.some(k => k.kode.toUpperCase() === kode)) throw new Error('Kode tidak ditemukan di katalog: ' + kode);
      const qtyAwal = intPos(iAwal, 'Qty Awal ' + kode);
      const qtyAkhir = iAkhir.trim() === '' ? 0 : intNonNeg(iAkhir, 'Qty Akhir ' + kode);
      if (qtyAkhir > qtyAwal) throw new Error('Qty Akhir ' + kode + ' tidak boleh melebihi Qty Awal');
      setItems(l => [...l, { kode, qtyAwal, qtyAkhir }]);
      setIKode('');
      setIAwal('');
      setIAkhir('');
      setError('');
    } catch (e) {
      setError(pesanError(e));
    }
  }

  function susun(): PayloadSplit {
    return {
      tanggal: tanggal || hariIni(),
      jenisMutasi: wajib(jenisMutasi, 'Jenis Mutasi'),
      wadah: wajib(wadah, 'Wadah Tanam'),
      items
    };
  }

  async function kirim(action: string, payload: PayloadSplit, batchId: string) {
    setBusy(true);
    try {
      await post(action, action === 'gantiSplit' ? { batchId, data: payload } : payload);
      qc.invalidateQueries({ queryKey: ['split'] });
      qc.invalidateQueries({ queryKey: ['stok'] });
      toast(batchId ? 'Splitting diperbarui.' : 'Splitting disimpan.');
      resetForm();
    } catch (e) {
      if (isStokKurang(e)) {
        setPendingMinus({ action, batchId, payload });
      } else {
        setError(pesanError(e));
      }
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const p = susun();
      setError('');
      await kirim(editBatch ? 'gantiSplit' : 'simpanSplit', p, editBatch);
    } catch (err) {
      setError(pesanError(err));
    }
  }

  async function konfirmasiMinus() {
    if (!pendingMinus) return;
    const { action, batchId, payload } = pendingMinus;
    setPendingMinus(null);
    await kirim(action, { ...payload, izinkanMinus: true }, batchId);
  }

  function mulaiEdit(b: SplitBatch) {
    setEditBatch(b.batchId);
    setTanggal(b.tanggal ? b.tanggal.slice(0, 10) : hariIni());
    setJenisMutasi(b.jenisMutasi || 'Split');
    setWadah(b.wadah);
    setItems(b.items.map(it => ({ kode: it.kode, qtyAwal: it.qtyAwal, qtyAkhir: it.qtyAkhir })));
    setError('');
  }

  async function konfirmasiHapus() {
    if (!hapusBatch) return;
    setBusy(true);
    try {
      await post('hapusSplit', { batchId: hapusBatch.batchId });
      qc.invalidateQueries({ queryKey: ['split'] });
      qc.invalidateQueries({ queryKey: ['stok'] });
      toast('Batch splitting dihapus.');
      if (editBatch === hapusBatch.batchId) resetForm();
      setHapusBatch(null);
    } catch (e) {
      toast(pesanError(e), 'gagal');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="mb-4">
        <p className="micro mb-0.5">Mutasi</p>
        <h1 className="font-heading text-xl font-extrabold tracking-tight">Splitting / Keiki</h1>
        <p className="mt-0.5 text-[11.5px] font-light text-mist">Pecah stok menjadi anakan baru atau pemisahan keiki dalam satu wadah.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,420px)_1fr]">
        <form onSubmit={submit} className="card p-4">
          <h2 className="font-heading text-[15px] font-bold">{editBatch ? 'Edit Batch ' + editBatch : 'Splitting Baru'}</h2>
          {editBatch && (
            <p className="mt-1 text-[11.5px] font-medium text-royal">Mengubah batch {editBatch}. <button type="button" className="link-btn" onClick={resetForm}>Batalkan edit</button></p>
          )}
          <div className="mt-3 space-y-3">
            <Field label="Tanggal" htmlFor="split-tanggal">
              <input id="split-tanggal" type="date" className="input" value={tanggal} onChange={e => setTanggal(e.target.value)} disabled={busy} />
            </Field>
            <Field label="Jenis Mutasi" htmlFor="split-jenis">
              <select id="split-jenis" className="input" value={jenisMutasi} onChange={e => setJenisMutasi(e.target.value)} disabled={busy}>
                {JENIS.map(j => <option key={j} value={j}>{j}</option>)}
              </select>
            </Field>
            <Field label="Wadah Tanam" htmlFor="split-wadah" hint={wadahInfo ? 'Fase: ' + wadahInfo.fase + ' · Pot: ' + wadahInfo.pot + ' · Media: ' + wadahInfo.media : undefined}>
              <select id="split-wadah" className="input" value={wadah} onChange={e => setWadah(e.target.value)} disabled={busy}>
                <option value="">Pilih wadah</option>
                {wadahList.map(w => <option key={w.wadah} value={w.wadah}>{w.wadah}</option>)}
              </select>
            </Field>
          </div>

          <div className="mt-4 rounded-lg border border-line bg-canvas/50 p-3">
            <p className="micro mb-2">Tambah Item</p>
            <div className="grid gap-2 sm:grid-cols-[1fr_84px_84px]">
              <Field label="Kode" htmlFor="split-kode">
                <input id="split-kode" list="katalog-split" className="input" value={iKode} onChange={e => setIKode(e.target.value)} placeholder="cth: K1" />
                <datalist id="katalog-split">
                  {katalog.map(k => <option key={k.kode} value={k.kode}>{k.nama}</option>)}
                </datalist>
              </Field>
              <Field label="Qty Awal" htmlFor="split-awal">
                <input id="split-awal" type="number" min={1} className="input" value={iAwal} onChange={e => setIAwal(e.target.value)} inputMode="numeric" />
              </Field>
              <Field label="Qty Akhir" htmlFor="split-akhir" hint="Kosong = 0">
                <input id="split-akhir" type="number" min={0} className="input" value={iAkhir} onChange={e => setIAkhir(e.target.value)} inputMode="numeric" />
              </Field>
            </div>
            <button type="button" className="btn btn-outline btn-sm mt-2 w-full" onClick={tambahItem} disabled={busy}>
              <i className="fa-solid fa-plus text-[11px]" /> Tambah Item
            </button>
          </div>

          {error && <p className="error-text mt-3" role="alert">{error}</p>}

          {items.length > 0 && (
            <div className="tbl-wrap mt-3">
              <table className="tbl">
                <thead><tr><th>Kode</th><th className="num">Qty Awal</th><th className="num">Qty Akhir</th><th /></tr></thead>
                <tbody>
                  {items.map((it, idx) => (
                    <tr key={it.kode + '-' + idx}>
                      <td className="font-semibold">{it.kode}</td>
                      <td className="num">{it.qtyAwal}</td>
                      <td className="num">{it.qtyAkhir}</td>
                      <td className="text-right">
                        <button type="button" className="btn btn-ghost btn-xs text-red-600" aria-label={`Hapus item ${it.kode}`} onClick={() => setItems(l => l.filter((_, i) => i !== idx))}>Hapus</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={resetForm} disabled={busy}>Reset</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              <i className="fa-solid fa-check text-[11px]" /> {busy ? 'Menyimpan…' : editBatch ? 'Simpan Perubahan' : 'Simpan Splitting'}
            </button>
          </div>
        </form>

        <section aria-label="Riwayat Splitting">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-heading text-[15px] font-bold">Riwayat Batch</h2>
            <span className="text-[11.5px] text-mist">{(riwayatQ.data ?? []).length} batch</span>
          </div>
          {riwayatQ.isLoading ? (
            <div className="card"><LoadingRows rows={4} /></div>
          ) : riwayatQ.isError ? (
            <ErrorState message={pesanError(riwayatQ.error)} onRetry={() => riwayatQ.refetch()} />
          ) : (riwayatQ.data ?? []).length === 0 ? (
            <EmptyState title="Belum ada splitting" text="Batch splitting atau keiki akan tampil di sini." />
          ) : (
            <div className="space-y-3">
              {(riwayatQ.data ?? []).map(b => (
                <article key={b.batchId} className="card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-heading text-[13px] font-bold">
                        {b.batchId}
                        <span className={'badge ml-2 ' + (b.jenisMutasi === 'Keiki' ? 'badge-warning' : 'badge-success')}>{b.jenisMutasi}</span>
                      </p>
                      <p className="text-[11px] font-light text-mist">
                        {b.tanggal ? b.tanggal.slice(0, 10) : '—'} · {b.wadah} · total qty awal {b.totalQtyAwal}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <button type="button" className="btn btn-outline btn-xs" aria-label={`Edit batch ${b.batchId}`} onClick={() => mulaiEdit(b)}>Edit</button>
                      <button type="button" className="btn btn-ghost btn-xs text-red-600" aria-label={`Hapus batch ${b.batchId}`} onClick={() => setHapusBatch(b)}>Hapus</button>
                    </div>
                  </div>
                  <div className="tbl-wrap mt-2">
                    <table className="tbl">
                      <thead><tr><th>Kode</th><th className="num">Qty Awal</th><th className="num">Qty Akhir</th></tr></thead>
                      <tbody>
                        {b.items.map(it => (
                          <tr key={it.kode}>
                            <td className="font-semibold">{it.kode}</td>
                            <td className="num">{it.qtyAwal}</td>
                            <td className="num">{it.qtyAkhir}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      <ConfirmModal
        open={!!pendingMinus}
        title="Stok Tidak Cukup"
        tone="primary"
        confirmLabel="Lanjutkan Simpan"
        cancelLabel="Batal"
        busy={busy}
        message={pendingMinus ? <>Server menolak karena stok kurang untuk <strong>{pendingMinus.payload.items.map(i => i.kode + ' x' + i.qtyAwal).join(', ')}</strong>. Tetap simpan dan izinkan stok minus?</> : null}
        onConfirm={konfirmasiMinus}
        onCancel={() => setPendingMinus(null)}
      />

      <ConfirmModal
        open={!!hapusBatch}
        title="Hapus Batch Splitting"
        message={hapusBatch ? `Hapus seluruh item batch ${hapusBatch.batchId}? Stok akan dihitung ulang.` : ''}
        confirmLabel="Hapus"
        busy={busy}
        onConfirm={konfirmasiHapus}
        onCancel={() => setHapusBatch(null)}
      />
    </div>
  );
}
