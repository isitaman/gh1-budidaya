import { useMemo, useState } from 'react';
import { post } from '../../api/client';
import { useApiQuery } from '../../api/hooks';
import type { KatalogItem, RiwayatKode } from '../../api/types';
import Field from '../../components/Field';
import { EmptyState, ErrorState, LoadingRows } from '../../components/StateBlocks';
import { formatAngka, formatTgl, pesanError, wajib } from '../../components/form';

export default function RiwayatPage() {
  const katalogQ = useApiQuery<KatalogItem[]>(['katalog'], 'getKatalogList');
  const katalog = katalogQ.data ?? [];

  const [kodeInput, setKodeInput] = useState('');
  const [kodeAktif, setKodeAktif] = useState('');
  const [data, setData] = useState<RiwayatKode | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fWadah, setFWadah] = useState('');

  async function muat(kode: string) {
    setLoading(true);
    setError('');
    try {
      const res = await post<RiwayatKode>('getRiwayatKode', { kode });
      setData(res);
      setKodeAktif(kode);
      setFWadah('');
    } catch (e) {
      setError(pesanError(e));
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const kode = wajib(kodeInput, 'Kode').toUpperCase();
      if (!katalog.some(k => k.kode.toUpperCase() === kode)) {
        setError('Kode tidak ditemukan di katalog: ' + kode);
        setData(null);
        return;
      }
      await muat(kode);
    } catch (err) {
      setError(pesanError(err));
    }
  }

  const wadahUnik = useMemo(
    () => Array.from(new Set((data?.baris ?? []).map(b => b.wadah).filter(Boolean))).sort(),
    [data]
  );
  const baris = useMemo(
    () => (data?.baris ?? []).filter(b => !fWadah || b.wadah === fWadah),
    [data, fWadah]
  );

  return (
    <div>
      <div className="mb-4">
        <p className="micro mb-0.5">Laporan</p>
        <h1 className="font-heading text-xl font-extrabold tracking-tight">Riwayat Kode</h1>
        <p className="mt-0.5 text-[11.5px] font-light text-mist">Jejak seluruh mutasi untuk satu kode produk beserta saldo per wadah.</p>
      </div>

      <form onSubmit={submit} className="card mb-4 p-4">
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Kode Produk" htmlFor="riwayat-kode" className="min-w-[200px] flex-1 sm:max-w-xs">
            <input
              id="riwayat-kode"
              list="katalog-riwayat"
              className="input"
              value={kodeInput}
              onChange={e => setKodeInput(e.target.value)}
              placeholder="cth: K1"
              disabled={loading}
            />
            <datalist id="katalog-riwayat">
              {katalog.map(k => <option key={k.kode} value={k.kode}>{k.nama}</option>)}
            </datalist>
          </Field>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            <i className="fa-solid fa-magnifying-glass text-[11px]" /> {loading ? 'Memuat…' : 'Tampilkan'}
          </button>
          {kodeAktif && (
            <button type="button" className="btn btn-outline" onClick={() => muat(kodeAktif)} disabled={loading}>
              <i className="fa-solid fa-rotate-right text-[11px]" /> Refresh
            </button>
          )}
        </div>
      </form>

      {error && <div className="mb-4"><ErrorState message={error} /></div>}

      {loading && !data && <div className="card"><LoadingRows rows={5} /></div>}

      {!loading && !error && !data && (
        <EmptyState title="Pilih kode produk" text="Masukkan kode lalu klik Tampilkan untuk melihat riwayat mutasinya." />
      )}

      {data && (
        <>
          <div className="card mb-4 flex flex-wrap items-center gap-3 p-4">
            <div className="mr-auto">
              <p className="micro">Kode {kodeAktif}</p>
              <p className="mt-0.5 font-heading text-[24px] font-extrabold leading-none">{formatAngka(data.totalStok)}</p>
              <p className="text-[11px] font-light text-mist">Total stok saat ini</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {data.perWadah.length === 0 && <span className="text-[11.5px] font-light text-mist">Belum ada saldo per wadah.</span>}
              {data.perWadah.map(p => (
                <span key={p.wadah} className={'badge ' + (p.sisa < 0 ? 'badge-danger' : 'badge-success')}>
                  {p.wadah}{p.fase ? ' · ' + p.fase : ''} · {p.sisa}
                </span>
              ))}
            </div>
          </div>

          <section className="card overflow-hidden" aria-label="Tabel Riwayat Kode">
            <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
              <h2 className="mr-auto font-heading text-[15px] font-bold">Mutasi</h2>
              <select aria-label="Filter wadah riwayat" className="input !w-auto !py-1.5 text-[12px]" value={fWadah} onChange={e => setFWadah(e.target.value)}>
                <option value="">Semua wadah</option>
                {wadahUnik.map(w => <option key={w} value={w}>{w}</option>)}
              </select>
            </div>
            {baris.length === 0 ? (
              <div className="p-4"><EmptyState title="Belum ada mutasi" text={fWadah ? 'Tidak ada mutasi pada wadah ini.' : 'Kode ini belum memiliki mutasi.'} /></div>
            ) : (
              <div className="tbl-wrap">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Tanggal</th>
                      <th>Wadah</th>
                      <th>Fase</th>
                      <th>Jenis</th>
                      <th>Keterangan</th>
                      <th className="num">Masuk</th>
                      <th className="num">Keluar</th>
                      <th className="num">Sisa Wadah</th>
                      <th>Referensi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {baris.map((b, i) => (
                      <tr key={i}>
                        <td className="whitespace-nowrap text-[11.5px] text-mist">{formatTgl(b.tanggal) || '—'}</td>
                        <td>{b.wadah}</td>
                        <td>{b.fase ? <span className="badge badge-neutral">{b.fase}</span> : '—'}</td>
                        <td><span className="badge badge-neutral">{b.jenis}</span></td>
                        <td className="max-w-xs text-[11.5px] text-mist">{b.keterangan || '—'}</td>
                        <td className="num">{b.masuk || '—'}</td>
                        <td className="num">{b.keluar || '—'}</td>
                        <td className="num"><span className={b.sisaWadah < 0 ? 'neg' : ''}>{b.sisaWadah}</span></td>
                        <td className="whitespace-nowrap text-[11.5px] text-mist">{b.referensi || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
