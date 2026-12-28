export const API_URL = import.meta.env.VITE_API_URL ?? '';
export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '';

export type NavItem = { path: string; label: string; icon: string; group: 'Operasional' | 'Laporan & Master' };

export const NAV_ITEMS: NavItem[] = [
  { path: '/monitoring', label: 'Monitoring Stok', icon: 'fa-chart-pie', group: 'Operasional' },
  { path: '/distribusi', label: 'Distribusi', icon: 'fa-truck-fast', group: 'Operasional' },
  { path: '/penerimaan', label: 'Penerimaan', icon: 'fa-boxes-packing', group: 'Operasional' },
  { path: '/perpindahan', label: 'Perpindahan', icon: 'fa-right-left', group: 'Operasional' },
  { path: '/splitting', label: 'Splitting', icon: 'fa-seedling', group: 'Operasional' },
  { path: '/stokkeluar', label: 'Stok Keluar Lain', icon: 'fa-arrow-up-from-bracket', group: 'Operasional' },
  { path: '/opname', label: 'Opname', icon: 'fa-clipboard-check', group: 'Operasional' },
  { path: '/minus', label: 'Stok Minus', icon: 'fa-triangle-exclamation', group: 'Operasional' },
  { path: '/riwayat', label: 'Riwayat Kode', icon: 'fa-clock-rotate-left', group: 'Laporan & Master' },
  { path: '/master', label: 'Master Data', icon: 'fa-gears', group: 'Laporan & Master' }
];
