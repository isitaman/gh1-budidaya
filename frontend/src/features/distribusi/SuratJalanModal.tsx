import { useRef } from 'react';
import Modal from '../../components/Modal';

type Props = {
  open: boolean;
  title: string;
  html: string;
  busy?: boolean;
  onClose: () => void;
  onDownload: () => void;
};

export default function SuratJalanModal({ open, title, html, busy, onClose, onDownload }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  return (
    <Modal
      open={open}
      title={title || 'Surat Jalan'}
      subtitle="Pratinjau surat jalan. Cetak dari browser atau unduh PDF."
      onClose={onClose}
      width="max-w-4xl"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Tutup</button>
          <button type="button" className="btn btn-outline" onClick={() => frame.current?.contentWindow?.print()} disabled={!html}>
            <i className="fa-solid fa-print text-[11px]" /> Cetak
          </button>
          <button type="button" className="btn btn-primary" onClick={onDownload} disabled={busy || !html}>
            <i className="fa-solid fa-download text-[11px]" /> {busy ? 'Menyiapkan…' : 'Unduh PDF'}
          </button>
        </>
      }
    >
      {html ? (
        <iframe ref={frame} title="Pratinjau Surat Jalan" srcDoc={html} sandbox="allow-same-origin" referrerPolicy="no-referrer" className="h-[64vh] w-full rounded-lg border border-line bg-white" />
      ) : (
        <p className="py-6 text-center text-[12.5px] text-mist">Memuat pratinjau…</p>
      )}
    </Modal>
  );
}
