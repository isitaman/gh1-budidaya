import { useEffect, useRef } from 'react';

type Props = { clientId: string; onCredential: (credential: string) => void };

export default function GoogleSignIn({ clientId, onCredential }: Props) {
  const holder = useRef<HTMLDivElement>(null);
  const cbRef = useRef(onCredential);
  cbRef.current = onCredential;

  useEffect(() => {
    if (!clientId) return;
    const g = window.google;
    if (!g?.accounts?.id) return;
    g.accounts.id.initialize({
      client_id: clientId,
      callback: resp => { if (resp?.credential) cbRef.current(resp.credential); }
    });
    if (holder.current) {
      g.accounts.id.renderButton(holder.current, { theme: 'outline', size: 'large', width: 280, text: 'signin_with' });
    }
  }, [clientId]);

  if (!clientId) {
    return (
      <div className="rounded-lg border border-mustard/40 bg-mustard-soft/60 p-3" role="alert">
        <p className="text-[12.5px] font-semibold text-mustard-dark">Login Google belum dikonfigurasi</p>
        <p className="mt-0.5 text-[11.5px] font-light text-mist">
          Setel <code>VITE_GOOGLE_CLIENT_ID</code> pada build frontend dan Script Property <code>CLIENT_ID</code> di backend.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div ref={holder} className="flex min-h-[40px] items-center justify-center" />
      <button
        type="button"
        className="btn btn-outline w-full"
        onClick={() => { try { window.google?.accounts.id.prompt(); } catch { /* GIS belum termuat */ } }}
      >
        <i className="fa-brands fa-google text-[12px]" /> Masuk dengan Google
      </button>
      <p className="text-center text-[11px] font-light text-mist">Gunakan akun Google yang terdaftar di Master Users.</p>
    </div>
  );
}
