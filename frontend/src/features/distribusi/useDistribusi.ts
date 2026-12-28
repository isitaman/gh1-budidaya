export const PENERIMA_TETAP = [
  { id: 'WGH01', nama: 'Budidaya Wijaya' },
  { id: 'KGH01', nama: 'Budidaya GH 1' },
  { id: 'KGH02', nama: 'Marketing GH 2' },
  { id: 'KGH03', nama: 'Marketing GH 3' }
];

export type ItemDistribusi = { kode: string; qty: number; harga: number };

export type PayloadDistribusi = {
  tanggal: string;
  namaPenerima: string;
  idPenerima: string;
  wadah: string;
  items: ItemDistribusi[];
  izinkanMinus?: boolean;
};

export function idPenerimaDari(nama: string): string {
  const t = nama.trim().toLowerCase();
  const found = PENERIMA_TETAP.find(p => p.nama.toLowerCase() === t);
  return found ? found.id : '';
}
