import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { post } from '../../api/client';
import { useApiQuery } from '../../api/hooks';
import type { PenyesuaianRow, StokMinusData } from '../../api/types';
import ConfirmModal from '../../components/ConfirmModal';
import DataTable, { type Column } from '../../components/DataTable';
import Field from '../../components/Field';
import Modal from '../../components/Modal';
import { ErrorState, LoadingRows, StatCard, StatStrip } from '../../components/StateBlocks';
import { hariIni, intNonZero, pesanError } from '../../components/form';
import { useToast } from '../../components/ToastProvider';

type StokMinus = StokMinusData['daftar'][number];

export default function MinusPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const minusQ = useApiQuery<StokMinusData>(['minus'], 'getStokMinus');
  const riwayatQ = useApiQuery<PenyesuaianRow[]>(['penyesuaian'], 'getRiwayatPenyesuaian');
  const data = minusQ.data;

  const [buat, setBuat] = useState<StokMinus | null>(null);
  const [jumlah, setJumlah] = useState('');
  const [keterangan, setKeterangan] = useState('');
  const [buatError, setBuatError] = useState('');

  const [edit, setEdit] = useState<PenyesuaianRow | null>(null);
  const [eJumlah, setEJumlah] = useState('');
  const [eKet, setEKet] = useState('');
  const [eError, setEError] = useState('');

  const [setujui, setSetujui] = useState<PenyesuaianRow | null>(null);
  const [hapus, setHapus] = useState<PenyesuaianRow | null>(null);
  const [busy, setBusy] = useState(false);

  function refreshAll() {
    qc.invalidateQueries({ queryKey: ['minus'] });
    qc.invalidateQueries({ queryKey: ['penyesuaian'] });
    qc.invalidateQueries({ queryKey: ['stok'] });
  }

  function bukaBuat(row: StokMinus) {
    setBuat(row);
    setJumlah('');
    setKeterangan('');
    setBuatError('');
  }

  async function submitBuat(e: React.FormEvent) {
    e.preventDefault();
    if (!buat) return;
    try {
      const j = intNonZero(jumlah, 'Jumlah Penyesuaian');
      setBuatError('');
      setBusy(true);
      await post('simpanPenyesuaian', {
        tanggal: hariIni(),
        kode: buat.kode,
        wadah: buat.wadah,
        jumlah: j,
        keterangan: keterangan.trim()
      });
      toast('Penyesuaian disimpan.');
      setBuat(null);
      refreshAll();
    } catch (err) {
      setBuatError(pesanError(err));
    } finally {
      setBusy(false);
    }
  }

  async function submitEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!edit) return;
    try {
      const j = intNonZero(eJumlah, 'Jumlah Penyesuaian');
      setEError('');
      setBusy(true);
      await post('ubahPenyesuaian', {
        rowIndex: edit.rowIndex,
        data: { kode: edit.kode, wadah: edit.wadah, jumlah: j, keterangan: eKet.trim() }
      });
      toast('Penyesuaian diperbarui.');
      setEdit(null);
      refreshAll();
    } catch (err) {
      setEError(pesanError(err));
    } finally {
      setBusy(false);
    }
  }

  async function konfirmasiSetujui() {
    if (!setujui) return;
    setBusy(true);
    try {
      await post('setujuiPenyesuaian', {
        rowIndex: setujui.rowIndex,
        lama: { kode: setujui.kode, wadah: setujui.wadah, jumlah: setujui.jumlah }
      });
      toast('Penyesuaian disetujui.');
      setSetujui(null);
      refreshAll();
    } catch (err) {
      toast(pesanError(err), 'gagal');
      setSetujui(null);
      if (err && typeof err === 'object' && (err as { code?: string }).code === 'DATA_BERUBAH') {
        qc.invalidateQueries({ queryKey: ['penyesuaian'] });
      }
    } finally {
      setBusy(false);
    }
  }

  async function konfirmasiHapus() {
    if (!hapus) return;
    setBusy(true);
    try {
      await post('hapusPenyesuaian', {
        rowIndex: hapus.rowIndex,
        lama: { kode: hapus.kode, wadah: hapus.wadah }
      });
      toast('Penyesuaian dihapus.');
      setHapus(null);
      refreshAll();
    } catch (err) {
      toast(pesanError(err), 'gagal');
      setHapus(null);
      if (err && typeof err === 'object' && (err as { code?: string }).code === 'DATA_BERUBAH') {
        qc.invalidateQueries({ queryKey: ['penyesuaian'] });
      }
    } finally {
      setBusy(false);
    }
  }

  const minusCols: Column<StokMinus>[] = [
    { key: 'kode', label: 'Kode', render: r => <span className="font-semibold">{r.kode}</span> },
    { key: 'nama', label: 'Nama Produk', render: r => r.nama || '—' },
    { key: 'wadah', label: 'Wadah', render: r => r.wadah },
    { key: 'fase', label: 'Fase', render: r => (r.fase ? <span className="badge badge-neutral">{r.fase}</span> : '—') },
    { key: 'sisa', label: 'Sisa', align: 'right', render: r => <span className="neg">{r.sisa}</span> },
    {
      key: 'aksi',
      label: 'Aksi',
      align: 'right',
      render: r => (
        <button type="button" className="btn btn-primary btn-xs" aria-label={`Buat Penyesuaian ${r.kode} ${r.wadah}`} onClick={() => bukaBuat(r)}>
          Buat Penyesuaian
        </button>
      )
    }
  ];

  const riwayatCols: Column<PenyesuaianRow>[] = [
    { key: 'tanggal', label: 'Tanggal', render: r => <span className="text-[11.5px] text-mist">{r.tanggal ? r.tanggal.slice(0, 10) : '—'}</span> },
    { key: 'kode', label: 'Kode', render: r => <span className="font-semibold">{r.kode}</span> },
    { key: 'namaProduk', label: 'Nama', render: r => r.namaProduk || '—' },
    { key: 'wadah', label: 'Wadah', render: r => r.wadah },
    { key: 'jumlah', label: 'Jumlah', align: 'right', render: r => <span className={r.jumlah < 0 ? 'neg' : 'pos'}>{r.jumlah}</span> },
    { key: 'keterangan', label: 'Keterangan', render: r => <span className="text-[11.5px] text-mist">{r.keterangan || '—'}</span> },
    {
      key: 'status',
      label: 'Status',
      render: r => (
        <span className={'badge ' + (r.status.toLowerCase() === 'pending' ? 'badge-warning' : 'badge-success')}>
          {r.status}
        </span>
      )
    },
    {
      key: 'aksi',
      label: 'Aksi',
      align: 'right',
      render: r => {
        const pending = r.status.toLowerCase() === 'pending';
        return (
          <div className="flex flex-wrap justify-end gap-1">
            {pending && (
              <>
                <button type="button" className="btn btn-accent btn-xs" aria-label={`Setujui penyesuaian ${r.kode} ${r.rowIndex}`} onClick={() => setSetujui(r)}>Setujui</button>
                <button
                  type="button"
                  className="btn btn-outline btn-xs"
                  aria-label={`Edit penyesuaian ${r.kode} ${r.rowIndex}`}
                  onClick={() => { setEdit(r); setEJumlah(String(r.jumlah)); setEKet(r.keterangan || ''); setEError(''); }}
                >
                  Edit
                </button>
              </>
            )}
            <button type="button" className="btn btn-ghost btn-xs text-red-600" aria-label={`Hapus penyesuaian ${r.kode} ${r.rowIndex}`} onClick={() => setHapus(r)}>Hapus</button>
          </div>
        );
      }
    }
  ];

  return (
    <div>
      <div className="mb-4">
        <p className="micro mb-0.5">Audit Stok</p>
        <h1 className="font-heading text-xl font-extrabold tracking-tight">Stok Minus</h1>
        <p className="mt-0.5 text-[11.5px] font-light text-mist">Daftar stok minus dan pengajuan penyesuaian yang perlu disetujui.</p>
      </div>

      <div className="mb-4">
        {minusQ.isLoading ? (
          <div className="card"><LoadingRows rows={2} /></div>
        ) : minusQ.isError ? (
          <ErrorState message={pesanError(minusQ.error)} onRetry={() => minusQ.refetch()} />
        ) : (
          <StatStrip>
            <StatCard label="Produk Minus" value={data?.totalProdukMinus ?? 0} tone={(data?.totalProdukMinus ?? 0) > 0 ? 'danger' : 'default'} />
            <StatCard label="Total Minus" value={data?.totalMinus ?? 0} tone={(data?.totalMinus ?? 0) > 0 ? 'danger' : 'default'} />
            <StatCard label="Penyesuaian Pending" value={data?.penyesuaianPending ?? 0} tone={(data?.penyesuaianPending ?? 0) > 0 ? 'warning' : 'default'} />
          </StatStrip>
        )}
      </div>

      <section className="card mb-4 overflow-hidden" aria-label="Daftar Stok Minus">
        <div className="border-b border-line px-4 py-3">
          <p className="micro">Ringkasan</p>
          <h2 className="mt-0.5 font-heading text-[15px] font-bold">Daftar Stok Minus</h2>
        </div>
        <DataTable
          columns={minusCols.map(c => ({ ...c, searchText: c.key === 'kode' ? (r: StokMinus) => `${r.kode} ${r.nama} ${r.wadah}` : undefined }))}
          rows={data?.daftar ?? []}
          rowKey={r => r.kode + '|' + r.wadah}
          loading={minusQ.isLoading}
          error={minusQ.isError ? pesanError(minusQ.error) : undefined}
          onRetry={() => minusQ.refetch()}
          searchPlaceholder="Cari kode, nama, wadah…"
          emptyTitle="Tidak ada stok minus"
          emptyText="Semua sisa stok wadah saat ini non-negatif."
          pageSize={10}
        />
      </section>

      <section className="card overflow-hidden" aria-label="Riwayat Penyesuaian">
        <div className="border-b border-line px-4 py-3">
          <p className="micro">Riwayat</p>
          <h2 className="mt-0.5 font-heading text-[15px] font-bold">Riwayat Penyesuaian</h2>
        </div>
        <DataTable
          columns={riwayatCols.map(c => ({ ...c, searchText: c.key === 'kode' ? (r: PenyesuaianRow) => `${r.kode} ${r.namaProduk} ${r.wadah}` : undefined }))}
          rows={riwayatQ.data ?? []}
          rowKey={r => String(r.rowIndex)}
          loading={riwayatQ.isLoading}
          error={riwayatQ.isError ? pesanError(riwayatQ.error) : undefined}
          onRetry={() => riwayatQ.refetch()}
          searchPlaceholder="Cari kode, nama, wadah…"
          emptyTitle="Belum ada penyesuaian"
          pageSize={5}
        />
      </section>

      <Modal open={!!buat} title={buat ? 'Buat Penyesuaian ' + buat.kode : 'Buat Penyesuaian'} subtitle={buat ? 'Wadah: ' + buat.wadah : ''} onClose={() => setBuat(null)} width="max-w-md">
        {buat && (
          <form onSubmit={submitBuat} className="space-y-3">
            <Field label="Kode" htmlFor="minus-kode">
              <input id="minus-kode" className="input" value={buat.kode} readOnly />
            </Field>
            <Field label="Wadah" htmlFor="minus-wadah">
              <input id="minus-wadah" className="input" value={buat.wadah} readOnly />
            </Field>
            <Field label="Jumlah Penyesuaian" htmlFor="minus-jumlah" hint="Bilangan bulat != 0; positif menambah stok, negatif mengurangi.">
              <input id="minus-jumlah" type="number" className="input" value={jumlah} onChange={e => setJumlah(e.target.value)} placeholder="cth: 5 atau -5" />
            </Field>
            <Field label="Keterangan" htmlFor="minus-ket">
              <input id="minus-ket" className="input" value={keterangan} onChange={e => setKeterangan(e.target.value)} placeholder="opsional" />
            </Field>
            {buatError && <p className="error-text" role="alert">{buatError}</p>}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" className="btn btn-ghost" onClick={() => setBuat(null)} disabled={busy}>Batal</button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                <i className="fa-solid fa-check text-[11px]" /> {busy ? 'Menyimpan…' : 'Simpan Penyesuaian'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={!!edit} title={edit ? 'Edit Penyesuaian ' + edit.kode : 'Edit'} subtitle={edit ? 'Wadah: ' + edit.wadah : ''} onClose={() => setEdit(null)} width="max-w-md">
        {edit && (
          <form onSubmit={submitEdit} className="space-y-3">
            <Field label="Jumlah Penyesuaian" htmlFor="edit-minus-jumlah">
              <input id="edit-minus-jumlah" type="number" className="input" value={eJumlah} onChange={e => setEJumlah(e.target.value)} />
            </Field>
            <Field label="Keterangan" htmlFor="edit-minus-ket">
              <input id="edit-minus-ket" className="input" value={eKet} onChange={e => setEKet(e.target.value)} />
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
        open={!!setujui}
        title="Setujui Penyesuaian"
        tone="primary"
        confirmLabel="Setujui"
        busy={busy}
        message={setujui ? `Setujui penyesuaian ${setujui.kode} di ${setujui.wadah} sebesar ${setujui.jumlah}? Stok akan dihitung ulang.` : ''}
        onConfirm={konfirmasiSetujui}
        onCancel={() => setSetujui(null)}
      />

      <ConfirmModal
        open={!!hapus}
        title="Hapus Penyesuaian"
        message={hapus ? `Hapus penyesuaian ${hapus.kode} di ${hapus.wadah} (${hapus.jumlah})?` : ''}
        confirmLabel="Hapus"
        busy={busy}
        onConfirm={konfirmasiHapus}
        onCancel={() => setHapus(null)}
      />
    </div>
  );
}
