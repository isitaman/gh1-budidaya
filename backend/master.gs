function getMasterData() {
  const fase = readRows_(SH.fase).map(r => String(r[0]).trim()).filter(Boolean);
  const pot = readRows_(SH.pot).map(r => ({ pot: String(r[0]).trim(), fase: String(r[1]).trim() })).filter(x => x.pot);
  const media = readRows_(SH.media).map(r => String(r[0]).trim()).filter(Boolean);
  const wadah = readRows_(SH.wadah).map(r => ({
    wadah: String(r[0]).trim(),
    pot: String(r[1]).trim(),
    media: String(r[2]).trim(),
    fase: String(r[3]).trim()
  })).filter(x => x.wadah);
  return { fase: fase, pot: pot, media: media, wadah: wadah };
}

function getWadahTanamAktif() {
  return getMasterData().wadah;
}

function wadahDipakai_(nama) {
  const low = String(nama).trim().toLowerCase();
  const cek = (sheetName, idxs) => readRows_(sheetName).some(r => idxs.some(i => String(r[i] == null ? '' : r[i]).trim().toLowerCase() === low));
  return cek(SH.penerimaan, [6]) ||
    cek(SH.distribusi, [4]) ||
    cek(SH.perpindahan, [3, 4]) ||
    cek(SH.split, [4]) ||
    cek(SH.stokKeluar, [4]) ||
    cek(SH.opname, [2]) ||
    cek(SH.minus, [3]) ||
    cek(SH.ringkasan, [2]);
}

function potDipakai_(nama) {
  const low = String(nama).trim().toLowerCase();
  return readRows_(SH.wadah).some(r => String(r[1]).trim().toLowerCase() === low);
}

function mediaDipakai_(nama) {
  const low = String(nama).trim().toLowerCase();
  return readRows_(SH.wadah).some(r => String(r[2]).trim().toLowerCase() === low);
}

function faseDipakai_(nama) {
  const low = String(nama).trim().toLowerCase();
  return readRows_(SH.pot).some(r => String(r[1]).trim().toLowerCase() === low);
}

function tulisFase_(list) {
  writeSheet_(SH.fase, list.map(f => [f]));
}

function tulisPot_(list) {
  writeSheet_(SH.pot, list.map(p => [p.pot, p.fase]));
}

function tulisMedia_(list) {
  writeSheet_(SH.media, list.map(m => [m]));
}

function tulisWadah_(list) {
  writeSheet_(SH.wadah, list.map(w => [w.wadah, w.pot, w.media, w.fase]));
}

// === FASE ===

function tambahFase(nama) {
  return withLock_(function () {
    const n = cekNamaMaster_(nama, 'Fase', false);
    const m = getMasterData();
    namaUnik_(m.fase, n, 'Fase');
    tulisFase_(m.fase.concat([n]));
    return { ok: true };
  });
}

function ubahFase(lama, baru) {
  return withLock_(function () {
    const m = getMasterData();
    const idx = m.fase.findIndex(f => f.toLowerCase() === String(lama).trim().toLowerCase());
    assert_(idx >= 0, 'Fase tidak ditemukan: ' + lama);
    const n = cekNamaMaster_(baru, 'Fase', false);
    if (n.toLowerCase() !== m.fase[idx].toLowerCase()) {
      namaUnik_(m.fase, n, 'Fase', m.fase[idx]);
      assert_(!faseDipakai_(m.fase[idx]), 'Fase sudah dipakai Pot, rename ditolak');
    }
    m.fase[idx] = n;
    tulisFase_(m.fase);
    return { ok: true };
  });
}

function hapusFase(nama) {
  return withLock_(function () {
    const m = getMasterData();
    const idx = m.fase.findIndex(f => f.toLowerCase() === String(nama).trim().toLowerCase());
    assert_(idx >= 0, 'Fase tidak ditemukan: ' + nama);
    assert_(!faseDipakai_(m.fase[idx]), 'Fase masih dipakai Pot, tidak bisa dihapus');
    m.fase.splice(idx, 1);
    tulisFase_(m.fase);
    return { ok: true };
  });
}

// === POT ===

function tambahPot(nama, fase) {
  return withLock_(function () {
    const n = cekNamaMaster_(nama, 'Pot', true);
    const f = strWajib_(fase, 'Fase');
    const m = getMasterData();
    namaUnik_(m.pot.map(p => p.pot), n, 'Pot');
    assert_(m.fase.some(x => x.toLowerCase() === f.toLowerCase()), 'Fase tidak ditemukan: ' + f);
    const faseCanon = m.fase.find(x => x.toLowerCase() === f.toLowerCase());
    tulisPot_(m.pot.concat([{ pot: n, fase: faseCanon }]));
    return { ok: true };
  });
}

function ubahPot(lama, baru, fase) {
  return withLock_(function () {
    const m = getMasterData();
    const idx = m.pot.findIndex(p => p.pot.toLowerCase() === String(lama).trim().toLowerCase());
    assert_(idx >= 0, 'Pot tidak ditemukan: ' + lama);
    const lamaNama = m.pot[idx].pot;
    const n = cekNamaMaster_(baru, 'Pot', true);
    const f = strWajib_(fase, 'Fase');
    assert_(m.fase.some(x => x.toLowerCase() === f.toLowerCase()), 'Fase tidak ditemukan: ' + f);
    if (n.toLowerCase() !== lamaNama.toLowerCase()) {
      namaUnik_(m.pot.map(p => p.pot), n, 'Pot', lamaNama);
      assert_(!potDipakai_(lamaNama), 'Pot sudah dipakai Wadah Tanam, rename ditolak');
    }
    const faseCanon = m.fase.find(x => x.toLowerCase() === f.toLowerCase());
    m.pot[idx] = { pot: n, fase: faseCanon };
    tulisPot_(m.pot);
    let adaPerubahanFase = false;
    m.wadah.forEach(w => {
      if (w.pot.toLowerCase() === lamaNama.toLowerCase()) {
        w.fase = faseCanon;
        adaPerubahanFase = true;
      }
    });
    if (adaPerubahanFase) {
      tulisWadah_(m.wadah);
      recomputeStok_();
    }
    return { ok: true };
  });
}

function hapusPot(nama) {
  return withLock_(function () {
    const m = getMasterData();
    const idx = m.pot.findIndex(p => p.pot.toLowerCase() === String(nama).trim().toLowerCase());
    assert_(idx >= 0, 'Pot tidak ditemukan: ' + nama);
    assert_(!potDipakai_(m.pot[idx].pot), 'Pot masih dipakai Wadah Tanam, tidak bisa dihapus');
    m.pot.splice(idx, 1);
    tulisPot_(m.pot);
    return { ok: true };
  });
}

// === MEDIA TANAM ===

function tambahMedia(nama) {
  return withLock_(function () {
    const n = cekNamaMaster_(nama, 'Media Tanam', true);
    const m = getMasterData();
    namaUnik_(m.media, n, 'Media Tanam');
    tulisMedia_(m.media.concat([n]));
    return { ok: true };
  });
}

function ubahMedia(lama, baru) {
  return withLock_(function () {
    const m = getMasterData();
    const idx = m.media.findIndex(x => x.toLowerCase() === String(lama).trim().toLowerCase());
    assert_(idx >= 0, 'Media Tanam tidak ditemukan: ' + lama);
    const n = cekNamaMaster_(baru, 'Media Tanam', true);
    if (n.toLowerCase() !== m.media[idx].toLowerCase()) {
      namaUnik_(m.media, n, 'Media Tanam', m.media[idx]);
      assert_(!mediaDipakai_(m.media[idx]), 'Media Tanam sudah dipakai Wadah Tanam, rename ditolak');
    }
    m.media[idx] = n;
    tulisMedia_(m.media);
    return { ok: true };
  });
}

function hapusMedia(nama) {
  return withLock_(function () {
    const m = getMasterData();
    const idx = m.media.findIndex(x => x.toLowerCase() === String(nama).trim().toLowerCase());
    assert_(idx >= 0, 'Media Tanam tidak ditemukan: ' + nama);
    assert_(!mediaDipakai_(m.media[idx]), 'Media Tanam masih dipakai Wadah Tanam, tidak bisa dihapus');
    m.media.splice(idx, 1);
    tulisMedia_(m.media);
    return { ok: true };
  });
}

// === WADAH TANAM ===

function tambahWadah(pot, media) {
  return withLock_(function () {
    const m = getMasterData();
    const p = strWajib_(pot, 'Pot');
    const md = strWajib_(media, 'Media Tanam');
    const potRow = m.pot.find(x => x.pot.toLowerCase() === p.toLowerCase());
    assert_(potRow, 'Pot tidak ditemukan: ' + p);
    const mediaRow = m.media.find(x => x.toLowerCase() === md.toLowerCase());
    assert_(mediaRow, 'Media Tanam tidak ditemukan: ' + md);
    const nama = potRow.pot + ' + ' + mediaRow;
    namaUnik_(m.wadah.map(w => w.wadah), nama, 'Wadah Tanam');
    m.wadah.push({ wadah: nama, pot: potRow.pot, media: mediaRow, fase: potRow.fase });
    tulisWadah_(m.wadah);
    return { ok: true, wadah: nama };
  });
}

function hapusWadah(nama) {
  return withLock_(function () {
    const m = getMasterData();
    const idx = m.wadah.findIndex(w => w.wadah.toLowerCase() === String(nama).trim().toLowerCase());
    assert_(idx >= 0, 'Wadah Tanam tidak ditemukan: ' + nama);
    assert_(!wadahDipakai_(m.wadah[idx].wadah), 'Wadah Tanam sudah dipakai transaksi, tidak bisa dihapus');
    m.wadah.splice(idx, 1);
    tulisWadah_(m.wadah);
    return { ok: true };
  });
}
