import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { post } from '../../api/client';
import { isStokKurang, useApiQuery } from '../../api/hooks';
import type { DistribusiRow, KatalogItem, MasterData, StokRow } from '../../api/types';
import ConfirmModal from '../../components/ConfirmModal';
import DataTable, { type Column } from '../../components/DataTable';
import Field from '../../components/Field';
import Modal from '../../components/Modal';
import { EmptyState } from '../../components/StateBlocks';
import { hariIni, intNonNeg, intPos, pesanError, wajib } from '../../components/form';
import { useToast } from '../../components/ToastProvider';
import { unduhBase64Pdf } from '../../lib/download';
import SuratJalanModal from './SuratJalanModal';
import { PENERIMA_TETAP, idPenerimaDari, type ItemDistribusi, type PayloadDistribusi } from './useDistribusi';

type Tab = 'input' | 'riwayat' | 'stok';
type RefGroup = { noReferensi: string; tanggal: string; idPenerima: string; namaPenerima: string; wadah: string; items: DistribusiRow[]; totalQty: number; subtotal: number };

function groupRiwayat(rows: DistribusiRow[]): RefGroup[] {
  const map = new Map<string, RefGroup>();
  rows.forEach(r => {
    let g = map.get(r.noReferensi);
    if (!g) {
      g = { noReferensi: r.noReferensi, tanggal: r.tanggal, idPenerima: r.idPenerima, namaPenerima: r.namaPenerima, wadah: r.wadah, items: [], totalQty: 0, subtotal: 0 };
      map.set(r.noReferensi, g);
    }
    g.items.push(r);
    g.totalQty += r.qty;
    g.subtotal += r.subtotal;
  });
  return Array.from(map.values()).reverse();
}

export default function DistribusiPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('input');

  const masterQ = useApiQuery<MasterData>(['master'], 'getMasterData');
  const katalogQ = useApiQuery<KatalogItem[]>(['katalog'], 'getKatalogList');
  const stokQ = useApiQuery<StokRow[]>(['stok'], 'getStokData');
  const riwayatQ = useApiQuery<DistribusiRow[]>(['distribusi'], 'getRiwayatDistribusi');
  const wadahList = masterQ.data?.wadah ?? [];
  const katalog = katalogQ.data ?? [];

  // ---- Form state ----
  const [editRef, setEditRef] = useState('');
  const [tanggal, setTanggal] = useState(hariIni());
  const [namaPenerima, setNamaPenerima] = useState('');
  const [wadah, setWadah] = useState('');
  const [items, setItems] = useState<ItemDistribusi[]>([]);
  const [iKode, setIKode] = useState('');
  const [iQty, setIQty] = useState('');
  const [iHarga, setIHarga] = useState('0');
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [pendingMinus, setPendingMinus] = useState<{ action: string; payload: PayloadDistribusi; sendPayload: unknown } | null>(null);

  // ---- Modal state ----
  const [detail, setDetail] = useState<RefGroup | null>(null);
  const [hapus, setHapus] = useState<RefGroup | null>(null);
  const [surat, setSurat] = useState<{ open: boolean; title: string; html: string; meta: RefGroup | null; busy: boolean }>({ open: false, title: '', html: '', meta: null, busy: false });

  // ---- Cek stok filter ----
  const [fWadah, setFWadah] = useState('');
  const stokRows = (stokQ.data ?? []).filter(r => !fWadah || r[2] === fWadah);

  const riwayat = useMemo(() => groupRiwayat(riwayatQ.data ?? []), [riwayatQ.data]);

  function resetForm() {
    setEditRef('');
    setTanggal(hariIni());
    setNamaPenerima('');
    setWadah('');
    setItems([]);
    setIKode('');
    setIQty('');
    setIHarga('0');
    setFormError('');
  }

  function tambahItem() {
    try {
      const kode = wajib(iKode, 'Kode').toUpperCase();
      if (!katalog.some(k => k.kode.toUpperCase() === kode)) throw new Error('Kode tidak ditemukan di katalog: ' + kode);
      const qty = intPos(iQty, 'Qty ' + kode);
      const harga = intNonNeg(iHarga === '' ? 0 : iHarga, 'Harga ' + kode);
      setItems(list => [...list, { kode, qty, harga }]);
      setIKode('');
      setIQty('');
      setIHarga('0');
      setFormError('');
    } catch (e) {
      setFormError(pesanError(e));
    }
  }

  function susunPayload(): PayloadDistribusi {
    const nama = wajib(namaPenerima, 'Nama Penerima');
    const id = idPenerimaDari(nama);
    if (!id) throw new Error('Nama Penerima tidak dikenal. Gunakan salah satu penerima tetap.');
    if (!items.length) throw new Error('Minimal satu item distribusi');
    return { tanggal: tanggal || hariIni(), namaPenerima: nama, idPenerima: id, wadah: wajib(wadah, 'Wadah Tanam'), items };
  }

  async function kirim(payload: PayloadDistribusi, action: string, body: unknown) {
    setBusy(true);
    try {
      await post(action, body);
      qc.invalidateQueries({ queryKey: ['distribusi'] });
      qc.invalidateQueries({ queryKey: ['stok'] });
      toast(editRef ? 'Distribusi diperbarui.' : 'Distribusi disimpan.');
      resetForm();
      setTab('riwayat');
    } catch (e) {
      if (isStokKurang(e)) {
        setPendingMinus({ action, payload, sendPayload: body });
      } else {
        setFormError(pesanError(e));
        setTab('input');
      }
    } finally {
      setBusy(false);
    }
  }

  async function submitForm(e: React.FormEvent) {
    e.preventDefault();
    try {
      const p = susunPayload();
      setFormError('');
      const body = editRef ? { noRef: editRef, data: p } : p;
      await kirim(p, editRef ? 'gantiDistribusi' : 'simpanDistribusi', body);
    } catch (err) {
      setFormError(pesanError(err));
    }
  }

  async function konfirmasiMinus() {
    if (!pendingMinus) return;
    const { action, payload } = pendingMinus;
    setPendingMinus(null);
    const pPlus = { ...payload, izinkanMinus: true };
    await kirim(pPlus, action, action === 'gantiDistribusi' && editRef ? { noRef: editRef, data: pPlus } : pPlus);
  }

  function mulaiEdit(g: RefGroup) {
    setEditRef(g.noReferensi);
    setTanggal(g.tanggal ? g.tanggal.slice(0, 10) : hariIni());
    setNamaPenerima(g.namaPenerima);
    setWadah(g.wadah);
    setItems(g.items.map(it => ({ kode: it.kode, qty: it.qty, harga: it.hargaSatuan })));
    setFormError('');
    setTab('input');
  }

  async function hapusDistribusi() {
    if (!hapus) return;
    setBusy(true);
    try {
      await post('hapusDistribusi', { noRef: hapus.noReferensi });
      qc.invalidateQueries({ queryKey: ['distribusi'] });
      qc.invalidateQueries({ queryKey: ['stok'] });
      toast('Distribusi dihapus.');
      setHapus(null);
    } catch (e) {
      toast(pesanError(e), 'gagal');
    } finally {
      setBusy(false);
    }
  }

  function suratPayload(g: RefGroup) {
    return {
      noReferensi: g.noReferensi,
      itemsJson: JSON.stringify(g.items.map(it => ({ kode: it.kode, qty: it.qty }))),
      tanggal: g.tanggal,
      penerima: g.namaPenerima,
      idPenerima: g.idPenerima,
      wadah: g.wadah
    };
  }

  async function bukaSurat(g: RefGroup) {
    setSurat({ open: true, title: 'Surat Jalan ' + g.noReferensi, html: '', meta: g, busy: false });
    try {
      const html = await post<string>('generateSuratJalanHtml', suratPayload(g));
      setSurat(s => ({ ...s, html: html || '' }));
    } catch (e) {
      toast(pesanError(e), 'gagal');
      setSurat(s => ({ ...s, open: false }));
    }
  }

  async function unduhPdf() {
    const g = surat.meta;
    if (!g) return;
    setSurat(s => ({ ...s, busy: true }));
    try {
      const b64 = await post<string>('downloadSuratJalanPdf', suratPayload(g));
      unduhBase64Pdf(b64, 'Surat_Jalan_' + g.noReferensi);
    } catch (e) {
      toast(pesanError(e), 'gagal');
    } finally {
      setSurat(s => ({ ...s, busy: false }));
    }
  }

  const riwayatCols: Column<RefGroup>[] = [
    { key: 'no', label: 'No Referensi', render: g => <span className="font-semibold">{g.noReferensi}</span> },
    { key: 'tgl', label: 'Tanggal', render: g => <span className="text-[11.5px] text-mist">{g.tanggal ? g.tanggal.slice(0, 10) : '—'}</span> },
    { key: 'penerima', label: 'Penerima', render: g => <><span>{g.namaPenerima}</span><span className="ml-1 text-[10.5px] text-mist">({g.idPenerima})</span></> },
    { key: 'wadah', label: 'Wadah', render: g => g.wadah },
    { key: 'qty', label: 'Total Qty', align: 'right', render: g => g.totalQty },
    { key: 'subtotal', label: 'Subtotal', align: 'right', render: g => g.subtotal.toLocaleString('id-ID') },
    {
      key: 'aksi',
      label: 'Aksi',
      align: 'right',
      render: g => (
        <div className="flex flex-wrap justify-end gap-1">
          <button type="button" className="btn btn-outline btn-xs" aria-label={`Detail ${g.noReferensi}`} onClick={() => setDetail(g)}>Detail</button>
          <button type="button" className="btn btn-outline btn-xs" aria-label={`Edit ${g.noReferensi}`} onClick={() => mulaiEdit(g)}>Edit</button>
          <button type="button" className="btn btn-outline btn-xs" aria-label={`Surat Jalan ${g.noReferensi}`} onClick={() => bukaSurat(g)}>Surat Jalan</button>
          <button type="button" className="btn btn-ghost btn-xs text-red-600" aria-label={`Hapus ${g.noReferensi}`} onClick={() => setHapus(g)}>Hapus</button>
        </div>
      )
    }
  ];

  const stokCols: Column<StokRow>[] = [
    { key: '0', label: 'Kode', render: r => <span className="font-semibold">{r[0]}</span> },
    { key: '1', label: 'Nama Produk', render: r => r[1] },
    { key: '2', label: 'Wadah Tanam', render: r => r[2] },
    { key: '3', label: 'Fase', render: r => r[3] },
    { key: '5', label: 'Masuk', align: 'right', render: r => r[5] },
    { key: '6', label: 'Keluar', align: 'right', render: r => r[6] },
    { key: '7', label: 'Sisa', align: 'right', render: r => <span className={r[7] < 0 ? 'neg' : 'pos'}>{r[7]}</span> }
  ];

  const wadahInfo = wadahList.find(w => w.wadah === wadah);
  const namaDikenal = idPenerimaDari(namaPenerima) !== '';

  return (
    <div>
      <div className="mb-4">
        <p className="micro mb-0.5">Transaksi</p>
        <h1 className="font-heading text-xl font-extrabold tracking-tight">Distribusi</h1>
        <p className="mt-0.5 text-[11.5px] font-light text-mist">Distribusi stok ke penerima, riwayat, surat jalan, dan cek stok wadah.</p>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-1 rounded-lg border border-line bg-white p-1">
        {(['input', 'riwayat', 'stok'] as Tab[]).map(t => (
          <button key={t} type="button" className={'tab' + (tab === t ? ' active' : '')} onClick={() => setTab(t)} aria-pressed={tab === t}>
            {t === 'input' ? (editRef ? 'Edit Distribusi' : 'Input Distribusi') : t === 'riwayat' ? 'Riwayat' : 'Cek Stok'}
          </button>
        ))}
      </div>

      {tab === 'input' && (
        <form onSubmit={submitForm} className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,420px)_1fr]">
          <section className="card p-4">
            <h2 className="font-heading text-[15px] font-bold">Data Distribusi</h2>
            {editRef && (
              <p className="mt-1 text-[11.5px] font-medium text-royal">Mengubah referensi {editRef}. <button type="button" className="link-btn" onClick={resetForm}>Batalkan edit</button></p>
            )}
            <div className="mt-3 space-y-3">
              <Field label="Tanggal" htmlFor="dist-tanggal">
                <input id="dist-tanggal" type="date" className="input" value={tanggal} onChange={e => setTanggal(e.target.value)} />
              </Field>
              <Field label="Nama Penerima" htmlFor="dist-penerima" hint={namaPenerima ? (namaDikenal ? 'ID Penerima: ' + idPenerimaDari(namaPenerima) : 'Nama tidak dikenal — pilih dari daftar.') : 'Pilih dari daftar penerima tetap.'}>
                <input id="dist-penerima" list="penerima-list" className="input" value={namaPenerima} onChange={e => setNamaPenerima(e.target.value)} placeholder="cth: Budidaya GH 1" />
                <datalist id="penerima-list">
                  {PENERIMA_TETAP.map(p => <option key={p.id} value={p.nama} />)}
                </datalist>
              </Field>
              <Field label="Wadah Tanam" htmlFor="dist-wadah" hint={wadahInfo ? 'Fase: ' + wadahInfo.fase + ' · Pot: ' + wadahInfo.pot + ' · Media: ' + wadahInfo.media : undefined}>
                <select id="dist-wadah" className="input" value={wadah} onChange={e => setWadah(e.target.value)}>
                  <option value="">Pilih wadah</option>
                  {wadahList.map(w => <option key={w.wadah} value={w.wadah}>{w.wadah}</option>)}
                </select>
              </Field>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="btn btn-ghost" onClick={resetForm} disabled={busy}>Reset</button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                <i className="fa-solid fa-check text-[11px]" /> {busy ? 'Menyimpan…' : editRef ? 'Simpan Perubahan' : 'Simpan Distribusi'}
              </button>
            </div>
          </section>

          <section className="card flex flex-col p-4">
            <h2 className="font-heading text-[15px] font-bold">Item Distribusi</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_90px_120px_auto] sm:items-end">
              <Field label="Kode" htmlFor="dist-kode">
                <input id="dist-kode" list="katalog-list" className="input" value={iKode} onChange={e => setIKode(e.target.value)} placeholder="cth: K1" />
                <datalist id="katalog-list">
                  {katalog.map(k => <option key={k.kode} value={k.kode}>{k.nama}</option>)}
                </datalist>
              </Field>
              <Field label="Qty" htmlFor="dist-qty">
                <input id="dist-qty" type="number" min={0} className="input" value={iQty} onChange={e => setIQty(e.target.value)} inputMode="numeric" />
              </Field>
              <Field label="Harga Satuan" htmlFor="dist-harga">
                <input id="dist-harga" type="number" min={0} className="input" value={iHarga} onChange={e => setIHarga(e.target.value)} inputMode="numeric" />
              </Field>
              <button type="button" className="btn btn-outline" onClick={tambahItem} disabled={busy}>
                <i className="fa-solid fa-plus text-[11px]" /> Tambah Item
              </button>
            </div>
            {formError && <p className="error-text mt-2" role="alert">{formError}</p>}
            <div className="mt-3 overflow-x-auto">
              {items.length === 0 ? (
                <EmptyState title="Belum ada item" text="Tambahkan minimal satu kode produk." />
              ) : (
                <table className="tbl">
                  <thead><tr><th>Kode</th><th className="num">Qty</th><th className="num">Harga</th><th className="num">Subtotal</th><th /></tr></thead>
                  <tbody>
                    {items.map((it, idx) => (
                      <tr key={it.kode + '-' + idx}>
                        <td className="font-semibold">{it.kode}</td>
                        <td className="num">{it.qty}</td>
                        <td className="num">{it.harga}</td>
                        <td className="num">{it.qty * it.harga}</td>
                        <td className="text-right">
                          <button type="button" className="btn btn-ghost btn-xs text-red-600" aria-label={`Hapus item ${it.kode}`} onClick={() => setItems(l => l.filter((_, i) => i !== idx))}>Hapus</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        </form>
      )}

      {tab === 'riwayat' && (
        <div className="card overflow-hidden">
          <DataTable
            columns={riwayatCols}
            rows={riwayat}
            rowKey={g => g.noReferensi}
            loading={riwayatQ.isLoading}
            error={riwayatQ.isError ? pesanError(riwayatQ.error) : undefined}
            onRetry={() => riwayatQ.refetch()}
            searchPlaceholder="Cari referensi, penerima, wadah…"
            emptyTitle="Belum ada distribusi"
            pageSize={10}
          />
        </div>
      )}

      {tab === 'stok' && (
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
            <select aria-label="Filter wadah stok" className="input !w-auto !py-1.5 text-[12px]" value={fWadah} onChange={e => setFWadah(e.target.value)}>
              <option value="">Semua wadah</option>
              {wadahList.map(w => <option key={w.wadah} value={w.wadah}>{w.wadah}</option>)}
            </select>
          </div>
          <DataTable
            columns={stokCols}
            rows={stokRows}
            rowKey={r => r[0] + '|' + r[2]}
            loading={stokQ.isLoading}
            error={stokQ.isError ? pesanError(stokQ.error) : undefined}
            onRetry={() => stokQ.refetch()}
            searchPlaceholder="Cari kode atau nama produk…"
            emptyTitle="Belum ada stok"
            pageSize={15}
          />
        </div>
      )}

      <Modal open={!!detail} title={detail ? 'Detail ' + detail.noReferensi : 'Detail'} onClose={() => setDetail(null)} width="max-w-xl">
        {detail && (
          <div className="space-y-3">
            <p className="text-[12.5px] text-mist">
              {detail.namaPenerima} ({detail.idPenerima}) · {detail.wadah} · {detail.tanggal ? detail.tanggal.slice(0, 10) : '—'}
            </p>
            <table className="tbl">
              <thead><tr><th>Kode</th><th className="num">Qty</th><th className="num">Harga</th><th className="num">Subtotal</th></tr></thead>
              <tbody>
                {detail.items.map((it, i) => (
                  <tr key={i}><td className="font-semibold">{it.kode}</td><td className="num">{it.qty}</td><td className="num">{it.hargaSatuan}</td><td className="num">{it.subtotal}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={!!hapus}
        title="Hapus Distribusi"
        message={hapus ? `Hapus seluruh item distribusi ${hapus.noReferensi}? Stok akan dihitung ulang.` : ''}
        confirmLabel="Hapus"
        busy={busy}
        onConfirm={hapusDistribusi}
        onCancel={() => setHapus(null)}
      />

      <ConfirmModal
        open={!!pendingMinus}
        title="Stok Tidak Cukup"
        tone="primary"
        confirmLabel="Lanjutkan Simpan"
        cancelLabel="Batal"
        busy={busy}
        message={pendingMinus ? <>Server menolak karena stok kurang: <strong>{pendingMinus.payload.items.map(i => i.kode + ' x' + i.qty).join(', ')}</strong>. Tetap simpan dan izinkan stok minus?</> : null}
        onConfirm={konfirmasiMinus}
        onCancel={() => setPendingMinus(null)}
      />

      <SuratJalanModal
        open={surat.open}
        title={surat.title}
        html={surat.html}
        busy={surat.busy}
        onClose={() => setSurat(s => ({ ...s, open: false }))}
        onDownload={unduhPdf}
      />
    </div>
  );
}
