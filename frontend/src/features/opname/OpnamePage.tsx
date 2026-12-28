import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { post } from '../../api/client';
import { useApiQuery } from '../../api/hooks';
import type { KatalogItem, MasterData, OpnameDashboard, OpnameRow } from '../../api/types';
import ConfirmModal from '../../components/ConfirmModal';
import DataTable, { type Column } from '../../components/DataTable';
import Field from '../../components/Field';
import Modal from '../../components/Modal';
import { EmptyState, ErrorState, LoadingRows, StatCard, StatStrip } from '../../components/StateBlocks';
import { hariIni, intNonNeg, pesanError, wajib } from '../../components/form';
import { useToast } from '../../components/ToastProvider';

type Draft = { id: number; kode: string; wadah: string; sistem: number | null; loading: boolean; fisik: string; keterangan: string };

let draftSeq = 0;
const draftKosong = (): Draft => ({ id: ++draftSeq, kode: '', wadah: '', sistem: null, loading: false, fisik: '', keterangan: '' });

export default function OpnamePage() {
  const qc = useQueryClient();
  const toast = useToast();
  const dashQ = useApiQuery<OpnameDashboard>(['opnameDash'], 'getDashboardOpname');
  const riwayatQ = useApiQuery<OpnameRow[]>(['opname'], 'getRiwayatOpname');
  const masterQ = useApiQuery<MasterData>(['master'], 'getMasterData');
  const katalogQ = useApiQuery<KatalogItem[]>(['katalog'], 'getKatalogList');
  const wadahList = masterQ.data?.wadah ?? [];
  const katalog = katalogQ.data ?? [];
  const dash = dashQ.data;

  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [tanggal, setTanggal] = useState(hariIni());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState<OpnameRow | null>(null);
  const [eFisik, setEFisik] = useState('');
  const [eKet, setEKet] = useState('');
  const [eError, setEError] = useState('');
  const [hapus, setHapus] = useState<OpnameRow | null>(null);

  function ubahDraft(id: number, patch: Partial<Draft>) {
    setDrafts(list => list.map(d => (d.id === id ? { ...d, ...patch } : d)));
  }

  async function cekSistem(id: number, kodeRaw: string, wadah: string) {
    const kode = kodeRaw.trim().toUpperCase();
    const valid = katalog.some(k => k.kode.toUpperCase() === kode);
    if (!valid || !wadah) {
      ubahDraft(id, { sistem: null, loading: false });
      return;
    }
    ubahDraft(id, { loading: true });
    try {
      const res = await post<{ sisa: number }>('getStokSistem', { kode, wadah });
      ubahDraft(id, { sistem: res?.sisa ?? 0, loading: false });
    } catch {
      ubahDraft(id, { sistem: null, loading: false });
    }
  }

  function tambahBaris() {
    setDrafts(l => [...l, draftKosong()]);
    setError('');
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      if (!drafts.length) throw new Error('Minimal satu baris opname');
      const items = drafts.map((d, i) => {
        const kode = wajib(d.kode, `Kode baris ${i + 1}`).toUpperCase();
        if (!katalog.some(k => k.kode.toUpperCase() === kode)) throw new Error('Kode tidak ditemukan di katalog: ' + kode);
        const w = wajib(d.wadah, `Wadah baris ${i + 1}`);
        const stokFisik = intNonNeg(d.fisik === '' ? '' : d.fisik, `Stok Fisik ${kode}`);
        return { kode, wadah: w, stokFisik, keterangan: d.keterangan.trim() };
      });
      setError('');
      setBusy(true);
      await post('simpanOpnameMassal', { tanggal: tanggal || hariIni(), items });
      toast('Opname disimpan.');
      setDrafts([]);
      qc.invalidateQueries({ queryKey: ['opnameDash'] });
      qc.invalidateQueries({ queryKey: ['opname'] });
      qc.invalidateQueries({ queryKey: ['stok'] });
    } catch (err) {
      setError(pesanError(err));
    } finally {
      setBusy(false);
    }
  }

  async function simpanEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!edit) return;
    try {
      const stokFisik = intNonNeg(eFisik, 'Stok Fisik ' + edit.kode);
      setEError('');
      setBusy(true);
      await post('ubahOpname', { rowIndex: edit.rowIndex, data: { kode: edit.kode, wadah: edit.wadah, stokFisik, keterangan: eKet.trim() } });
      toast('Opname diperbarui.');
      setEdit(null);
      qc.invalidateQueries({ queryKey: ['opnameDash'] });
      qc.invalidateQueries({ queryKey: ['opname'] });
      qc.invalidateQueries({ queryKey: ['stok'] });
    } catch (err) {
      setEError(pesanError(err));
    } finally {
      setBusy(false);
    }
  }

  async function konfirmasiHapus() {
    if (!hapus) return;
    setBusy(true);
    try {
      await post('hapusOpname', { rowIndex: hapus.rowIndex, lama: { kode: hapus.kode, wadah: hapus.wadah } });
      toast('Opname dihapus.');
      setHapus(null);
      qc.invalidateQueries({ queryKey: ['opnameDash'] });
      qc.invalidateQueries({ queryKey: ['opname'] });
      qc.invalidateQueries({ queryKey: ['stok'] });
    } catch (e) {
      if (e && typeof e === 'object' && (e as { code?: string }).code === 'DATA_BERUBAH') {
        toast('Data sudah berubah, muat ulang', 'gagal');
        qc.invalidateQueries({ queryKey: ['opname'] });
      } else {
        toast(pesanError(e), 'gagal');
      }
      setHapus(null);
    } finally {
      setBusy(false);
    }
  }

  const columns: Column<OpnameRow>[] = [
    { key: 'tanggal', label: 'Tanggal', render: r => <span className="text-[11.5px] text-mist">{r.tanggal ? r.tanggal.slice(0, 10) : '—'}</span> },
    { key: 'kode', label: 'Kode', render: r => <span className="font-semibold">{r.kode}</span> },
    { key: 'wadah', label: 'Wadah', render: r => r.wadah },
    { key: 'stokSistem', label: 'Sistem', align: 'right', render: r => r.stokSistem },
    { key: 'stokFisik', label: 'Fisik', align: 'right', render: r => r.stokFisik },
    { key: 'selisih', label: 'Selisih', align: 'right', render: r => <span className={r.selisih < 0 ? 'neg' : r.selisih > 0 ? 'pos' : ''}>{r.selisih}</span> },
    { key: 'keterangan', label: 'Keterangan', render: r => <span className="text-[11.5px] text-mist">{r.keterangan || '—'}</span> },
    {
      key: 'aksi',
      label: 'Aksi',
      align: 'right',
      render: r => (
        <div className="flex justify-end gap-1">
          <button
            type="button"
            className="btn btn-outline btn-xs"
            aria-label={`Edit opname ${r.kode} ${r.rowIndex}`}
            onClick={() => { setEdit(r); setEFisik(String(r.stokFisik)); setEKet(r.keterangan || ''); setEError(''); }}
          >
            Edit
          </button>
          <button type="button" className="btn btn-ghost btn-xs text-red-600" aria-label={`Hapus opname ${r.kode} ${r.rowIndex}`} onClick={() => setHapus(r)}>
            Hapus
          </button>
        </div>
      )
    }
  ];

  return (
    <div>
      <div className="mb-4">
        <p className="micro mb-0.5">Audit Stok</p>
        <h1 className="font-heading text-xl font-extrabold tracking-tight">Opname</h1>
        <p className="mt-0.5 text-[11.5px] font-light text-mist">Hitung stok fisik massal dan bandingkan dengan stok sistem per wadah.</p>
      </div>

      <div className="mb-4">
        {dashQ.isLoading ? (
          <div className="card"><LoadingRows rows={2} /></div>
        ) : dashQ.isError ? (
          <ErrorState message={pesanError(dashQ.error)} onRetry={() => dashQ.refetch()} />
        ) : (
          <StatStrip>
            <StatCard label="Total Produk" value={dash?.totalProduk ?? 0} hint="baris ringkasan stok" />
            <StatCard label="Total Stok" value={dash?.totalStok ?? 0} hint="sisa seluruh wadah" />
            <StatCard label="Jumlah Opname" value={dash?.jumlahOpname ?? 0} hint="baris opname tercatat" />
            <StatCard label="Total Selisih" value={dash?.totalSelisih ?? 0} hint="fisik − sistem" tone={dash && dash.totalSelisih < 0 ? 'danger' : dash && dash.totalSelisih > 0 ? 'warning' : 'default'} />
          </StatStrip>
        )}
      </div>

      <form onSubmit={submit} className="card mb-4 p-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="micro">Form Massal</p>
            <h2 className="mt-0.5 font-heading text-[15px] font-bold">Input Opname</h2>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Tanggal" htmlFor="opname-tanggal">
              <input id="opname-tanggal" type="date" className="input" value={tanggal} onChange={e => setTanggal(e.target.value)} disabled={busy} />
            </Field>
            <button type="button" className="btn btn-outline" onClick={tambahBaris} disabled={busy}>
              <i className="fa-solid fa-plus text-[11px]" /> Tambah Baris
            </button>
          </div>
        </div>

        {drafts.length === 0 ? (
          <div className="mt-3"><EmptyState title="Belum ada baris" text="Klik Tambah Baris untuk mulai menghitung." /></div>
        ) : (
          <div className="tbl-wrap mt-3">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Wadah</th>
                  <th className="num">Sistem</th>
                  <th className="num">Fisik</th>
                  <th className="num">Selisih</th>
                  <th>Keterangan</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {drafts.map((d, idx) => {
                  const fisikNum = d.fisik.trim() === '' ? NaN : Number(d.fisik);
                  const selisih = d.sistem !== null && Number.isFinite(fisikNum) ? fisikNum - d.sistem : null;
                  return (
                    <tr key={d.id}>
                      <td>
                        <input
                          aria-label={`Kode baris ${idx + 1}`}
                          list={`katalog-opname-${d.id}`}
                          className="input !py-1 text-[12.5px]"
                          value={d.kode}
                          placeholder="cth: K1"
                          onChange={e => {
                            const kode = e.target.value;
                            setDrafts(list => list.map(x => (x.id === d.id ? { ...x, kode, sistem: null } : x)));
                            cekSistem(d.id, kode, d.wadah);
                          }}
                        />
                        <datalist id={`katalog-opname-${d.id}`}>
                          {katalog.map(k => <option key={k.kode} value={k.kode}>{k.nama}</option>)}
                        </datalist>
                      </td>
                      <td>
                        <select
                          aria-label={`Wadah baris ${idx + 1}`}
                          className="input !py-1 text-[12.5px]"
                          value={d.wadah}
                          onChange={e => {
                            const w = e.target.value;
                            setDrafts(list => list.map(x => (x.id === d.id ? { ...x, wadah: w, sistem: null } : x)));
                            cekSistem(d.id, d.kode, w);
                          }}
                        >
                          <option value="">Pilih wadah</option>
                          {wadahList.map(w => <option key={w.wadah} value={w.wadah}>{w.wadah}</option>)}
                        </select>
                      </td>
                      <td className="num" data-testid={`sistem-${idx + 1}`}>
                        {d.loading ? '…' : d.sistem === null ? '—' : d.sistem}
                      </td>
                      <td className="text-right">
                        <input
                          aria-label={`Stok fisik baris ${idx + 1}`}
                          type="number"
                          min={0}
                          className="input !w-20 !py-1 text-right text-[12.5px]"
                          value={d.fisik}
                          onChange={e => ubahDraft(d.id, { fisik: e.target.value })}
                        />
                      </td>
                      <td className={'num ' + (selisih !== null && selisih < 0 ? 'neg' : selisih !== null && selisih > 0 ? 'pos' : '')} data-testid={`selisih-${idx + 1}`}>
                        {selisih === null ? '—' : selisih}
                      </td>
                      <td>
                        <input
                          aria-label={`Keterangan baris ${idx + 1}`}
                          className="input !py-1 text-[12.5px]"
                          value={d.keterangan}
                          onChange={e => ubahDraft(d.id, { keterangan: e.target.value })}
                        />
                      </td>
                      <td className="text-right">
                        <button type="button" className="btn btn-ghost btn-xs text-red-600" aria-label={`Hapus baris ${idx + 1}`} onClick={() => setDrafts(l => l.filter(x => x.id !== d.id))}>
                          Hapus
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {error && <p className="error-text mt-3" role="alert">{error}</p>}

        <div className="mt-4 flex justify-end">
          <button type="submit" className="btn btn-primary" disabled={busy || !drafts.length}>
            <i className="fa-solid fa-check text-[11px]" /> {busy ? 'Menyimpan…' : 'Simpan Opname'}
          </button>
        </div>
      </form>

      <section className="card overflow-hidden" aria-label="Riwayat Opname">
        <div className="border-b border-line px-4 py-3">
          <p className="micro">Riwayat</p>
          <h2 className="mt-0.5 font-heading text-[15px] font-bold">Riwayat Opname</h2>
        </div>
        <DataTable
          columns={columns.map(c => ({
            ...c,
            searchText: c.key === 'kode' ? (r: OpnameRow) => `${r.kode} ${r.wadah}` : undefined
          }))}
          rows={riwayatQ.data ?? []}
          rowKey={r => String(r.rowIndex)}
          loading={riwayatQ.isLoading}
          error={riwayatQ.isError ? pesanError(riwayatQ.error) : undefined}
          onRetry={() => riwayatQ.refetch()}
          searchPlaceholder="Cari kode atau wadah…"
          emptyTitle="Belum ada opname"
          pageSize={10}
        />
      </section>

      <Modal open={!!edit} title={edit ? 'Edit Opname ' + edit.kode : 'Edit Opname'} onClose={() => setEdit(null)} width="max-w-md">
        {edit && (
          <form onSubmit={simpanEdit} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Kode" htmlFor="edit-opname-kode">
                <input id="edit-opname-kode" className="input" value={edit.kode} readOnly />
              </Field>
              <Field label="Wadah" htmlFor="edit-opname-wadah">
                <input id="edit-opname-wadah" className="input" value={edit.wadah} readOnly />
              </Field>
            </div>
            <Field label="Stok Sistem (read-only)" htmlFor="edit-opname-sistem">
              <input id="edit-opname-sistem" className="input" value={edit.stokSistem} readOnly />
            </Field>
            <Field label="Stok Fisik" htmlFor="edit-opname-fisik">
              <input id="edit-opname-fisik" type="number" min={0} className="input" value={eFisik} onChange={e => setEFisik(e.target.value)} inputMode="numeric" />
            </Field>
            <Field label="Keterangan" htmlFor="edit-opname-ket">
              <input id="edit-opname-ket" className="input" value={eKet} onChange={e => setEKet(e.target.value)} />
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
        title="Hapus Opname"
        message={hapus ? `Hapus baris opname ${hapus.kode} di ${hapus.wadah}? Stok akan dihitung ulang.` : ''}
        confirmLabel="Hapus"
        busy={busy}
        onConfirm={konfirmasiHapus}
        onCancel={() => setHapus(null)}
      />
    </div>
  );
}
