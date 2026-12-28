const SH = {
  ringkasan: 'Ringkasan Stok',
  penerimaan: 'Data Penerimaan',
  distribusi: 'Data Distribusi',
  distribusiInternal: 'Data Distribusi dari Internal',
  perpindahan: 'Perpindahan',
  split: 'Split dan Keiki',
  stokKeluar: 'Data Stok Keluar Lain',
  opname: 'Data Opname',
  minus: 'Data Penyesuaian Stok Minus',
  fase: 'Master Fase',
  pot: 'Master Pot',
  media: 'Master Media Tanam',
  wadah: 'Master Wadah Tanam',
  katalog: 'LIST KODE TO SHARE',
  users: 'Master Users'
};

const HEADER = {
  'Ringkasan Stok': ['Kode Project', 'Nama Produk', 'Wadah Tanam', 'Fase', 'Tgl Validasi', 'Stok Masuk', 'Stok Keluar', 'Sisa Stok'],
  'Data Penerimaan': ['Tanggal', 'No Nota', 'ID Cust', 'Kode', 'Qty Dist', 'Qty Val', 'Wadah Tanam', 'Status'],
  'Data Distribusi': ['Tanggal', 'No Referensi', 'ID Penerima', 'Nama Penerima', 'Wadah Tanam', 'Kode', 'Qty', 'Harga Satuan', 'Subtotal'],
  'Perpindahan': ['Tanggal', 'Batch ID', 'Kode', 'Wadah Asal', 'Wadah Tujuan', 'Qty', 'Catatan'],
  'Split dan Keiki': ['Tanggal', 'Batch ID', 'Jenis Mutasi', 'Kode', 'Wadah Tanam', 'Qty Awal', 'Qty Akhir'],
  'Data Stok Keluar Lain': ['Tanggal', 'No Ref', 'Mutasi Keluar', 'Kode', 'Wadah Tanam', 'Qty', 'Catatan'],
  'Data Opname': ['Tanggal', 'Kode', 'Wadah Tanam', 'Stok Fisik', 'Stok Sistem', 'Selisih', 'Keterangan', 'Status'],
  'Data Penyesuaian Stok Minus': ['Tanggal', 'Kode', 'Nama Produk', 'Wadah Tanam', 'Jumlah', 'Keterangan', 'Status', 'Disetujui Oleh'],
  'Master Fase': ['Fase'],
  'Master Pot': ['Pot', 'Fase'],
  'Master Media Tanam': ['Media Tanam'],
  'Master Wadah Tanam': ['Wadah Tanam', 'Pot', 'Media Tanam', 'Fase'],
  'Master Users': ['Email', 'Nama', 'Aktif']
};
