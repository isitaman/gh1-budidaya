import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { post } from '../../api/client';
import { isStokKurang, useApiQuery } from '../../api/hooks';
import type { KatalogItem, MasterData, StokKeluarRow } from '../../api/types';
import ConfirmModal from '../../components/ConfirmModal';
import DataTable, { type Column } from '../../components/DataTable';
import Field from '../../components/Field';
import Modal from '../../components/Modal';
import { hariIni, intPos, pesanError, wajib } from '../../components/form';
import { useToast } from '../../components/ToastProvider';

type ItemKeluar = { kode: string; qty: number; catatan: string };

export default function StokKeluarPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const masterQ = useApiQuery<MasterData>(['master'], 'getMasterData');
  const katalogQ = useApiQuery<KatalogItem[]>(['katalog'], 'getKatalogList');
  const riwayatQ = useApiQuery<StokKeluarRow[]>(['stokkeluar'], 'getRiwayatStokKeluar');
  const wadahList = masterQ.data?.wadah ?? [];
  const katalog = katalogQ.data ?? [];

  const [tanggal, setTanggal] = useState(hariIni());
  const [mutasi, setMutasi] = useState('');
  const [wadah, setWadah] = useState('');
  const [items, setItems] = useState<ItemKeluar[]>([]);
  const [iKode, setIKode] = useState('');
  const [iQty, setIQty] = useState('');
  const [iCatatan, setICatatan] = useState('');
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const [fWadah, setFWadah] = useState('');
  const [fMutasi, setFMutasi] = useState('');
  const [edit, setEdit] = useState<StokKeluarRow | null>(null);
  const [eQty, setEQty] = useState('');
  const [eCatatan, setECatatan] = useState('');
  const [eError, setEError] = useState('');
  const [hapus, setHapus] = useState<StokKeluarRow | null>(null);
  const [pendingMinus, setPendingMinus] = useState<
    | { kind: 'simpan'; payload: Record<string, unknown> }
    | { kind: 'ubah'; row: StokKeluarRow; qty: number; catatan: string }
    | null
  >(null);

  const riwayat = riwayatQ.data ?? [];
  const mutasiUnik = useMemo(() => Array.from(new Set(riwayat.map(r => r.mutasi).filter(Boolean))).sort(), [riwayat]);
  const filtered = useMemo(
    () => riwayat.filter(r => (!fWadah || r.wadah === fWadah) && (!fMutasi || r.mutasi === fMutasi)),
    [riwayat, fWadah, fMutasi]
  );

  function resetForm() {
    setTanggal(hariIni());
    setMutasi('');
    setWadah('');
    setItems([]);
    setIKode('');
    setIQty('');
    setICatatan('');
    setFormError('');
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
      setFormError('');
    } catch (e) {
      setFormError(pesanError(e));
    }
  }

  async function simpan(payload: Record<string, unknown>) {
    setBusy(true);
    try {
      await post('simpanStokKeluar', payload);
      qc.invalidateQueries({ queryKey: ['stokkeluar'] });
      qc.invalidateQueries({ queryKey: ['stok'] });
      toast('Stok keluar disimpan.');
      resetForm();
    } catch (e) {
      if (isStokKurang(e)) setPendingMinus({ kind: 'simpan', payload });
      else setFormError(pesanError(e));
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const payload = {
        tanggal: tanggal || hariIni(),
        mutasi: wajib(mutasi, 'Mutasi Keluar'),
        wadah: wajib(wadah, 'Wadah Tanam'),
        items
      };
      if (!items.length) throw new Error('Minimal satu item stok keluar');
      setFormError('');
      await simpan(payload);
    } catch (err) {
      setFormError(pesanError(err));
    }
  }

  async function simpanUbah(row: StokKeluarRow, qty: number, catatan: string, izinkanMinus = false) {
    setBusy(true);
    setEError('');
    try {
      await post('ubahStokKeluar', {
        rowIndex: row.rowIndex,
        data: { qty, catatan, lama: { kode: row.kode, wadah: row.wadah, noRef: row.noRef }, ...(izinkanMinus ? { izinkanMinus: true } : {}) }
      });
      qc.invalidateQueries({ queryKey: ['stokkeluar'] });
      qc.invalidateQueries({ queryKey: ['stok'] });
      toast('Stok keluar diperbarui.');
      setEdit(null);
    } catch (e) {
      if (isStokKurang(e)) {
        setPendingMinus({ kind: 'ubah', row, qty, catatan });
      } else if (e && typeof e === 'object' && (e as { code?: string }).code === 'DATA_BERUBAH') {
        setEError('Data sudah berubah, muat ulang');
        qc.invalidateQueries({ queryKey: ['stokkeluar'] });
      } else {
        setEError(pesanError(e));
      }
    } finally {
      setBusy(false);
    }
  }

  async function submitEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!edit) return;
    try {
      const qty = intPos(eQty, 'Qty ' + edit.kode);
      await simpanUbah(edit, qty, eCatatan.trim());
    } catch (err) {
      setEError(pesanError(err));
    }
  }

  async function konfirmasiMinus() {
    if (!pendingMinus) return;
    const p = pendingMinus;
    setPendingMinus(null);
    if (p.kind === 'simpan') {
      await simpan({ ...p.payload, izinkanMinus: true });
    } else {
      await simpanUbah(p.row, p.qty, p.catatan, true);
    }
  }

  async function konfirmasiHapus() {
    if (!hapus) return;
    setBusy(true);
    try {
      await post('hapusStokKeluar', { rowIndex: hapus.rowIndex, lama: { kode: hapus.kode, wadah: hapus.wadah, noRef: hapus.noRef } });
      qc.invalidateQueries({ queryKey: ['stokkeluar'] });
      qc.invalidateQueries({ queryKey: ['stok'] });
      toast('Stok keluar dihapus.');
      setHapus(null);
    } catch (e) {
      if (e && typeof e === 'object' && (e as { code?: string }).code === 'DATA_BERUBAH') {
        toast('Data sudah berubah, muat ulang', 'gagal');
        qc.invalidateQueries({ queryKey: ['stokkeluar'] });
      } else {
        toast(pesanError(e), 'gagal');
      }
      setHapus(null);
    } finally {
      setBusy(false);
    }
  }

  const columns: Column<StokKeluarRow>[] = [
    { key: 'noRef', label: 'No Ref', render: r => <span className="font-semibold">{r.noRef}</span> },
    { key: 'tanggal', label: 'Tanggal', render: r => <span className="text-[11.5px] text-mist">{r.tanggal ? r.tanggal.slice(0, 10) : '—'}</span> },
    { key: 'mutasi', label: 'Mutasi', render: r => <span className="badge badge-neutral">{r.mutasi}</span> },
    { key: 'kode', label: 'Kode', render: r => <span className="font-semibold">{r.kode}</span> },
    { key: 'wadah', label: 'Wadah', render: r => r.wadah },
    { key: 'qty', label: 'Qty', align: 'right', render: r => r.qty },
    { key: 'catatan', label: 'Catatan', render: r => <span className="text-[11.5px] text-mist">{r.catatan || '—'}</span> },
    {
      key: 'aksi',
      label: 'Aksi',
      align: 'right',
      render: r => (
        <div className="flex justify-end gap-1">
          <button
            type="button"
            className="btn btn-outline btn-xs"
            aria-label={`Edit ${r.kode} ${r.noRef}`}
            onClick={() => { setEdit(r); setEQty(String(r.qty)); setECatatan(r.catatan || ''); setEError(''); }}
          >
            Edit
          </button>
          <button type="button" className="btn btn-ghost btn-xs text-red-600" aria-label={`Hapus ${r.kode} ${r.noRef}`} onClick={() => setHapus(r)}>
            Hapus
          </button>
        </div>
      )
    }
  ];

  return (
    <div>
      <div className="mb-4">
        <p className="micro mb-0.5">Mutasi</p>
        <h1 className="font-heading text-xl font-extrabold tracking-tight">Stok Keluar Lain</h1>
        <p className="mt-0.5 text-[11.5px] font-light text-mist">Pengurangan stok non-penjualan (rusak, mati, hibah, dsb.) dengan riwayat yang bisa diedit.</p>
      </div>

      <form onSubmit={submit} className="card mb-4 p-4">
        <h2 className="font-heading text-[15px] font-bold">Input Stok Keluar</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <Field label="Tanggal" htmlFor="keluar-tanggal">
            <input id="keluar-tanggal" type="date" className="input" value={tanggal} onChange={e => setTanggal(e.target.value)} disabled={busy} />
          </Field>
          <Field label="Mutasi Keluar" htmlFor="keluar-mutasi">
            <input id="keluar-mutasi" className="input" value={mutasi} onChange={e => setMutasi(e.target.value)} placeholder="cth: Rusak / Mati" disabled={busy} />
          </Field>
          <Field label="Wadah Tanam" htmlFor="keluar-wadah">
            <select id="keluar-wadah" className="input" value={wadah} onChange={e => setWadah(e.target.value)} disabled={busy}>
              <option value="">Pilih wadah</option>
              {wadahList.map(w => <option key={w.wadah} value={w.wadah}>{w.wadah}</option>)}
            </select>
          </Field>
        </div>

        <div className="mt-3 rounded-lg border border-line bg-canvas/50 p-3">
          <p className="micro mb-2">Tambah Item</p>
          <div className="grid gap-2 sm:grid-cols-[1fr_84px_1fr_auto] sm:items-end">
            <Field label="Kode" htmlFor="keluar-kode">
              <input id="keluar-kode" list="katalog-keluar" className="input" value={iKode} onChange={e => setIKode(e.target.value)} placeholder="cth: K1" />
              <datalist id="katalog-keluar">
                {katalog.map(k => <option key={k.kode} value={k.kode}>{k.nama}</option>)}
              </datalist>
            </Field>
            <Field label="Qty" htmlFor="keluar-qty">
              <input id="keluar-qty" type="number" min={1} className="input" value={iQty} onChange={e => setIQty(e.target.value)} inputMode="numeric" />
            </Field>
            <Field label="Catatan" htmlFor="keluar-catatan">
              <input id="keluar-catatan" className="input" value={iCatatan} onChange={e => setICatatan(e.target.value)} placeholder="opsional" />
            </Field>
            <button type="button" className="btn btn-outline" onClick={tambahItem} disabled={busy}>
              <i className="fa-solid fa-plus text-[11px]" /> Tambah Item
            </button>
          </div>
        </div>

        {formError && <p className="error-text mt-3" role="alert">{formError}</p>}

        {items.length > 0 && (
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
            <i className="fa-solid fa-check text-[11px]" /> {busy ? 'Menyimpan…' : 'Simpan Stok Keluar'}
          </button>
        </div>
      </form>

      <section className="card overflow-hidden" aria-label="Riwayat Stok Keluar">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
          <h2 className="mr-auto font-heading text-[15px] font-bold">Riwayat Stok Keluar</h2>
          <select aria-label="Filter wadah riwayat" className="input !w-auto !py-1.5 text-[12px]" value={fWadah} onChange={e => setFWadah(e.target.value)}>
            <option value="">Semua wadah</option>
            {wadahList.map(w => <option key={w.wadah} value={w.wadah}>{w.wadah}</option>)}
          </select>
          <select aria-label="Filter mutasi riwayat" className="input !w-auto !py-1.5 text-[12px]" value={fMutasi} onChange={e => setFMutasi(e.target.value)}>
            <option value="">Semua mutasi</option>
            {mutasiUnik.map(m => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <DataTable
          columns={columns.map(c => ({
            ...c,
            searchText: c.key === 'kode' || c.key === 'noRef' || c.key === 'mutasi' ? (r: StokKeluarRow) => r[c.key as 'kode' | 'noRef' | 'mutasi'] : undefined
          }))}
          rows={filtered}
          rowKey={r => String(r.rowIndex)}
          loading={riwayatQ.isLoading}
          error={riwayatQ.isError ? pesanError(riwayatQ.error) : undefined}
          onRetry={() => riwayatQ.refetch()}
          searchPlaceholder="Cari kode, no ref, mutasi…"
          emptyTitle="Belum ada stok keluar"
          pageSize={5}
        />
      </section>

      <Modal open={!!edit} title={edit ? 'Edit Stok Keluar ' + edit.noRef : 'Edit'} subtitle={edit ? `${edit.kode} · ${edit.wadah}` : ''} onClose={() => setEdit(null)} width="max-w-md">
        {edit && (
          <form onSubmit={submitEdit} className="space-y-3">
            <Field label="Qty" htmlFor="edit-keluar-qty">
              <input id="edit-keluar-qty" type="number" min={1} className="input" value={eQty} onChange={e => setEQty(e.target.value)} inputMode="numeric" />
            </Field>
            <Field label="Catatan" htmlFor="edit-keluar-catatan">
              <input id="edit-keluar-catatan" className="input" value={eCatatan} onChange={e => setECatatan(e.target.value)} />
            </Field>
            {eError && <p className="error-text" role="alert">{eError}</p>}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" className="btn btn-ghost" onClick={() => setEdit(null)} disabled={busy}>Batal</button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                <i className="fa-solid fa-check text-[11px]" /> {busy ? 'Menyimpan…' : 'Simpan Perubahan'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={!!hapus}
        title="Hapus Stok Keluar"
        message={hapus ? `Hapus baris ${hapus.kode} (${hapus.qty}) dari ${hapus.wadah} ref ${hapus.noRef}? Stok akan dihitung ulang.` : ''}
        confirmLabel="Hapus"
        busy={busy}
        onConfirm={konfirmasiHapus}
        onCancel={() => setHapus(null)}
      />

      <ConfirmModal
        open={!!pendingMinus}
        title="Stok Tidak Cukup"
        tone="primary"
        confirmLabel="Lanjutkan Simpan"
        cancelLabel="Batal"
        busy={busy}
        message="Server menolak karena stok tidak cukup. Tetap simpan dan izinkan stok minus?"
        onConfirm={konfirmasiMinus}
        onCancel={() => setPendingMinus(null)}
      />
    </div>
  );
}
