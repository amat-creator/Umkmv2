// ===== stok.js : Menu Stok (barang hampir habis, semua barang, riwayat per barang) =====
var tabStok = 'habis';
var stokDetailId = null;
var stokLimit = 60;

function stokEsc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

function bukaStok() {
    tabStok = 'habis'; stokDetailId = null;
    var c = document.getElementById('cariStok'); if (c) c.value = '';
    renderStok();
}
function setTabStok(t) { tabStok = t; stokDetailId = null; renderStok(); }
function bukaRiwayatStok(id) { stokDetailId = id; stokLimit = 60; renderStok(); window.scrollTo({ top: 0 }); }
function tutupRiwayatStok() { stokDetailId = null; renderStok(); }
function lebihBanyakStok() { stokLimit += 60; renderStok(); }

function statusStok(p) {
    var s = Number(p.stok), min = Number(p.stokMin) || 0;
    if (s < 0) return { k: 0, t: 'MINUS', bg: '#f8d7da', fg: '#721c24' };
    if (s === 0) return { k: 1, t: 'HABIS', bg: '#fff3cd', fg: '#856404' };
    if (min > 0 && s <= min) return { k: 2, t: 'MENIPIS', bg: '#fff3cd', fg: '#856404' };
    return { k: 3, t: 'AMAN', bg: '#e8f5e9', fg: '#155724' };
}
function labelJenisStok(k) {
    return { awal: '🆕 Stok awal', tambah: '➕ Barang masuk', jual: '🛒 Terjual', kembali: '↩️ Dikembalikan', koreksi: '🛠 Koreksi', sampel: '🎁 Sampel' }[k] || k;
}

function renderStok() {
    var root = document.getElementById('isiStok');
    if (!root) return;
    var daftar = (db.produk || []).filter(produkPakaiStok);
    var wc = document.getElementById('wrapCariStok'); if (wc) wc.style.display = stokDetailId !== null ? 'none' : 'block';

    // ----- Tampilan riwayat satu barang -----
    if (stokDetailId !== null) {
        var p = db.produk.find(function (x) { return String(x.id) === String(stokDetailId); });
        if (!p) { stokDetailId = null; return renderStok(); }
        var log = (db.logStok || []).filter(function (l) { return String(l.p) === String(p.id); }).reverse();
        var st = statusStok(p);
        var html = '<button type="button" class="btn-outline" style="width:auto; padding:6px 12px; margin-bottom:10px;" onclick="tutupRiwayatStok()">⬅ Daftar Stok</button>' +
            '<div style="background:#f8f9fa; border:1px solid #ddd; border-radius:8px; padding:12px; margin-bottom:12px;">' +
            '<b style="font-size:15px;">' + stokEsc(p.nama) + '</b>' + (p.titipanPemilik ? ' <span style="background:#e0f2fe; color:#075985; font-size:10px; padding:2px 6px; border-radius:10px;">🤝 ' + stokEsc(p.titipanPemilik) + '</span>' : '') +
            '<div style="margin-top:6px; font-size:13px;">Stok sekarang: <b style="font-size:18px;">' + Number(p.stok) + '</b> <span style="font-size:11px; font-weight:bold; padding:2px 7px; border-radius:10px; background:' + st.bg + '; color:' + st.fg + ';">' + st.t + '</span></div>' +
            '<div class="text-small">Batas minimum: ' + (Number(p.stokMin) || 0) + '</div>' +
            '<button type="button" class="btn-green" style="margin:8px 0 0; padding:6px 12px; width:auto;" onclick="tambahStokProduk(\'' + p.id + '\')">➕ Tambah Stok</button></div>';
        if (!log.length) {
            html += '<div class="text-small text-center" style="padding:15px;">Belum ada riwayat untuk barang ini. Pergerakan stok dicatat mulai dari sekarang (penjualan, barang masuk, koreksi).</div>';
        } else {
            html += log.slice(0, stokLimit).map(function (l) {
                var plus = l.d > 0;
                return '<div style="background:#fff; border:1px solid #ddd; border-left:4px solid ' + (plus ? '#28a745' : '#dc3545') + '; border-radius:8px; padding:10px; margin-bottom:8px; display:flex; justify-content:space-between; gap:10px;">' +
                    '<div style="min-width:0;"><div class="text-small">' + formatTanggalIndo(l.t) + ' · ' + stokEsc(l.j) + '</div>' +
                    '<div style="font-size:13px; font-weight:bold;">' + labelJenisStok(l.k) + '</div>' +
                    (l.ket ? '<div class="text-small" style="word-break:break-word;">' + stokEsc(l.ket) + '</div>' : '') + '</div>' +
                    '<div style="text-align:right; white-space:nowrap;"><b style="font-size:15px; color:' + (plus ? '#28a745' : '#dc3545') + ';">' + (plus ? '+' : '') + l.d + '</b><div style="font-size:12px;">Sisa: <b>' + l.s + '</b></div></div></div>';
            }).join('');
            if (log.length > stokLimit) html += '<button type="button" class="btn-outline" onclick="lebihBanyakStok()">Tampilkan lebih banyak (' + (log.length - stokLimit) + ' lagi)</button>';
        }
        root.innerHTML = html;
        return;
    }

    // ----- Ringkasan -----
    var cari = ((document.getElementById('cariStok') || {}).value || '').toLowerCase().trim();
    var jml = { minus: 0, habis: 0, tipis: 0, aman: 0 };
    daftar.forEach(function (p) { var k = statusStok(p).k; if (k === 0) jml.minus++; else if (k === 1) jml.habis++; else if (k === 2) jml.tipis++; else jml.aman++; });
    var perhatian = daftar.filter(function (p) { return statusStok(p).k < 3; }).sort(function (a, b) { return statusStok(a).k - statusStok(b).k || Number(a.stok) - Number(b.stok); });

    var tile = function (angka, label, warna) { return '<div style="flex:1; min-width:70px; background:#fff; border:1px solid #ddd; border-top:3px solid ' + warna + '; border-radius:8px; padding:8px; text-align:center;"><b style="font-size:18px;">' + angka + '</b><div class="text-small">' + label + '</div></div>'; };
    var html2 = '<div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:12px;">' + tile(daftar.length, 'Barang', '#0d6efd') + tile(jml.minus + jml.habis, 'Habis', '#dc3545') + tile(jml.tipis, 'Menipis', '#ffc107') + tile(jml.aman, 'Aman', '#28a745') + '</div>';

    var biayaSampel = (db.logStok || []).filter(function (l) { return l.k === 'sampel' && l.b; }).reduce(function (s, l) { return s + l.b; }, 0);
    if (biayaSampel > 0) html2 += '<div class="text-small" style="margin:-4px 0 10px;">🎁 Total biaya sampel tercatat: <b>Rp ' + formatRupiah(biayaSampel) + '</b></div>';
    html2 += '<div class="grid-2" style="margin-bottom:10px;">' +
        '<button type="button" class="' + (tabStok === 'habis' ? 'btn-blue' : 'btn-outline') + '" style="margin:0;' + (tabStok === 'habis' ? ' color:white;' : '') + '" onclick="setTabStok(\'habis\')">⚠️ Hampir Habis (' + perhatian.length + ')</button>' +
        '<button type="button" class="' + (tabStok === 'semua' ? 'btn-blue' : 'btn-outline') + '" style="margin:0;' + (tabStok === 'semua' ? ' color:white;' : '') + '" onclick="setTabStok(\'semua\')">📦 Semua Barang (' + daftar.length + ')</button></div>';

    var tampil = tabStok === 'habis' ? perhatian : daftar.slice().sort(function (a, b) { return String(a.nama).localeCompare(String(b.nama)); });
    if (cari) tampil = tampil.filter(function (p) { return String(p.nama).toLowerCase().indexOf(cari) >= 0; });

    var kartu = function (p) {
        var st = statusStok(p);
        return '<div style="background:#fff; border:1px solid #ddd; border-left:4px solid ' + st.fg + '; border-radius:8px; padding:10px; margin-bottom:8px;">' +
            '<div style="display:flex; justify-content:space-between; gap:8px; align-items:flex-start;"><div style="min-width:0;"><b style="word-break:break-word;">' + stokEsc(p.nama) + '</b>' + (p.titipanPemilik ? ' <span style="background:#e0f2fe; color:#075985; font-size:10px; padding:2px 6px; border-radius:10px;">🤝 ' + stokEsc(p.titipanPemilik) + '</span>' : '') +
            '<div class="text-small">Batas minimum: ' + (Number(p.stokMin) || 0) + '</div></div>' +
            '<div style="text-align:right; white-space:nowrap;"><b style="font-size:20px;">' + Number(p.stok) + '</b><div style="font-size:10px; font-weight:bold; padding:1px 7px; border-radius:10px; background:' + st.bg + '; color:' + st.fg + ';">' + st.t + '</div></div></div>' +
            '<div style="display:flex; gap:6px; margin-top:8px; flex-wrap:wrap;">' +
            '<button type="button" class="btn-green" style="width:auto; margin:0; padding:5px 10px; font-size:12px;" onclick="tambahStokProduk(\'' + p.id + '\')">➕ Stok</button>' +
            '<button type="button" class="btn-outline" style="width:auto; margin:0; padding:5px 10px; font-size:12px;" onclick="bukaSampel(\'' + p.id + '\')">🎁 Sampel</button>' +
            '<button type="button" class="btn-outline" style="width:auto; margin:0; padding:5px 10px; font-size:12px;" onclick="bukaRiwayatStok(\'' + p.id + '\')">📜 Riwayat</button>' +
            '<button type="button" class="btn-outline" style="width:auto; margin:0; padding:5px 10px; font-size:12px;" onclick="bukaFormBarang(\'' + p.id + '\')">✏️</button>' +
            '<button type="button" class="btn-red" style="width:auto; margin:0; padding:5px 10px; font-size:12px;" onclick="hapusBarang(\'' + p.id + '\')">🗑️</button></div></div>';
    };
    var isiDaftar = '';
    if (tabStok === 'semua' && tampil.length) {
        var grup = {}, urutKey = [];
        tampil.forEach(function (p) { var n = namaKategoriBarang(p.kategoriId); if (!grup[n]) { grup[n] = []; urutKey.push(n); } grup[n].push(p); });
        urutKey.sort(function (a, b) { return a.localeCompare(b); });
        isiDaftar = urutKey.map(function (n) {
            return '<details open style="margin-bottom:10px;"><summary style="cursor:pointer; font-weight:bold; padding:8px 10px; background:#eef3ff; border-radius:8px; margin-bottom:8px;">📁 ' + stokEsc(n) + ' <span class="text-small">(' + grup[n].length + ')</span></summary>' + grup[n].map(kartu).join('') + '</details>';
        }).join('');
    } else { isiDaftar = tampil.map(kartu).join(''); }
    html2 += tampil.length ? isiDaftar :
        '<div class="text-small text-center" style="padding:20px;">' + (!daftar.length ? 'Belum ada barang. Tekan ➕ Barang Baru untuk menambah barang fisik.' : (tabStok === 'habis' && !cari ? '✅ Tidak ada barang yang hampir habis.' : 'Barang tidak ditemukan.')) + '</div>';
    root.innerHTML = html2;
}


// ===== Kategori khusus barang =====
function namaKategoriBarang(id) {
    var k = (db.kategoriBarang || []).find(function (x) { return x.id === id; }) || (db.kategoriProduk || []).find(function (x) { return x.id === id; });
    return k ? k.nama : 'Tanpa Kategori (Umum)';
}
function bukaKategoriBarang() { renderKategoriBarang(); document.getElementById('modal-kategori-barang').classList.add('active'); }
function renderKategoriBarang() {
    var el = document.getElementById('listKategoriBarang'); if (!el) return;
    el.innerHTML = (db.kategoriBarang || []).map(function (k) {
        var n = (db.produk || []).filter(function (p) { return produkPakaiStok(p) && p.kategoriId === k.id; }).length;
        return '<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding:8px; background:#f8f9fa; border-radius:8px; margin-bottom:6px;"><span>📁 ' + stokEsc(k.nama) + ' <span class="text-small">(' + n + ')</span></span>' +
            (k.id === 'b_umum' ? '' : '<span style="white-space:nowrap;"><button type="button" class="btn-outline" style="width:auto; margin:0 3px 0 0; padding:3px 8px; font-size:11px;" onclick="ubahNamaKategoriBarang(\'' + k.id + '\')">✏️</button><button type="button" class="btn-red" style="width:auto; margin:0; padding:3px 8px; font-size:11px;" onclick="hapusKategoriBarang(\'' + k.id + '\')">🗑️</button></span>') + '</div>';
    }).join('');
}
function tambahKategoriBarang() {
    var v = document.getElementById('katBarangBaru').value.trim(); if (!v) return;
    if ((db.kategoriBarang || []).some(function (k) { return k.nama.toLowerCase() === v.toLowerCase(); })) return alert('Kategori itu sudah ada.');
    db.kategoriBarang.push({ id: 'b_' + Date.now(), nama: v });
    document.getElementById('katBarangBaru').value = '';
    simpanData(); renderKategoriBarang();
}
function ubahNamaKategoriBarang(id) {
    var k = db.kategoriBarang.find(function (x) { return x.id === id; }); if (!k) return;
    var n = prompt('Nama baru untuk kategori:', k.nama); if (!n || !n.trim()) return;
    k.nama = n.trim(); simpanData(); renderKategoriBarang();
}
function hapusKategoriBarang(id) {
    var k = db.kategoriBarang.find(function (x) { return x.id === id; }); if (!k) return;
    var n = (db.produk || []).filter(function (p) { return p.kategoriId === id; }).length;
    if (!confirm('Hapus kategori "' + k.nama + '"?' + (n ? '\n' + n + ' barang di dalamnya dipindah ke "Tanpa Kategori".' : ''))) return;
    db.produk.forEach(function (p) { if (p.kategoriId === id) p.kategoriId = 'b_umum'; });
    db.kategoriBarang = db.kategoriBarang.filter(function (x) { return x.id !== id; });
    simpanData(); renderKategoriBarang();
}

// ===== Tambah / edit / hapus barang =====
function opsiDompetBarang() {
    return '<option value="none">— Pilih saat jualan —</option>' + (db.dompet || []).map(function (d) { return '<option value="' + d.id + '">' + stokEsc(d.nama) + '</option>'; }).join('');
}
function bukaFormBarang(id) {
    var p = id ? db.produk.find(function (x) { return String(x.id) === String(id); }) : null;
    var kat = (db.kategoriBarang || []).map(function (k) { return '<option value="' + k.id + '">' + stokEsc(k.nama) + '</option>'; }).join('');
    if (p && !(db.kategoriBarang || []).some(function (k) { return k.id === p.kategoriId; }) && p.kategoriId) kat += '<option value="' + p.kategoriId + '">' + stokEsc(namaKategoriBarang(p.kategoriId)) + ' (lama)</option>';
    document.getElementById('brgKategori').innerHTML = kat;
    document.getElementById('brgDompetModal').innerHTML = opsiDompetBarang();
    document.getElementById('brgDompetMasuk').innerHTML = opsiDompetBarang();
    document.getElementById('brgId').value = p ? p.id : '';
    document.getElementById('judulBarang').innerText = p ? '✏️ Edit Barang' : '📦 Barang Baru';
    document.getElementById('brgStokKet').innerText = p ? 'Sekarang' : 'Awal';
    document.getElementById('brgNama').value = p ? p.nama : '';
    document.getElementById('brgKategori').value = p ? (p.kategoriId || 'b_umum') : 'b_umum';
    document.getElementById('brgModal').value = p ? formatRupiah(p.modal) : '';
    document.getElementById('brgHarga').value = p ? formatRupiah(p.harga) : '';
    document.getElementById('brgStok').value = p ? Number(p.stok) : '';
    document.getElementById('brgStokMin').value = p && p.stokMin ? p.stokMin : '';
    document.getElementById('brgDompetModal').value = p && p.dompetModal ? p.dompetModal : 'none';
    document.getElementById('brgDompetMasuk').value = p && p.dompetMasuk ? p.dompetMasuk : 'none';
    document.getElementById('brgTitipan').value = p && p.titipanPemilik ? p.titipanPemilik : '';
    document.getElementById('modal-barang').classList.add('active');
}
function simpanBarang(e) {
    e.preventDefault();
    var id = document.getElementById('brgId').value;
    var nama = document.getElementById('brgNama').value.trim();
    if (!nama) return alert('Isi nama barang!');
    var stokTxt = document.getElementById('brgStok').value.replace(/\./g, '').trim();
    var stok = parseInt(stokTxt); if (isNaN(stok)) return alert('Isi stok dengan angka.');
    var m = getAngkaMurni(document.getElementById('brgModal').value), j = getAngkaMurni(document.getElementById('brgHarga').value);
    var smin = getAngkaMurni(document.getElementById('brgStokMin').value) || 0;
    var kat = document.getElementById('brgKategori').value;
    var dM = document.getElementById('brgDompetModal').value, dI = document.getElementById('brgDompetMasuk').value;
    var tit = document.getElementById('brgTitipan').value.trim();
    var dobel = db.produk.find(function (x) { return String(x.id) !== String(id) && String(x.nama).toLowerCase() === nama.toLowerCase(); });
    if (dobel) return alert('Sudah ada produk bernama "' + dobel.nama + '". Pakai nama lain supaya Kasir tidak tertukar.');
    if (id) {
        var p = db.produk.find(function (x) { return String(x.id) === String(id); }); if (!p) return;
        var lama = produkPakaiStok(p) ? Number(p.stok) : null;
        p.nama = nama; p.kategoriId = kat; p.modal = m; p.harga = j; p.stokMin = smin; p.dompetModal = dM; p.dompetMasuk = dI; p.titipanPemilik = tit;
        if (!tit) delete p.sumber; else if (!p.sumber) p.sumber = 'Pribadi';
        if (lama === null) { p.stok = stok; catatStok(p, 'awal', stok, 'Stok awal'); }
        else if (stok !== lama) { p.stok = stok; catatStok(p, 'koreksi', stok - lama, 'Diubah di form barang'); }
    } else {
        var baru = { id: Date.now(), nama: nama, kategoriId: kat, modal: m, harga: j, modalReseller: m, hargaReseller: j, dompetModal: dM, dompetMasuk: dI, dompetModalReseller: 'none', dompetMasukReseller: 'none', jenis: 'Fisik', stok: stok, stokMin: smin, titipanPemilik: tit };
        if (tit) baru.sumber = 'Pribadi';
        db.produk.push(baru);
        if (stok !== 0) catatStok(baru, 'awal', stok, 'Stok awal');
    }
    document.getElementById('modal-barang').classList.remove('active');
    simpanData();
}
function hapusBarang(id) {
    var p = db.produk.find(function (x) { return String(x.id) === String(id); }); if (!p) return;
    if (!confirm('Hapus barang "' + p.nama + '"?\n\nRiwayat transaksi lama tidak ikut terhapus. Riwayat stok barang ini akan hilang dari daftar.')) return;
    db.produk = db.produk.filter(function (x) { return String(x.id) !== String(id); });
    db.logStok = (db.logStok || []).filter(function (l) { return String(l.p) !== String(id); });
    simpanData();
}

// ===== Sampel gratis =====
function bukaSampel(id) {
    var p = db.produk.find(function (x) { return String(x.id) === String(id); }); if (!p) return;
    document.getElementById('spId').value = p.id;
    document.getElementById('spNama').innerText = '🎁 ' + p.nama;
    document.getElementById('spStok').innerText = 'Stok sekarang: ' + Number(p.stok) + ' · Modal per barang: Rp ' + formatRupiah(p.modal);
    document.getElementById('spJumlah').value = '1';
    document.getElementById('spKe').value = '';
    var opsi = (db.dompet || []).map(function (d) { return '<option value="' + d.id + '">' + stokEsc(d.nama) + ' (Rp ' + formatRupiah(d.saldo) + ')</option>'; }).join('');
    document.getElementById('spDompet').innerHTML = opsi;
    if (p.dompetModal && p.dompetModal !== 'none') document.getElementById('spDompet').value = p.dompetModal;
    hitungSampel();
    document.getElementById('modal-sampel').classList.add('active');
}
function hitungSampel() {
    var p = db.produk.find(function (x) { return String(x.id) === String(document.getElementById('spId').value); }); if (!p) return;
    var n = getAngkaMurni(document.getElementById('spJumlah').value) || 0;
    document.getElementById('spBiaya').value = formatRupiah((Number(p.modal) || 0) * n);
}
function eksekusiSampel(e) {
    e.preventDefault();
    var p = db.produk.find(function (x) { return String(x.id) === String(document.getElementById('spId').value); }); if (!p) return;
    var n = getAngkaMurni(document.getElementById('spJumlah').value), biaya = getAngkaMurni(document.getElementById('spBiaya').value);
    var ke = document.getElementById('spKe').value.trim();
    var dId = document.getElementById('spDompet').value;
    if (n < 1) return alert('Jumlah sampel minimal 1.');
    if (Number(p.stok) < n) return alert('⛔ Stok "' + p.nama + '" tidak cukup.\n\nStok: ' + Number(p.stok) + '\nSampel: ' + n);
    var dmp = db.dompet.find(function (x) { return String(x.id) === String(dId); });
    if (biaya > 0 && !dmp) return alert('Pilih dompet yang dipotong.');
    var tgl = ambilTanggal();
    p.stok = Number(p.stok) - n;
    var ket = 'Sampel: ' + p.nama + ' x' + n + (ke ? ' (untuk ' + ke + ')' : '');
    catatStok(p, 'sampel', -n, ket);
    var log = db.logStok[db.logStok.length - 1]; if (log) log.b = biaya;
    if (biaya > 0) {
        db.pengeluaran.push({ id: Date.now(), tanggal: tgl, keterangan: '🎁 ' + ket, nominal: biaya, dompetId: dId, sampel: true });
        dmp.saldo -= biaya;
        try { updateCatatanOtomatis(tgl); } catch (err) {}
    }
    document.getElementById('modal-sampel').classList.remove('active');
    simpanData();
    alert('✅ Sampel dikeluarkan. Stok "' + p.nama + '" sekarang ' + p.stok + '.' + (biaya > 0 ? '\nBiaya Rp ' + formatRupiah(biaya) + ' dicatat sebagai pengeluaran.' : ''));
}
