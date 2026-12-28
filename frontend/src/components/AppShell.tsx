import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { NAV_ITEMS } from '../config';

export type ShellUser = { email: string; nama: string };

type Props = { user: ShellUser; onLogout: () => void; children: React.ReactNode };

function inisial(nama: string): string {
  const parts = nama.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[1][0] : '')).toUpperCase();
}

export default function AppShell({ user, onLogout, children }: Props) {
  const [hidden, setHidden] = useState(() => localStorage.getItem('javina-sidebar') === 'hidden');
  const [drawer, setDrawer] = useState(false);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    document.body.classList.toggle('sidebar-hidden', hidden);
    localStorage.setItem('javina-sidebar', hidden ? 'hidden' : 'shown');
  }, [hidden]);

  useEffect(() => {
    document.body.classList.toggle('sidebar-open', drawer);
    return () => { document.body.classList.remove('sidebar-open'); };
  }, [drawer]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setDrawer(false); setMenu(false); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const toggleSidebar = () => {
    if (window.matchMedia('(min-width: 768px)').matches) setHidden(h => !h);
    else setDrawer(d => !d);
  };

  const groups: Array<'Operasional' | 'Laporan & Master'> = ['Operasional', 'Laporan & Master'];

  return (
    <>
      <aside id="sidebar" className="fixed inset-y-0 left-0 z-40 flex w-60 flex-col bg-royal text-white" aria-label="Menu navigasi utama">
        <div className="pointer-events-none absolute inset-0 bg-p3 bg-tile opacity-[.05]" style={{ ['--thumb' as string]: '110px 153px' }} aria-hidden="true" />
        <div className="relative flex h-12 shrink-0 items-center gap-2.5 border-b border-white/10 px-3.5">
          <svg className="h-7 w-[60px] shrink-0" aria-hidden="true"><use href="#ta-gram" /></svg>
          <div className="min-w-0 flex-1">
            <svg className="h-[12px] w-[60px] text-white" aria-hidden="true"><use href="#ta-word" /></svg>
            <p className="mt-1 text-[7.5px] font-medium uppercase tracking-[.2em] text-white/45">PT. Java Indo Arjuna</p>
            <span className="mt-1 block h-[2.5px] w-7 rounded-full bg-flame" />
          </div>
          <button type="button" onClick={() => setDrawer(false)} className="ml-auto rounded-md p-1.5 text-white/60 hover:bg-white/10 hover:text-white md:hidden" aria-label="Tutup menu">
            <i className="fa-solid fa-xmark text-xs" />
          </button>
        </div>

        <nav className="relative flex-1 overflow-y-auto px-2.5 pb-3">
          {groups.map(group => (
            <div key={group}>
              <p className="nav-label">{group}</p>
              <div className="space-y-px">
                {NAV_ITEMS.filter(i => i.group === group).map(item => (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={() => setDrawer(false)}
                    className={({ isActive }) => 'nav-item' + (isActive ? ' active' : '')}
                  >
                    <i className={`fa-solid ${item.icon} w-4 text-center text-[12px]`} />
                    <span>{item.label}</span>
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="relative shrink-0 border-t border-white/10">
          <svg className="pointer-events-none absolute -bottom-6 -right-4 h-20 w-14 text-white/[.08]" aria-hidden="true"><use href="#ta-orchid" /></svg>
          <div className="relative flex items-center gap-2.5 px-3.5 py-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-mustard font-heading text-[11px] font-bold text-ink">{inisial(user.nama || user.email)}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-semibold leading-tight">{user.nama || user.email}</p>
              <p className="truncate text-[10px] font-light text-white/55">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="flex h-9 w-9 items-center justify-center rounded-md text-white/70 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              aria-label="Keluar"
              title="Keluar"
            >
              <i className="fa-solid fa-right-from-bracket text-[12px]" />
            </button>
          </div>
        </div>
      </aside>

      <div id="backdrop" className={`fixed inset-0 z-30 bg-royal-dark/60 backdrop-blur-[2px] md:hidden ${drawer ? '' : 'hidden'}`} onClick={() => setDrawer(false)} aria-hidden="true" />

      <div id="page" className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-20 flex h-[52px] shrink-0 items-center gap-2 border-b border-line bg-white/90 px-3 backdrop-blur md:px-4">
          <button
            type="button"
            onClick={toggleSidebar}
            className="rounded-lg p-2 text-mist transition-colors hover:bg-royal-soft hover:text-royal"
            aria-label="Sembunyikan / tampilkan sidebar"
            title="Sembunyikan / tampilkan sidebar"
          >
            <i className="fa-solid fa-bars text-[13px]" />
          </button>

          <div className="ml-auto flex items-center gap-0.5">
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenu(m => !m)}
                className="flex items-center gap-2 rounded-lg p-1 pr-2 transition-colors hover:bg-royal-soft"
                aria-haspopup="true"
                aria-expanded={menu}
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-kelly to-royal font-heading text-[10px] font-bold text-white">{inisial(user.nama || user.email)}</span>
                <span className="hidden text-left md:block">
                  <span className="block text-[12px] font-semibold leading-tight">{user.nama || user.email}</span>
                  <span className="block text-[10px] font-light text-mist">{user.email}</span>
                </span>
                <i className="fa-solid fa-chevron-down hidden text-[8px] text-mist md:block" />
              </button>
              {menu && (
                <div
                  className="absolute right-0 top-full z-30 mt-1.5 w-56 rounded-xl border border-line bg-white p-1.5 shadow-[0_12px_32px_-10px_rgba(12,93,37,.25)]"
                  role="menu"
                >
                  <div className="border-b border-line px-2.5 py-2">
                    <p className="text-[12.5px] font-semibold">{user.nama || user.email}</p>
                    <p className="text-[11px] font-light text-mist">{user.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setMenu(false); onLogout(); }}
                    className="mt-1 flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[12.5px] font-semibold text-royal transition-colors hover:bg-royal-soft"
                    role="menuitem"
                  >
                    <i className="fa-solid fa-right-from-bracket w-3.5 text-center text-[11px]" /> Keluar
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-4 md:px-5">{children}</main>

        <footer className="border-t border-line px-4 py-4">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 text-mist md:flex-row md:items-center md:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <svg className="h-5 w-[43px]" aria-hidden="true"><use href="#ta-gram" /></svg>
                <svg className="h-[9px] w-[45px] text-flame" aria-hidden="true"><use href="#ta-word" /></svg>
              </div>
              <p className="mt-1 text-[10.5px] font-light text-mist">© 2026 PT JAVA INDO ARJUNA · Budidaya Terpadu</p>
            </div>
          </div>
        </footer>
      </div>
    </>
  );
}
