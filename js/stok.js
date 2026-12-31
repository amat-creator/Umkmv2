// ===== stok.js : Menu Stok (barang hampir habis, semua barang, riwayat per barang) =====
var tabStok = 'habis';
var stokDetailId = null;
var stokLimit = 60;

function stokEsc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

function bukaStok() {
    tabStok = 'habis'; stokDetailId = null;
    try { bukaSubHalaman('sub-stok'); } catch (e) {}
    var el = document.getElementById('sub-stok');
    if (el) el.style.display = 'block';
    renderStok();
}
function tutupStok() {
    var el = document.getElementById('sub-stok');
    if (el) el.style.display = 'none';
    try { kembaliKeMenu(); } catch (e) {}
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
    return { awal: '🆕 Stok awal', tambah: '➕ Barang masuk', jual: '🛒 Terjual', kembali: '↩️ Dikembalikan', koreksi: '🛠 Koreksi' }[k] || k;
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
            '<div style="display:flex; gap:6px; margin-top:8px;">' +
            '<button type="button" class="btn-green" style="width:auto; margin:0; padding:5px 12px; font-size:12px;" onclick="tambahStokProduk(\'' + p.id + '\')">➕ Stok</button>' +
            '<button type="button" class="btn-outline" style="width:auto; margin:0; padding:5px 12px; font-size:12px;" onclick="bukaRiwayatStok(\'' + p.id + '\')">📜 Riwayat</button></div></div>';
    };
    html2 += tampil.length ? tampil.map(kartu).join('') :
        '<div class="text-small text-center" style="padding:20px;">' + (!daftar.length ? 'Belum ada barang yang memakai stok. Isi kolom Stok di form produk untuk barang fisik.' : (tabStok === 'habis' && !cari ? '✅ Tidak ada barang yang hampir habis.' : 'Barang tidak ditemukan.')) + '</div>';
    root.innerHTML = html2;
}
