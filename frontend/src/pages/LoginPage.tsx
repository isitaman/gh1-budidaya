import { GOOGLE_CLIENT_ID } from '../config';
import { useAuth } from '../auth/AuthProvider';
import GoogleSignIn from '../auth/GoogleSignIn';

export default function LoginPage({ clientId = GOOGLE_CLIENT_ID }: { clientId?: string }) {
  const { login, authNotice } = useAuth();
  return (
    <div className="grid min-h-screen md:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-royal p-10 text-white md:flex md:flex-col md:justify-between">
        <div className="pointer-events-none absolute inset-0 bg-p3 bg-tile opacity-[.07]" style={{ '--thumb': '150px 210px' } as React.CSSProperties} aria-hidden="true" />
        <svg className="pointer-events-none absolute -bottom-10 -right-10 h-72 w-72 text-white/[.08]" aria-hidden="true"><use href="#ta-orchid" /></svg>
        <div className="relative flex items-center gap-3">
          <svg className="h-10 w-[86px]" aria-hidden="true"><use href="#ta-gram" /></svg>
          <div>
            <svg className="h-4 w-20 text-white" aria-hidden="true"><use href="#ta-word" /></svg>
            <p className="mt-1 text-[8px] font-medium uppercase tracking-[.2em] text-white/50">PT. Java Indo Arjuna</p>
          </div>
        </div>
        <div className="relative">
          <p className="micro text-white/60">Sistem Internal</p>
          <h1 className="mt-2 max-w-md font-heading text-4xl font-extrabold leading-tight tracking-tight">Budidaya Terpadu</h1>
          <p className="mt-3 max-w-sm text-[13px] font-light text-white/70">
            Monitoring stok, distribusi, penerimaan, perpindahan, splitting, opname, dan riwayat kode anggrek dalam satu tempat.
          </p>
        </div>
        <p className="relative text-[11px] font-light text-white/50">© 2026 PT Java Indo Arjuna</p>
      </section>

      <section className="flex items-center justify-center bg-canvas px-5 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-5 flex items-center gap-2 md:hidden">
            <svg className="h-8 w-[69px]" aria-hidden="true"><use href="#ta-gram" /></svg>
            <svg className="h-3.5 w-[70px] text-flame" aria-hidden="true"><use href="#ta-word" /></svg>
          </div>
          <div className="card p-6">
            <p className="micro">Akses Internal</p>
            <h2 className="mt-1 font-heading text-xl font-extrabold tracking-tight">Masuk</h2>
            <p className="mb-5 mt-1 text-[12px] font-light text-mist">Gunakan akun Google yang sudah didaftarkan admin.</p>
            {authNotice && (
              <div className="mb-4 rounded-lg border border-mustard/40 bg-mustard-soft/60 p-2.5 text-[12px] font-medium text-mustard-dark" role="alert">
                {authNotice}
              </div>
            )}
            <GoogleSignIn clientId={clientId} onCredential={login} />
          </div>
          <p className="mt-4 text-center text-[10.5px] font-light text-mist">Akses hanya untuk karyawan PT Java Indo Arjuna yang terdaftar.</p>
        </div>
      </section>
    </div>
  );
}
