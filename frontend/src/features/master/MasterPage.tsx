import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { post } from '../../api/client';
import { useApiQuery } from '../../api/hooks';
import type { MasterData } from '../../api/types';
import ConfirmModal from '../../components/ConfirmModal';
import Field from '../../components/Field';
import Modal from '../../components/Modal';
import { EmptyState, ErrorState, LoadingRows } from '../../components/StateBlocks';
import { pesanError, wajib } from '../../components/form';
import { useToast } from '../../components/ToastProvider';

type EditState = { kind: 'fase' | 'media' | 'pot'; lama: string; baru: string; fase: string };
type HapusState = { action: string; payload: Record<string, unknown>; judul: string; pesan: string };

export default function MasterPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useApiQuery<MasterData>(['master'], 'getMasterData');

  const [newFase, setNewFase] = useState('');
  const [newMedia, setNewMedia] = useState('');
  const [newPot, setNewPot] = useState({ nama: '', fase: '' });
  const [newWadah, setNewWadah] = useState({ pot: '', media: '' });
  const [edit, setEdit] = useState<EditState | null>(null);
  const [editError, setEditError] = useState('');
  const [hapus, setHapus] = useState<HapusState | null>(null);
  const [busy, setBusy] = useState(false);

  const m = useMutation({
    mutationFn: (v: { action: string; payload: Record<string, unknown> }) => post(v.action, v.payload),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ['master'] });
      toast('Data master diperbarui.');
      void v;
    },
    onError: e => toast(pesanError(e), 'gagal')
  });

  function kirim(action: string, payload: Record<string, unknown>, after?: () => void) {
    m.mutate({ action, payload }, { onSuccess: () => after?.() });
  }

  function submitTambahFase(e: React.FormEvent) {
    e.preventDefault();
    try {
      kirim('tambahFase', { nama: wajib(newFase, 'Fase') }, () => setNewFase(''));
    } catch (err) {
      toast(pesanError(err), 'gagal');
    }
  }

  function submitTambahMedia(e: React.FormEvent) {
    e.preventDefault();
    try {
      kirim('tambahMedia', { nama: wajib(newMedia, 'Media Tanam') }, () => setNewMedia(''));
    } catch (err) {
      toast(pesanError(err), 'gagal');
    }
  }

  function submitTambahPot(e: React.FormEvent) {
    e.preventDefault();
    try {
      const nama = wajib(newPot.nama, 'Pot');
      const fase = wajib(newPot.fase, 'Fase');
      kirim('tambahPot', { nama, fase }, () => setNewPot({ nama: '', fase: '' }));
    } catch (err) {
      toast(pesanError(err), 'gagal');
    }
  }

  function submitTambahWadah(e: React.FormEvent) {
    e.preventDefault();
    try {
      const pot = wajib(newWadah.pot, 'Pot');
      const media = wajib(newWadah.media, 'Media Tanam');
      kirim('tambahWadah', { pot, media }, () => setNewWadah({ pot: '', media: '' }));
    } catch (err) {
      toast(pesanError(err), 'gagal');
    }
  }

  function simpanEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!edit) return;
    try {
      const baru = wajib(edit.baru, edit.kind === 'fase' ? 'Fase' : edit.kind === 'media' ? 'Media Tanam' : 'Pot');
      if (edit.kind === 'pot') {
        kirim('ubahPot', { lama: edit.lama, baru, fase: wajib(edit.fase, 'Fase') }, () => setEdit(null));
      } else {
        kirim(edit.kind === 'fase' ? 'ubahFase' : 'ubahMedia', { lama: edit.lama, baru }, () => setEdit(null));
      }
    } catch (err) {
      toast(pesanError(err), 'gagal');
    }
  }

  function konfirmasiHapus() {
    if (!hapus) return;
    setBusy(true);
    m.mutate(
      { action: hapus.action, payload: hapus.payload },
      { onSettled: () => { setBusy(false); setHapus(null); } }
    );
  }

  if (q.isLoading) return <div className="card"><LoadingRows rows={6} /></div>;
  if (q.isError || !q.data) {
    return <ErrorState message={pesanError(q.error || new Error('Gagal memuat master data'))} onRetry={() => q.refetch()} />;
  }
  const data = q.data;

  return (
    <div>
      <div className="mb-4">
        <p className="micro mb-0.5">Master Data</p>
        <h1 className="font-heading text-xl font-extrabold tracking-tight">Master Data</h1>
        <p className="mt-0.5 text-[11.5px] font-light text-mist">Kelola Fase, Pot, Media Tanam, dan Wadah Tanam (Pot + Media Tanam).</p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* FASE */}
        <section className="card flex flex-col" aria-label="Master Fase">
          <div className="border-b border-line px-4 py-3">
            <p className="micro">Master</p>
            <h2 className="mt-0.5 font-heading text-[15px] font-bold">Fase Pertumbuhan</h2>
          </div>
          <form onSubmit={submitTambahFase} className="flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
            <Field label="Nama fase baru" htmlFor="fase-baru" className="min-w-[180px] flex-1">
              <input id="fase-baru" className="input" value={newFase} onChange={e => setNewFase(e.target.value)} placeholder="cth: Dewasa" />
            </Field>
            <button type="submit" className="btn btn-primary" disabled={m.isPending}>
              <i className="fa-solid fa-plus text-[11px]" /> Tambah Fase
            </button>
          </form>
          <ul className="divide-y divide-line/70">
            {data.fase.map(f => (
              <li key={f} className="flex items-center gap-2 px-4 py-2">
                <span className="flex-1 text-[12.5px] font-medium">{f}</span>
                <button type="button" className="btn btn-outline btn-xs" aria-label={`Ubah fase ${f}`} onClick={() => { setEditError(''); setEdit({ kind: 'fase', lama: f, baru: f, fase: '' }); }}>Ubah</button>
                <button type="button" className="btn btn-ghost btn-xs text-red-600" aria-label={`Hapus fase ${f}`} onClick={() => setHapus({ action: 'hapusFase', payload: { nama: f }, judul: 'Hapus Fase', pesan: `Hapus fase "${f}"? Fase yang masih dipakai Pot akan ditolak server.` })}>Hapus</button>
              </li>
            ))}
            {data.fase.length === 0 && <li className="px-4 py-4"><EmptyState title="Belum ada fase" /></li>}
          </ul>
        </section>

        {/* MEDIA */}
        <section className="card flex flex-col" aria-label="Master Media Tanam">
          <div className="border-b border-line px-4 py-3">
            <p className="micro">Master</p>
            <h2 className="mt-0.5 font-heading text-[15px] font-bold">Media Tanam</h2>
          </div>
          <form onSubmit={submitTambahMedia} className="flex flex-wrap items-end gap-2 border-b border-line px-4 py-3">
            <Field label="Nama media tanam baru" htmlFor="media-baru" className="min-w-[180px] flex-1">
              <input id="media-baru" className="input" value={newMedia} onChange={e => setNewMedia(e.target.value)} placeholder="cth: Pakis" />
            </Field>
            <button type="submit" className="btn btn-primary" disabled={m.isPending}>
              <i className="fa-solid fa-plus text-[11px]" /> Tambah Media Tanam
            </button>
          </form>
          <ul className="divide-y divide-line/70">
            {data.media.map(md => (
              <li key={md} className="flex items-center gap-2 px-4 py-2">
                <span className="flex-1 text-[12.5px] font-medium">{md}</span>
                <button type="button" className="btn btn-outline btn-xs" aria-label={`Ubah media ${md}`} onClick={() => { setEditError(''); setEdit({ kind: 'media', lama: md, baru: md, fase: '' }); }}>Ubah</button>
                <button type="button" className="btn btn-ghost btn-xs text-red-600" aria-label={`Hapus media ${md}`} onClick={() => setHapus({ action: 'hapusMedia', payload: { nama: md }, judul: 'Hapus Media Tanam', pesan: `Hapus media tanam "${md}"? Media yang masih dipakai Wadah Tanam akan ditolak server.` })}>Hapus</button>
              </li>
            ))}
            {data.media.length === 0 && <li className="px-4 py-4"><EmptyState title="Belum ada media tanam" /></li>}
          </ul>
        </section>

        {/* POT */}
        <section className="card flex flex-col" aria-label="Master Pot">
          <div className="border-b border-line px-4 py-3">
            <p className="micro">Master</p>
            <h2 className="mt-0.5 font-heading text-[15px] font-bold">Pot</h2>
          </div>
          <form onSubmit={submitTambahPot} className="grid gap-2 border-b border-line px-4 py-3 sm:grid-cols-[1fr_140px_auto] sm:items-end">
            <Field label="Nama pot baru" htmlFor="pot-baru">
              <input id="pot-baru" className="input" value={newPot.nama} onChange={e => setNewPot({ ...newPot, nama: e.target.value })} placeholder="cth: netpot 5cm" />
            </Field>
            <Field label="Fase pot baru" htmlFor="pot-fase">
              <select id="pot-fase" className="input" value={newPot.fase} onChange={e => setNewPot({ ...newPot, fase: e.target.value })}>
                <option value="">Pilih fase</option>
                {data.fase.map(f => <option key={f} value={f}>{f}</option>)}
              </select>
            </Field>
            <button type="submit" className="btn btn-primary" disabled={m.isPending}>
              <i className="fa-solid fa-plus text-[11px]" /> Tambah Pot
            </button>
          </form>
          <ul className="divide-y divide-line/70">
            {data.pot.map(p => (
              <li key={p.pot} className="flex items-center gap-2 px-4 py-2">
                <span className="flex-1 text-[12.5px] font-medium">
                  {p.pot} <span className="badge badge-neutral ml-1">{p.fase}</span>
                </span>
                <button type="button" className="btn btn-outline btn-xs" aria-label={`Ubah pot ${p.pot}`} onClick={() => { setEditError(''); setEdit({ kind: 'pot', lama: p.pot, baru: p.pot, fase: p.fase }); }}>Ubah</button>
                <button type="button" className="btn btn-ghost btn-xs text-red-600" aria-label={`Hapus pot ${p.pot}`} onClick={() => setHapus({ action: 'hapusPot', payload: { nama: p.pot }, judul: 'Hapus Pot', pesan: `Hapus pot "${p.pot}"? Pot yang masih dipakai Wadah Tanam akan ditolak server.` })}>Hapus</button>
              </li>
            ))}
            {data.pot.length === 0 && <li className="px-4 py-4"><EmptyState title="Belum ada pot" /></li>}
          </ul>
        </section>

        {/* WADAH */}
        <section className="card flex flex-col" aria-label="Master Wadah Tanam">
          <div className="border-b border-line px-4 py-3">
            <p className="micro">Master</p>
            <h2 className="mt-0.5 font-heading text-[15px] font-bold">Wadah Tanam</h2>
          </div>
          <form onSubmit={submitTambahWadah} className="grid gap-2 border-b border-line px-4 py-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Field label="Pot untuk wadah baru" htmlFor="wadah-pot">
              <select id="wadah-pot" className="input" value={newWadah.pot} onChange={e => setNewWadah({ ...newWadah, pot: e.target.value })}>
                <option value="">Pilih pot</option>
                {data.pot.map(p => <option key={p.pot} value={p.pot}>{p.pot}</option>)}
              </select>
            </Field>
            <Field label="Media untuk wadah baru" htmlFor="wadah-media">
              <select id="wadah-media" className="input" value={newWadah.media} onChange={e => setNewWadah({ ...newWadah, media: e.target.value })}>
                <option value="">Pilih media</option>
                {data.media.map(md => <option key={md} value={md}>{md}</option>)}
              </select>
            </Field>
            <button type="submit" className="btn btn-primary" disabled={m.isPending}>
              <i className="fa-solid fa-plus text-[11px]" /> Tambah Wadah
            </button>
          </form>
          <ul className="divide-y divide-line/70">
            {data.wadah.map(w => (
              <li key={w.wadah} className="flex items-center gap-2 px-4 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-medium">{w.wadah}</p>
                  <p className="text-[10.5px] font-light text-mist">Pot: {w.pot} · Media: {w.media} · Fase: {w.fase}</p>
                </div>
                <button type="button" className="btn btn-ghost btn-xs text-red-600" aria-label={`Hapus wadah ${w.wadah}`} onClick={() => setHapus({ action: 'hapusWadah', payload: { nama: w.wadah }, judul: 'Hapus Wadah Tanam', pesan: `Hapus wadah "${w.wadah}"? Wadah yang sudah dipakai transaksi akan ditolak server.` })}>Hapus</button>
              </li>
            ))}
            {data.wadah.length === 0 && <li className="px-4 py-4"><EmptyState title="Belum ada wadah tanam" text="Wadah = Pot + Media Tanam." /></li>}
          </ul>
        </section>
      </div>

      <Modal
        open={!!edit}
        title={edit ? (edit.kind === 'fase' ? 'Ubah Fase' : edit.kind === 'media' ? 'Ubah Media Tanam' : 'Ubah Pot') : ''}
        onClose={() => setEdit(null)}
        width="max-w-md"
      >
        {edit && (
          <form onSubmit={simpanEdit} className="space-y-3.5">
            <Field label={edit.kind === 'fase' ? 'Nama fase' : edit.kind === 'media' ? 'Nama media tanam' : 'Nama pot'} htmlFor="edit-nama" error={editError}>
              <input id="edit-nama" className="input" value={edit.baru} onChange={e => setEdit({ ...edit, baru: e.target.value })} />
            </Field>
            {edit.kind === 'pot' && (
              <Field label="Fase pot" htmlFor="edit-fase">
                <select id="edit-fase" className="input" value={edit.fase} onChange={e => setEdit({ ...edit, fase: e.target.value })}>
                  {data.fase.map(f => <option key={f} value={f}>{f}</option>)}
                </select>
              </Field>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" className="btn btn-ghost" onClick={() => setEdit(null)}>Batal</button>
              <button type="submit" className="btn btn-primary" disabled={m.isPending}>
                <i className="fa-solid fa-check text-[11px]" /> Simpan
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={!!hapus}
        title={hapus?.judul || ''}
        message={hapus?.pesan || ''}
        confirmLabel="Hapus"
        busy={busy}
        onConfirm={konfirmasiHapus}
        onCancel={() => setHapus(null)}
      />
    </div>
  );
}
