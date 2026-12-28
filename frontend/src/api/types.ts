export type MasterData = {
  fase: string[];
  pot: { pot: string; fase: string }[];
  media: string[];
  wadah: { wadah: string; pot: string; media: string; fase: string }[];
};

export type KatalogItem = { kode: string; nama: string };

/** [kode, nama, wadah, fase, tgl, masuk, keluar, sisa, genus, kodePersamaan, jenis] */
export type StokRow = [string, string, string, string, string, number, number, number, string, string, string];

export type DistribusiRow = {
  tanggal: string;
  noReferensi: string;
  idPenerima: string;
  namaPenerima: string;
  wadah: string;
  kode: string;
  qty: number;
  hargaSatuan: number;
  subtotal: number;
};

export type NotaItem = { tanggal: string; noNota: string; idCust: string; nama: string; kode: string; qtyDist: number };
export type NotaList = { noNota: string; nama: string; tanggal: string; totalQty: number };

export type PerpindahanItem = { kode: string; qty: number; catatan: string };
export type PerpindahanBatch = {
  batchId: string;
  tanggal: string;
  wadahAsal: string;
  wadahTujuan: string;
  totalQty: number;
  items: PerpindahanItem[];
};

export type SplitItem = { kode: string; qtyAwal: number; qtyAkhir: number };
export type SplitBatch = {
  batchId: string;
  tanggal: string;
  jenisMutasi: string;
  wadah: string;
  totalQtyAwal: number;
  items: SplitItem[];
};

export type StokKeluarRow = {
  rowIndex: number;
  tanggal: string;
  noRef: string;
  mutasi: string;
  kode: string;
  wadah: string;
  qty: number;
  catatan: string;
};

export type OpnameDashboard = { totalProduk: number; totalStok: number; jumlahOpname: number; totalSelisih: number };
export type OpnameRow = {
  rowIndex: number;
  tanggal: string;
  kode: string;
  wadah: string;
  stokFisik: number;
  stokSistem: number;
  selisih: number;
  keterangan: string;
  status: string;
};

export type StokMinusData = {
  daftar: { kode: string; nama: string; wadah: string; fase: string; sisa: number }[];
  totalProdukMinus: number;
  totalMinus: number;
  penyesuaianPending: number;
};

export type PenyesuaianRow = {
  rowIndex: number;
  tanggal: string;
  kode: string;
  namaProduk: string;
  wadah: string;
  jumlah: number;
  keterangan: string;
  status: string;
  disetujuiOleh: string;
};

export type RiwayatBaris = {
  tanggal: string;
  wadah: string;
  fase: string;
  jenis: string;
  keterangan: string;
  masuk: number;
  keluar: number;
  sisaWadah: number;
  referensi: string;
};
export type RiwayatKode = {
  totalStok: number;
  perWadah: { wadah: string; fase: string; sisa: number }[];
  baris: RiwayatBaris[];
};
