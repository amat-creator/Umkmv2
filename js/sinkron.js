// ===== sinkron.js : Sinkron data antar HP lewat Firebase (Firestore) =====
// Data utama tetap di HP (localStorage). Firebase hanya salinan di internet.
// Aman offline: perubahan menunggu, dikirim saat ada internet.
(function () {
    var SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
    var UKURAN_POTONGAN = 200000;
    var KUNCI_DATA = 'sistemUMKMPro';
    var fbApp = null, fbAuth = null, fbDb = null, fbUser = null;
    var sedangKirim = false, timer = null, sdkSiap = null;

    function ambil(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function simpan(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
    function $(id) { return document.getElementById(id); }
    function baseVer() { return parseInt(ambil('fb_baseVer') || '0', 10) || 0; }
    function kotor() { return ambil('fb_dirty') === '1'; }
    function idPerangkat() {
        var d = ambil('fb_device');
        if (!d) { d = 'HP-' + Math.random().toString(36).slice(2, 6).toUpperCase(); simpan('fb_device', d); }
        return d;
    }
    function ambilConfig() { try { return JSON.parse(ambil('fb_config') || 'null'); } catch (e) { return null; } }

    function status(teks, warna) {
        var el = $('fbStatus');
        if (el) { el.innerHTML = teks; el.style.color = warna || '#555'; }
    }
    function banner(html) {
        var b = $('fbBanner');
        if (!b) {
            b = document.createElement('div');
            b.id = 'fbBanner';
            b.style.cssText = 'position:fixed;left:10px;right:10px;top:10px;z-index:99999;background:#fff3cd;border:1px solid #ffc107;border-radius:10px;padding:10px 12px;font-size:13px;box-shadow:0 2px 10px rgba(0,0,0,.2);';
            document.body.appendChild(b);
        }
        b.innerHTML = html; b.style.display = 'block';
    }
    function tutupBanner() { var b = $('fbBanner'); if (b) b.style.display = 'none'; }
    window.fbTutupBanner = tutupBanner;

    function muatSkrip(src) {
        return new Promise(function (ok, gagal) {
            var s = document.createElement('script');
            s.src = src; s.onload = ok; s.onerror = function () { gagal(new Error('gagal muat ' + src)); };
            document.head.appendChild(s);
        });
    }
    function siapkanSDK() {
        if (sdkSiap) return sdkSiap;
        sdkSiap = (window.firebase && firebase.firestore ? Promise.resolve() :
            muatSkrip(SDK + 'firebase-app-compat.js')
                .then(function () { return muatSkrip(SDK + 'firebase-auth-compat.js'); })
                .then(function () { return muatSkrip(SDK + 'firebase-firestore-compat.js'); }))
            .then(function () {
                var cfg = ambilConfig();
                if (!cfg) throw new Error('Konfigurasi belum diisi');
                if (!fbApp) {
                    fbApp = firebase.apps.length ? firebase.app() : firebase.initializeApp(cfg);
                    fbAuth = firebase.auth();
                    fbDb = firebase.firestore();
                    fbAuth.onAuthStateChanged(function (u) {
                        fbUser = u;
                        tampilStatusAwal();
                        if (u) periksaServer(true);
                    });
                }
            }).catch(function (e) { sdkSiap = null; throw e; });
        return sdkSiap;
    }

    function tampilStatusAwal() {
        var cfg = ambilConfig();
        if (!cfg) { status('Belum disambungkan. Isi kode konfigurasi di bawah.'); return; }
        if (!fbUser) { status('Konfigurasi tersimpan. Silakan masuk dengan email dan password.', '#856404'); return; }
        var t = ambil('fb_lastOk');
        status('✅ Masuk sebagai <b>' + fbUser.email + '</b><br>' + (kotor() ? '⏳ Ada perubahan belum terkirim' : '☁️ Tersinkron' + (t ? ' (' + t + ')' : '')), kotor() ? '#856404' : '#28a745');
    }

    function jam() { var d = new Date(); return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }); }

    function unduhCadangan() {
        try {
            var isi = ambil(KUNCI_DATA) || '{}';
            var a = document.createElement('a');
            a.href = URL.createObjectURL(new Blob([isi], { type: 'application/json' }));
            a.download = 'cadangan-sebelum-sinkron-' + new Date().toISOString().slice(0, 10) + '.json';
            document.body.appendChild(a); a.click(); a.remove();
        } catch (e) {}
    }

    function refMeta() { return fbDb.collection('users').doc(fbUser.uid).collection('data').doc('meta'); }
    function refBagian(i) { return fbDb.collection('users').doc(fbUser.uid).collection('data').doc('bagian' + i); }

    // ----- Kirim ke internet -----
    function kirim() {
        if (!fbUser || !fbDb || sedangKirim) return Promise.resolve();
        if (!kotor()) return Promise.resolve();
        if (navigator.onLine === false) return Promise.resolve();
        sedangKirim = true;
        var teks = ambil(KUNCI_DATA) || '{}';
        var bagian = [];
        for (var i = 0; i < teks.length; i += UKURAN_POTONGAN) bagian.push(teks.slice(i, i + UKURAN_POTONGAN));
        if (!bagian.length) bagian.push('{}');
        var dasar = baseVer(), verBaru = 0, konflik = null;
        return fbDb.runTransaction(function (tx) {
            return tx.get(refMeta()).then(function (m) {
                var ver = m.exists ? (m.data().ver || 0) : 0;
                if (ver !== dasar) { konflik = m.exists ? m.data() : { ver: 0 }; throw new Error('KONFLIK'); }
                verBaru = ver + 1;
                var nLama = m.exists ? (m.data().n || 0) : 0;
                bagian.forEach(function (b, i) { tx.set(refBagian(i), { ver: verBaru, i: i, isi: b }); });
                for (var j = bagian.length; j < nLama; j++) tx.delete(refBagian(j));
                tx.set(refMeta(), { ver: verBaru, n: bagian.length, waktu: Date.now(), perangkat: idPerangkat() });
            });
        }).then(function () {
            simpan('fb_baseVer', String(verBaru)); simpan('fb_dirty', '0'); simpan('fb_lastOk', jam());
            sedangKirim = false; tampilStatusAwal();
        }).catch(function (e) {
            sedangKirim = false;
            if (konflik) { tanganiKonflik(konflik); return; }
            status('⚠️ Gagal kirim: ' + (e && e.message ? e.message : e), '#dc3545');
        });
    }

    // ----- Ambil dari internet -----
    function ambilDariServer(percobaan) {
        percobaan = percobaan || 0;
        return refMeta().get().then(function (m) {
            if (!m.exists) return null;
            var meta = m.data();
            var tugas = [];
            for (var i = 0; i < meta.n; i++) tugas.push(refBagian(i).get());
            return Promise.all(tugas).then(function (hasil) {
                var ok = hasil.every(function (d) { return d.exists && d.data().ver === meta.ver; });
                if (!ok) { if (percobaan < 3) return ambilDariServer(percobaan + 1); throw new Error('Data di internet sedang berubah, coba lagi'); }
                return { meta: meta, teks: hasil.map(function (d) { return d.data().isi; }).join('') };
            });
        });
    }
    function terapkanDariServer(h) {
        var uji = JSON.parse(h.teks);
        if (uji.dompet === undefined && uji.produk === undefined) throw new Error('Data internet tidak dikenali');
        unduhCadangan();
        simpan(KUNCI_DATA, h.teks);
        simpan('fb_baseVer', String(h.meta.ver)); simpan('fb_dirty', '0'); simpan('fb_lastOk', jam());
        location.reload();
    }

    function tanganiKonflik(meta) {
        var asal = meta.perangkat ? ' (dari ' + meta.perangkat + ')' : '';
        var wkt = meta.waktu ? new Date(meta.waktu).toLocaleString('id-ID') : '?';
        var punyaLokal = kotor();
        var pesan = (meta.ver === 0 ? 'Belum ada data di internet.' : 'Data di internet' + asal + ' berbeda dengan data di HP ini.\nTerakhir diubah: ' + wkt + '.') +
            '\n\nOK = PAKAI DATA INTERNET (data HP ini diganti, cadangan otomatis diunduh).\nBatal = TIMPA INTERNET dengan data HP ini.';
        if (meta.ver === 0) { simpan('fb_baseVer', '0'); kirim(); return; }
        var pakaiInternet = confirm(pesan);
        if (pakaiInternet) {
            ambilDariServer().then(function (h) { if (h) terapkanDariServer(h); }).catch(function (e) { status('⚠️ ' + e.message, '#dc3545'); });
        } else {
            if (!confirm('Yakin menimpa data di internet dengan data HP ini? Data dari HP lain akan hilang.')) { status('Dibatalkan. Sinkron ditunda.', '#856404'); return; }
            simpan('fb_baseVer', String(meta.ver)); simpan('fb_dirty', '1');
            kirim();
        }
    }

    // ----- Periksa apakah ada data lebih baru di internet -----
    function periksaServer(saatBuka) {
        if (!fbUser || !fbDb || navigator.onLine === false) return Promise.resolve();
        return refMeta().get().then(function (m) {
            var ver = m.exists ? (m.data().ver || 0) : 0;
            if (ver > baseVer()) {
                if (kotor() || baseVer() === 0) { tanganiKonflik(m.exists ? m.data() : { ver: 0 }); return; }
                if (saatBuka) { ambilDariServer().then(function (h) { if (h) terapkanDariServer(h); }); return; }
                banner('☁️ Ada data baru dari HP lain. <button type="button" style="width:auto;margin:0 0 0 8px;padding:4px 10px;" onclick="fbMuatBaru()">Muat sekarang</button> <button type="button" style="width:auto;margin:0 0 0 4px;padding:4px 10px;" onclick="fbTutupBanner()">Nanti</button>');
            } else if (kotor()) { kirim(); }
            else { tampilStatusAwal(); }
        }).catch(function (e) { status('⚠️ ' + (e && e.message ? e.message : e), '#dc3545'); });
    }
    window.fbMuatBaru = function () {
        ambilDariServer().then(function (h) { if (h) terapkanDariServer(h); }).catch(function (e) { alert('Gagal memuat: ' + e.message); });
    };

    // ----- Dipanggil setiap data disimpan -----
    window.fbTandaiUbah = function () {
        if (!ambilConfig()) return;
        simpan('fb_dirty', '1');
        if (fbUser) { clearTimeout(timer); timer = setTimeout(kirim, 4000); }
    };

    // ----- Fungsi untuk tombol di layar -----
    window.fbSimpanConfig = function () {
        var teks = ($('fbConfigText').value || '');
        var cfg = {};
        var re = /(apiKey|authDomain|projectId|storageBucket|messagingSenderId|appId|measurementId)\s*["']?\s*:\s*["']([^"']+)["']/g, m;
        while ((m = re.exec(teks))) cfg[m[1]] = m[2];
        if (!cfg.apiKey || !cfg.projectId || !cfg.appId) return alert('Kode tidak lengkap. Salin semua isi firebaseConfig dari Firebase (harus ada apiKey, projectId, dan appId).');
        simpan('fb_config', JSON.stringify(cfg));
        $('fbConfigText').value = '';
        alert('✅ Konfigurasi tersimpan. Sekarang isi email dan password, lalu tekan Daftar (pertama kali) atau Masuk.');
        siapkanSDK().then(tampilStatusAwal).catch(function (e) { status('⚠️ ' + e.message + '. Pastikan ada internet.', '#dc3545'); });
    };
    function dataLogin() {
        var e = ($('fbEmail').value || '').trim(), p = $('fbPass').value || '';
        if (!e || p.length < 6) { alert('Isi email dan password (minimal 6 karakter).'); return null; }
        return { e: e, p: p };
    }
    function pesanAuth(e) {
        var kode = (e && e.code) || '';
        if (kode.indexOf('email-already') >= 0) return 'Email ini sudah terdaftar. Pakai tombol Masuk.';
        if (kode.indexOf('wrong-password') >= 0 || kode.indexOf('invalid-credential') >= 0 || kode.indexOf('user-not-found') >= 0) return 'Email atau password salah.';
        if (kode.indexOf('weak-password') >= 0) return 'Password terlalu pendek (minimal 6 karakter).';
        if (kode.indexOf('operation-not-allowed') >= 0) return 'Login Email/Password belum diaktifkan di Firebase.';
        if (kode.indexOf('network') >= 0) return 'Tidak ada internet.';
        return (e && e.message) || 'Gagal.';
    }
    window.fbMasuk = function (baru) {
        var d = dataLogin(); if (!d) return;
        if (!ambilConfig()) return alert('Isi dan simpan kode konfigurasi dulu.');
        if (!ambil('fb_baseVer')) simpan('fb_dirty', '1');
        siapkanSDK().then(function () {
            return baru ? fbAuth.createUserWithEmailAndPassword(d.e, d.p) : fbAuth.signInWithEmailAndPassword(d.e, d.p);
        }).then(function () { $('fbPass').value = ''; })
          .catch(function (e) { alert('❌ ' + pesanAuth(e)); });
    };
    window.fbSinkronSekarang = function () {
        if (!fbUser) return alert('Masuk dulu.');
        simpan('fb_dirty', '1');
        status('⏳ Menyinkron...');
        periksaServer(false).then(kirim);
    };
    window.fbKeluar = function () {
        if (!fbAuth) return;
        if (!confirm('Keluar dari sinkron? Data di HP ini tetap ada.')) return;
        fbAuth.signOut().then(tampilStatusAwal);
    };
    window.fbHapusConfig = function () {
        if (!confirm('Hapus pengaturan sinkron dari HP ini? Data toko di HP dan di internet tidak dihapus.')) return;
        try { if (fbAuth) fbAuth.signOut(); } catch (e) {}
        ['fb_config', 'fb_baseVer', 'fb_dirty', 'fb_lastOk'].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
        fbUser = null; tampilStatusAwal();
    };

    function mulai() {
        tampilStatusAwal();
        if (ambilConfig()) siapkanSDK().catch(function () { status('Offline: sinkron menunggu internet.', '#856404'); });
        window.addEventListener('online', function () { siapkanSDK().then(function () { return periksaServer(false); }).catch(function () {}); });
        document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && fbUser) periksaServer(false); });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulai); else mulai();
})();
