import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { post } from '../../api/client';
import { isStokKurang, useApiQuery } from '../../api/hooks';
import type { KatalogItem, MasterData, PerpindahanBatch, PerpindahanItem, StokRow } from '../../api/types';
import ConfirmModal from '../../components/ConfirmModal';
import DataTable, { type Column } from '../../components/DataTable';
import Field from '../../components/Field';
import Modal from '../../components/Modal';
import { EmptyState, ErrorState, LoadingRows } from '../../components/StateBlocks';
import { hariIni, intPos, pesanError, wajib } from '../../components/form';
import { useToast } from '../../components/ToastProvider';

type PayloadPerpindahan = {
  tanggal: string;
  wadahAsal: string;
  wadahTujuan: string;
  items: PerpindahanItem[];
  izinkanMinus?: boolean;
};

export default function PerpindahanPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const masterQ = useApiQuery<MasterData>(['master'], 'getMasterData');
  const katalogQ = useApiQuery<KatalogItem[]>(['katalog'], 'getKatalogList');
  const riwayatQ = useApiQuery<PerpindahanBatch[]>(['perpindahan'], 'getRiwayatPerpindahan');
  const wadahList = masterQ.data?.wadah ?? [];
  const katalog = katalogQ.data ?? [];

  const [editBatch, setEditBatch] = useState('');
  const [tanggal, setTanggal] = useState(hariIni());
  const [wadahAsal, setWadahAsal] = useState('');
  const [wadahTujuan, setWadahTujuan] = useState('');
  const [items, setItems] = useState<PerpindahanItem[]>([]);
  const [iKode, setIKode] = useState('');
  const [iQty, setIQty] = useState('');
  const [iCatatan, setICatatan] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [pendingMinus, setPendingMinus] = useState<{ action: string; batchId: string; payload: PayloadPerpindahan } | null>(null);
  const [hapusBatch, setHapusBatch] = useState<PerpindahanBatch | null>(null);
  const [hapusItem, setHapusItem] = useState<{ batchId: string; kode: string } | null>(null);
  const [lihatStok, setLihatStok] = useState<{ batchId: string; wadahAsal: string } | null>(null);

  const stokQ = useApiQuery<StokRow[]>(['stok'], 'getStokData', {}, !!lihatStok);
  const stokAsal = useMemo(
    () => (stokQ.data ?? []).filter(r => lihatStok && r[2] === lihatStok.wadahAsal),
    [stokQ.data, lihatStok]
  );

  const asalInfo = wadahList.find(w => w.wadah === wadahAsal);
  const tujuanInfo = wadahList.find(w => w.wadah === wadahTujuan);

  function resetForm() {
    setEditBatch('');
    setTanggal(hariIni());
    setWadahAsal('');
    setWadahTujuan('');
    setItems([]);
    setIKode('');
    setIQty('');
    setICatatan('');
    setError('');
  }

  function tambahItem() {
    try {
      const kode = wajib(iKode, 'Kode').toUpperCase();
      if (!katalog.some(k => k.kode.toUpperCase() === kode)) throw new Error('Kode tidak ditemukan di katalog: ' + kode);
      const qty = intPos(iQty, 'Qty ' + kode);
      setItems(l => [...l, { kode, qty, catatan: iCatatan.trim() }]);
      setIKode('');
      setIQty('');
      setICatatan('');
      setError('');
    } catch (e) {
      setError(pesanError(e));
    }
  }

  function susun(): PayloadPerpindahan {
    const asal = wajib(wadahAsal, 'Wadah Asal');
    const tujuan = wajib(wadahTujuan, 'Wadah Tujuan');
    if (asal.trim().toLowerCase() === tujuan.trim().toLowerCase()) throw new Error('Wadah asal dan tujuan harus berbeda');
    if (!items.length) throw new Error('Minimal satu item perpindahan');
    return { tanggal: tanggal || hariIni(), wadahAsal: asal, wadahTujuan: tujuan, items };
  }

  async function kirim(action: string, payload: PayloadPerpindahan, batchId: string) {
    setBusy(true);
    try {
      await post(action, action === 'gantiPerpindahan' ? { batchId, data: payload } : payload);
      qc.invalidateQueries({ queryKey: ['perpindahan'] });
      qc.invalidateQueries({ queryKey: ['stok'] });
      toast(batchId ? 'Perpindahan diperbarui.' : 'Perpindahan disimpan.');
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
      await kirim(editBatch ? 'gantiPerpindahan' : 'simpanPerpindahan', p, editBatch);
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

  function mulaiEdit(b: PerpindahanBatch) {
    setEditBatch(b.batchId);
    setTanggal(b.tanggal ? b.tanggal.slice(0, 10) : hariIni());
    setWadahAsal(b.wadahAsal);
    setWadahTujuan(b.wadahTujuan);
    setItems(b.items.map(it => ({ kode: it.kode, qty: it.qty, catatan: it.catatan || '' })));
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function konfirmasiHapusBatch() {
    if (!hapusBatch) return;
    setBusy(true);
    try {
      await post('hapusPerpindahan', { batchId: hapusBatch.batchId });
      qc.invalidateQueries({ queryKey: ['perpindahan'] });
      qc.invalidateQueries({ queryKey: ['stok'] });
      toast('Batch perpindahan dihapus.');
      setHapusBatch(null);
      if (editBatch === hapusBatch.batchId) resetForm();
    } catch (e) {
      toast(pesanError(e), 'gagal');
    } finally {
      setBusy(false);
    }
  }

  async function konfirmasiHapusItem() {
    if (!hapusItem) return;
    setBusy(true);
    try {
      await post('hapusPerpindahanBaris', { batchId: hapusItem.batchId, kode: hapusItem.kode });
      qc.invalidateQueries({ queryKey: ['perpindahan'] });
      qc.invalidateQueries({ queryKey: ['stok'] });
      toast('Item perpindahan dihapus.');
      setHapusItem(null);
    } catch (e) {
      toast(pesanError(e), 'gagal');
    } finally {
      setBusy(false);
    }
  }

  const stokCols: Column<StokRow>[] = [
    { key: '0', label: 'Kode', render: r => <span className="font-semibold">{r[0]}</span> },
    { key: '1', label: 'Nama Produk', render: r => r[1] },
    { key: '2', label: 'Wadah Tanam', render: r => r[2] },
    { key: '3', label: 'Fase', render: r => r[3] },
    { key: '5', label: 'Masuk', align: 'right', render: r => r[5] },
    { key: '6', label: 'Keluar', align: 'right', render: r => r[6] },
    { key: '7', label: 'Sisa', align: 'right', render: r => <span className={r[7] < 0 ? 'neg' : 'pos'}>{r[7]}</span> }
  ];

  return (
    <div>
      <div className="mb-4">
        <p className="micro mb-0.5">Mutasi</p>
        <h1 className="font-heading text-xl font-extrabold tracking-tight">Perpindahan</h1>
        <p className="mt-0.5 text-[11.5px] font-light text-mist">Pindahkan stok antar wadah tanam dengan catatan dan riwayat batch.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,420px)_1fr]">
        <form onSubmit={submit} className="card p-4">
          <h2 className="font-heading text-[15px] font-bold">{editBatch ? 'Edit Batch ' + editBatch : 'Perpindahan Baru'}</h2>
          {editBatch && (
            <p className="mt-1 text-[11.5px] font-medium text-royal">Mengubah batch {editBatch}. <button type="button" className="link-btn" onClick={resetForm}>Batalkan edit</button></p>
          )}
          <div className="mt-3 space-y-3">
            <Field label="Tanggal" htmlFor="pindah-tanggal">
              <input id="pindah-tanggal" type="date" className="input" value={tanggal} onChange={e => setTanggal(e.target.value)} disabled={busy} />
            </Field>
            <Field
              label="Wadah Asal"
              htmlFor="pindah-asal"
              hint={asalInfo ? 'Fase: ' + asalInfo.fase + ' · Pot: ' + asalInfo.pot + ' · Media: ' + asalInfo.media : undefined}
            >
              <select id="pindah-asal" className="input" value={wadahAsal} onChange={e => setWadahAsal(e.target.value)} disabled={busy}>
                <option value="">Pilih wadah asal</option>
                {wadahList.map(w => <option key={w.wadah} value={w.wadah}>{w.wadah}</option>)}
              </select>
            </Field>
            <Field
              label="Wadah Tujuan"
              htmlFor="pindah-tujuan"
              hint={tujuanInfo ? 'Fase: ' + tujuanInfo.fase + ' · Pot: ' + tujuanInfo.pot + ' · Media: ' + tujuanInfo.media : undefined}
            >
              <select id="pindah-tujuan" className="input" value={wadahTujuan} onChange={e => setWadahTujuan(e.target.value)} disabled={busy}>
                <option value="">Pilih wadah tujuan</option>
                {wadahList.map(w => <option key={w.wadah} value={w.wadah}>{w.wadah}</option>)}
              </select>
            </Field>
          </div>

          <div className="mt-4 rounded-lg border border-line bg-canvas/50 p-3">
            <p className="micro mb-2">Tambah Item</p>
            <div className="grid gap-2 sm:grid-cols-[1fr_84px]">
              <Field label="Kode" htmlFor="pindah-kode">
                <input id="pindah-kode" list="katalog-pindah" className="input" value={iKode} onChange={e => setIKode(e.target.value)} placeholder="cth: K1" />
                <datalist id="katalog-pindah">
                  {katalog.map(k => <option key={k.kode} value={k.kode}>{k.nama}</option>)}
                </datalist>
              </Field>
              <Field label="Qty" htmlFor="pindah-qty">
                <input id="pindah-qty" type="number" min={0} className="input" value={iQty} onChange={e => setIQty(e.target.value)} inputMode="numeric" />
              </Field>
            </div>
            <Field label="Catatan" htmlFor="pindah-catatan" className="mt-2">
              <input id="pindah-catatan" className="input" value={iCatatan} onChange={e => setICatatan(e.target.value)} placeholder="opsional" />
            </Field>
            <button type="button" className="btn btn-outline btn-sm mt-2 w-full" onClick={tambahItem} disabled={busy}>
              <i className="fa-solid fa-plus text-[11px]" /> Tambah Item
            </button>
          </div>

          {error && <p className="error-text mt-3" role="alert">{error}</p>}

          {items.length === 0 ? (
            <p className="mt-3 text-[11.5px] font-light text-mist">Belum ada item. Tambahkan minimal satu kode.</p>
          ) : (
            <div className="tbl-wrap mt-3">
              <table className="tbl">
                <thead><tr><th>Kode</th><th className="num">Qty</th><th>Catatan</th><th /></tr></thead>
                <tbody>
                  {items.map((it, idx) => (
                    <tr key={it.kode + '-' + idx}>
                      <td className="font-semibold">{it.kode}</td>
                      <td className="num">{it.qty}</td>
                      <td className="text-[11.5px] text-mist">{it.catatan || '—'}</td>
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
              <i className="fa-solid fa-check text-[11px]" /> {busy ? 'Menyimpan…' : editBatch ? 'Simpan Perubahan' : 'Simpan Perpindahan'}
            </button>
          </div>
        </form>

        <section aria-label="Riwayat Perpindahan">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-heading text-[15px] font-bold">Riwayat Batch</h2>
            <span className="text-[11.5px] text-mist">{(riwayatQ.data ?? []).length} batch</span>
          </div>
          {riwayatQ.isLoading ? (
            <div className="card"><LoadingRows rows={4} /></div>
          ) : riwayatQ.isError ? (
            <ErrorState message={pesanError(riwayatQ.error)} onRetry={() => riwayatQ.refetch()} />
          ) : (riwayatQ.data ?? []).length === 0 ? (
            <EmptyState title="Belum ada perpindahan" text="Batch yang disimpan akan tampil di sini." />
          ) : (
            <div className="space-y-3">
              {(riwayatQ.data ?? []).map(b => (
                <article key={b.batchId} className="card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-heading text-[13px] font-bold">{b.batchId}</p>
                      <p className="text-[11px] font-light text-mist">
                        {b.tanggal ? b.tanggal.slice(0, 10) : '—'} · {b.wadahAsal} → {b.wadahTujuan} · total qty {b.totalQty}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <button type="button" className="btn btn-outline btn-xs" aria-label={`Lihat stok wadah asal ${b.batchId}`} onClick={() => setLihatStok({ batchId: b.batchId, wadahAsal: b.wadahAsal })}>Stok Wadah Asal</button>
                      <button type="button" className="btn btn-outline btn-xs" aria-label={`Edit batch ${b.batchId}`} onClick={() => mulaiEdit(b)}>Edit</button>
                      <button type="button" className="btn btn-ghost btn-xs text-red-600" aria-label={`Hapus batch ${b.batchId}`} onClick={() => setHapusBatch(b)}>Hapus</button>
                    </div>
                  </div>
                  <div className="tbl-wrap mt-2">
                    <table className="tbl">
                      <thead><tr><th>Kode</th><th className="num">Qty</th><th>Catatan</th><th /></tr></thead>
                      <tbody>
                        {b.items.map(it => (
                          <tr key={it.kode}>
                            <td className="font-semibold">{it.kode}</td>
                            <td className="num">{it.qty}</td>
                            <td className="text-[11.5px] text-mist">{it.catatan || '—'}</td>
                            <td className="text-right">
                              <button
                                type="button"
                                className="btn btn-ghost btn-xs text-red-600"
                                aria-label={`Hapus item ${it.kode} pada ${b.batchId}`}
                                onClick={() => setHapusItem({ batchId: b.batchId, kode: it.kode })}
                              >
                                Hapus item
                              </button>
                            </td>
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
        message={pendingMinus ? <>Server menolak karena stok wadah asal kurang untuk <strong>{pendingMinus.payload.items.map(i => i.kode + ' x' + i.qty).join(', ')}</strong>. Tetap simpan dan izinkan stok minus?</> : null}
        onConfirm={konfirmasiMinus}
        onCancel={() => setPendingMinus(null)}
      />

      <ConfirmModal
        open={!!hapusBatch}
        title="Hapus Batch Perpindahan"
        message={hapusBatch ? `Hapus seluruh item batch ${hapusBatch.batchId}? Stok akan dihitung ulang.` : ''}
        confirmLabel="Hapus"
        busy={busy}
        onConfirm={konfirmasiHapusBatch}
        onCancel={() => setHapusBatch(null)}
      />

      <ConfirmModal
        open={!!hapusItem}
        title="Hapus Item Perpindahan"
        message={hapusItem ? `Hapus item ${hapusItem.kode} dari batch ${hapusItem.batchId}? Sisa batch tetap tersimpan.` : ''}
        confirmLabel="Hapus Item"
        busy={busy}
        onConfirm={konfirmasiHapusItem}
        onCancel={() => setHapusItem(null)}
      />

      <Modal open={!!lihatStok} title={lihatStok ? 'Stok ' + lihatStok.wadahAsal : 'Stok'} subtitle={lihatStok ? 'Batch ' + lihatStok.batchId : ''} onClose={() => setLihatStok(null)} width="max-w-3xl">
        <DataTable
          columns={stokCols}
          rows={stokAsal}
          rowKey={r => r[0] + '|' + r[2]}
          loading={stokQ.isLoading}
          error={stokQ.isError ? pesanError(stokQ.error) : undefined}
          onRetry={() => stokQ.refetch()}
          searchPlaceholder="Cari kode atau nama produk…"
          emptyTitle="Tidak ada stok di wadah asal"
          pageSize={10}
        />
      </Modal>
    </div>
  );
}
