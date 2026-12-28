export function wajib(v: unknown, label: string): string {
  const s = String(v == null ? '' : v).trim();
  if (!s) throw new Error(label + ' wajib diisi');
  return s;
}

function angka(v: unknown, label: string): number {
  if (v === '' || v == null || typeof v === 'boolean' || String(v).trim() === '') {
    throw new Error(label + ' wajib diisi');
  }
  const n = Number(String(v).trim());
  if (!Number.isFinite(n)) throw new Error(label + ' harus berupa angka');
  return n;
}

export function intPos(v: unknown, label: string): number {
  const n = angka(v, label);
  if (!Number.isInteger(n) || n <= 0) throw new Error(label + ' harus bilangan bulat > 0');
  return n;
}

export function intNonNeg(v: unknown, label: string): number {
  if (v === '' || v == null || typeof v === 'boolean') throw new Error(label + ' wajib diisi');
  const n = angka(v, label);
  if (!Number.isInteger(n) || n < 0) throw new Error(label + ' harus bilangan bulat >= 0');
  return n;
}

export function intNonZero(v: unknown, label: string): number {
  const n = angka(v, label);
  if (!Number.isInteger(n) || n === 0) throw new Error(label + ' harus bilangan bulat != 0');
  return n;
}

export function hariIni(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const angkaFmt = new Intl.NumberFormat('id-ID');
export function formatAngka(n: number): string {
  return angkaFmt.format(Number.isFinite(n) ? n : 0);
}

export function formatTgl(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const pad = (x: number) => String(x).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Ambil pesan error yang layak ditampilkan dari Error/unknown. */
export function pesanError(e: unknown): string {
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: unknown }).message);
  return String(e);
}
