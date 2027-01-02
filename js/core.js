// ===== core.js : Data (db), simpan/muat data, format, suara, update tampilan =====

    let db = { 
        dompet: [], produk: [], pelanggan: [], transaksi: [], utang: [], alokasi: [], 
        kategoriProduk: [], pengeluaran: [], simulasi: { piutang: false, utang: false, terapkanKeHeader: false }, 
        templateWA: null, tema: '#007bff', filterRiwayat: 'semua', filterAlokasi: 'bulanIni', filterRiwayatCustom: {mulai: '', akhir: ''},
        strukToggle: { tanggal: true, pelanggan: true, barang: true, admin: true, total: true, alignHeader: 'center' },
        mutasiManual: [], voucher: [], beliVoucher: [], logStok: [], kategoriBarang: []
    };
    
    let filterSaatIni = 'semua';
    let _saldoSnapshotDompet = {}; // Buat ngelacak perubahan saldo Dompet Pribadi & Kebaikan
    let modePencarian = ''; 

    // ===== JALUR TRANSAKSI: PPOB (perusahaan) atau Pribadi =====
    // Transaksi lama tanpa penanda dianggap PPOB.
    function sumberTrans(t) { return (t && t.sumber === 'Pribadi') ? 'Pribadi' : 'PPOB'; }
    function sumberDompet(dId) {
        let d = db.dompet.find(x => String(x.id) === String(dId));
        return (d && d.kategori === 'Pribadi') ? 'Pribadi' : 'PPOB';
    }
    // Otomatis: jika dompet masuk atau dompet modal berkategori Pribadi, transaksi dianggap Pribadi
    function sumberOtomatis(dMasukId, dModalId) {
        return (sumberDompet(dMasukId) === 'Pribadi' || sumberDompet(dModalId) === 'Pribadi') ? 'Pribadi' : 'PPOB';
    }
    function lolosSumber(t) { let f = db.filterSumber || 'semua'; return f === 'semua' || sumberTrans(t) === f; }
    function lolosSumberDompet(dId) { let f = db.filterSumber || 'semua'; return f === 'semua' || sumberDompet(dId) === f; }
    function sinkronFilterSumber() {
        document.querySelectorAll('.selFilterSumber').forEach(el => { el.value = db.filterSumber || 'semua'; });
    }
    // Jalur untuk kasbon (Piutang). Kasbon lama tanpa tanda dianggap PPOB.
    function sumberUtang(u) { return (u && u.sumber === 'Pribadi') ? 'Pribadi' : 'PPOB'; }
    function lolosSumberUtang(u) { let f = db.filterSumber || 'semua'; return f === 'semua' || sumberUtang(u) === f; }
    function sisaUtangNominal(u) { return (Number(u.nominal)||0) - (Array.isArray(u.cicilan) ? u.cicilan.reduce((a,c)=>a+(Number(c.nominal)||0),0) : 0); }

    // ===== STOK (opsional per produk): p.stok = angka, kosong/null = tanpa stok =====
    function produkPakaiStok(p) { return !!p && p.stok !== null && p.stok !== undefined && p.stok !== '' && !isNaN(Number(p.stok)); }
    // Catat pergerakan stok (riwayat per barang). jml: + masuk, - keluar. jenis: awal|tambah|jual|kembali|koreksi
    function catatStok(p, jenis, jml, ket) {
        if(!p || !jml) return;
        if(!db.logStok) db.logStok = [];
        let d = new Date();
        db.logStok.push({ id: Date.now() + Math.random(), t: ambilTanggal(), j: ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2), p: p.id, n: p.nama, k: jenis, d: Number(jml), s: Number(p.stok), ket: ket || '' });
        if(db.logStok.length > 6000) db.logStok = db.logStok.slice(db.logStok.length - 6000);
    }
    function kembalikanStokByTransId(transId) {
        let t = db.transaksi.find(x => String(x.id) === String(transId));
        if(t && t.voucherId) {
            let v = (db.voucher || []).find(x => String(x.id) === String(t.voucherId));
            if(v) v.stok = Number(v.stok) + (Number(t.voucherQty) || 0);
            t.voucherId = null;
        }
        if(!t || !t.stokProdukId) return;
        let p = db.produk.find(x => String(x.id) === String(t.stokProdukId));
        if(produkPakaiStok(p)) { p.stok = Number(p.stok) + (Number(t.stokQty) || 0); catatStok(p, 'kembali', Number(t.stokQty) || 0, 'Transaksi dihapus'); }
        t.stokProdukId = null;
    }

    // ===== RIWAYAT SALDO TIAP DOMPET (buku besar): mencatat SETIAP perubahan saldo, dompet apa pun =====
    // Keterangan sebab diperkirakan dari data yang berubah. Dicatat mulai sekarang (data lama tidak ada).
    let _snapRiwayat = {};
    let _snapRef = null;
    const BATAS_RIWAYAT_SALDO = 8000;

    function ambilRefRiwayat() {
        let peta = (arr, f) => new Map((arr || []).map(x => [String(x.id), f(x)]));
        let cic = 0, nomU = 0;
        (db.utang || []).forEach(u => { cic += Array.isArray(u.cicilan) ? u.cicilan.length : 0; nomU += (Number(u.nominal) || 0); });
        return {
            trans: peta(db.transaksi, t => (t.namaProduk || '') + '|' + (t.status || '')),
            peng: peta(db.pengeluaran, p => p.keterangan || ''),
            pem: peta(db.pemasukan, p => p.keterangan || ''),
            bv: peta(db.beliVoucher, v => v.nama || ''),
            mut: peta(db.mutasiManual, m => (m.dariNama || '?') + ' → ' + (m.keNama || '?')),
            set: peta(db.setoranTitipan, s => s.pemilik || ''),
            kec: peta(db.logKecocokan, l => l.nama || ''),
            cic: cic, nomU: nomU, nU: (db.utang || []).length
        };
    }

    function tebakSebabSaldo(lama, baru) {
        if(!lama) return 'Perubahan saldo';
        let k = [];
        let baruDari = (mp, lm) => { let r = []; mp.forEach((v, id) => { if(!lm.has(id)) r.push(v); }); return r; };
        baruDari(baru.trans, lama.trans).forEach(v => { let p = v.split('|'); k.push((p[1] === 'Lunas' ? 'Jualan: ' : 'Jualan (kasbon): ') + p[0]); });
        baruDari(lama.trans, baru.trans).forEach(v => k.push('Hapus/ubah transaksi: ' + v.split('|')[0]));
        baruDari(baru.peng, lama.peng).forEach(v => k.push('Biaya: ' + v));
        baruDari(lama.peng, baru.peng).forEach(v => k.push('Hapus biaya: ' + v));
        baruDari(baru.pem, lama.pem).forEach(v => k.push('Pemasukan: ' + v));
        baruDari(lama.pem, baru.pem).forEach(v => k.push('Hapus pemasukan: ' + v));
        baruDari(baru.mut, lama.mut).forEach(v => k.push('Pindah saldo ' + v));
        baruDari(baru.bv, lama.bv).forEach(v => k.push('Beli voucher: ' + v));
        baruDari(baru.set, lama.set).forEach(v => k.push('Setor titipan ke ' + v));
        baruDari(lama.set, baru.set).forEach(v => k.push('Hapus setoran ' + v));
        baruDari(baru.kec, lama.kec).forEach(v => k.push('Cek Kecocokan: ' + v));
        if(baru.cic > lama.cic) k.push('Cicilan/pelunasan kasbon');
        else if(baru.cic < lama.cic) k.push('Hapus cicilan kasbon');
        if(k.length === 0 && (baru.nomU !== lama.nomU || baru.nU !== lama.nU)) k.push('Catatan kasbon/tabungan');
        if(k.length === 0) k.push('Edit saldo manual');
        let teks = k.join('; ');
        return teks.length > 90 ? teks.slice(0, 87) + '...' : teks;
    }

    function setSnapRiwayat() {
        _snapRiwayat = {};
        db.dompet.forEach(d => { _snapRiwayat[String(d.id)] = Number(d.saldo) || 0; });
        _snapRef = ambilRefRiwayat();
    }

    // Dipanggil saat aplikasi dibuka: kalau saldo berbeda dari catatan terakhir (restore/impor/edit di luar app), catat sebagai "di luar pencatatan"
    function inisialisasiRiwayatSaldo() {
        if(!db.riwayatSaldo) db.riwayatSaldo = [];
        let tgl = ambilTanggal(), jam = ambilJamSekarang();
        db.dompet.forEach(d => {
            let s = Number(d.saldo) || 0;
            let terakhir = null;
            for(let i = db.riwayatSaldo.length - 1; i >= 0; i--) { if(String(db.riwayatSaldo[i].i) === String(d.id)) { terakhir = db.riwayatSaldo[i]; break; } }
            if(!terakhir) { if(s !== 0) db.riwayatSaldo.push({ i: d.id, t: tgl, j: jam, d: s, s: s, k: 'Saldo awal saat pencatatan riwayat dimulai' }); }
            else if(Number(terakhir.s) !== s) db.riwayatSaldo.push({ i: d.id, t: tgl, j: jam, d: s - Number(terakhir.s), s: s, k: 'Berubah di luar pencatatan (restore/impor/edit data)' });
        });
        setSnapRiwayat();
    }

    function catatRiwayatSaldo() {
        if(!db.riwayatSaldo) db.riwayatSaldo = [];
        if(!_snapRef) { setSnapRiwayat(); return; }
        let ref = ambilRefRiwayat();
        let tgl = ambilTanggal(), jam = ambilJamSekarang();
        let sebab = null;
        db.dompet.forEach(d => {
            let baru = Number(d.saldo) || 0, lama = _snapRiwayat[String(d.id)];
            if(typeof lama === 'undefined') { _snapRiwayat[String(d.id)] = baru; if(baru !== 0) db.riwayatSaldo.push({ i: d.id, t: tgl, j: jam, d: baru, s: baru, k: 'Dompet baru dengan saldo awal' }); return; }
            if(baru !== lama) {
                if(sebab === null) sebab = tebakSebabSaldo(_snapRef, ref);
                db.riwayatSaldo.push({ i: d.id, t: tgl, j: jam, d: baru - lama, s: baru, k: sebab });
                _snapRiwayat[String(d.id)] = baru;
            }
        });
        _snapRef = ref;
        if(db.riwayatSaldo.length > BATAS_RIWAYAT_SALDO) db.riwayatSaldo = db.riwayatSaldo.slice(db.riwayatSaldo.length - BATAS_RIWAYAT_SALDO);
    }

    function ubahFilterSumber(v) {
        db.filterSumber = v;
        sinkronFilterSumber();
        simpanData();
        try { renderGrafik(); } catch(e) {}
        try { updateLabaAlokasi(); } catch(e) {}
        try { renderAnalisaKategori(); } catch(e) {}
        try { renderKasbonList(); } catch(e) {}
    }

    let tempPesanWA = ""; 
    let idDompetAktif = null;
    let kasbonTabAktif = 'Piutang'; 
    let mutasiTabAktif = 'global'; 
    const namaBulanIndo = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

    // --- MESIN SUARA OFFLINE (WEB AUDIO API) ---
    function mainkanSuara(tipe) {
        try {
            let ctx = new (window.AudioContext || window.webkitAudioContext)();
            if(tipe === 'kaching') {
                let osc1 = ctx.createOscillator(); let gain1 = ctx.createGain();
                osc1.type = 'square'; osc1.frequency.setValueAtTime(800, ctx.currentTime); osc1.frequency.exponentialRampToValueAtTime(1200, ctx.currentTime + 0.1);
                gain1.gain.setValueAtTime(0.5, ctx.currentTime); gain1.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
                osc1.connect(gain1); gain1.connect(ctx.destination);
                osc1.start(); osc1.stop(ctx.currentTime + 0.1);
                setTimeout(() => {
                    let osc2 = ctx.createOscillator(); let gain2 = ctx.createGain();
                    osc2.type = 'sine'; osc2.frequency.setValueAtTime(1500, ctx.currentTime);
                    gain2.gain.setValueAtTime(0.5, ctx.currentTime); gain2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
                    osc2.connect(gain2); gain2.connect(ctx.destination);
                    osc2.start(); osc2.stop(ctx.currentTime + 0.2);
                }, 100);
            } else if(tipe === 'ting') {
                let osc = ctx.createOscillator(); let gain = ctx.createGain();
                osc.type = 'sine'; osc.frequency.setValueAtTime(1200, ctx.currentTime);
                gain.gain.setValueAtTime(0.5, ctx.currentTime); gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
                osc.connect(gain); gain.connect(ctx.destination);
                osc.start(); osc.stop(ctx.currentTime + 0.3);
            }
        } catch(e) { console.log('Suara tidak support di HP ini', e); }
    }

        window.onload = function() {
        let savedData = localStorage.getItem('sistemUMKMPro');
        if(savedData) {
            try {
                let parsedData = JSON.parse(savedData);
                db = { ...db, ...parsedData }; 
                if(typeof db.saldo !== 'undefined') { db.dompet = [{ id: Date.now(), nama: "Dompet Utama", kategori: "Kas Fisik", saldo: db.saldo, pecahan: [] }]; delete db.saldo; }
            } catch (error) {
                console.error("Data JSON bermasalah:", error);
                alert("⚠️ Sistem mendeteksi error pada data penyimpanan (JSON).\n\nJika layar nge-blank atau data hilang, silakan masuk ke 'Menu Lainnya' -> 'Data Excel / Backup' lalu gunakan tombol 'Pulihkan Data' dari file .json terakhirmu.");
            }
        }
        
        db.pelanggan.forEach(p => { if(p.nomor && !p.info) { p.info = [{ label: 'HP', value: p.nomor }]; delete p.nomor; } if(!p.info) p.info = []; });
        if(!db.dompet || db.dompet.length === 0) { db.dompet = [{ id: Date.now(), nama: "Dompet Utama", kategori: "Kas Fisik", saldo: 0, pecahan: [] }]; }
        db.dompet.forEach(d => { if(!d.pecahan) d.pecahan = []; });
        if(!db.catatan) db.catatan = [];
        if(!db.pemasukan) db.pemasukan = [];
        if(!db.logMutasiDompet) db.logMutasiDompet = [];
        db.dompet.forEach(d => { if(d.kategori === 'Pribadi' || d.kategori === 'Kebaikan') _saldoSnapshotDompet[String(d.id)] = Number(d.saldo) || 0; });
        try { inisialisasiRiwayatSaldo(); } catch(e) { console.log('Riwayat saldo:', e); }

        if(!db.kategoriProduk) db.kategoriProduk = [{ id: 'umum', nama: 'Tanpa Kategori (Umum)' }];
        if(db.kategoriProduk.length === 0) db.kategoriProduk.push({ id: 'umum', nama: 'Tanpa Kategori (Umum)' });
        db.produk.forEach(p => { if(!p.kategoriId) p.kategoriId = 'umum'; });

        if(!db.simulasi) db.simulasi = { piutang: false, utang: false, terapkanKeHeader: false };
        if(typeof db.simulasi.terapkanKeHeader === 'undefined') db.simulasi.terapkanKeHeader = false;
        
        if(!db.alokasi) { db.alokasi = [{ id: Date.now(), nama: 'Putar Modal', persen: 100 }]; }
        if(!db.pengeluaran) db.pengeluaran = [];
        if(!db.mutasiManual) db.mutasiManual = [];
        if(!db.voucher) db.voucher = [];
        if(!db.logStok) db.logStok = [];
        if(!db.kategoriBarang || !db.kategoriBarang.length) db.kategoriBarang = [{ id: 'b_umum', nama: 'Tanpa Kategori (Umum)' }];
        if(!db.beliVoucher) db.beliVoucher = [];
        if(!db.jadwal) db.jadwal = [];
        if(!db.pemasukanLain) db.pemasukanLain = [];
        if(!db.tema) db.tema = '#007bff';
        if(!db.wallpaperText) db.wallpaperText = '';
        if(!db.filterRiwayat) db.filterRiwayat = 'semua';
        if(!db.filterAlokasi) db.filterAlokasi = 'bulanIni';
        if(!db.strukToggle) db.strukToggle = { tanggal: true, pelanggan: true, barang: true, admin: true, total: true };

        if(!db.templateWA) {
            db.templateWA = {
                pelanggan: "Halo kak *[Nama]*,\nTerima kasih sudah order pada [Tgl].\n\n*Rincian Pesanan:*\n[Produk]\n\n*Total Tagihan: Rp [Total]*\nSemoga harinya menyenangkan! 🙏",
                tagihan: "Halo kak *[Nama]*,\nIzin mengingatkan untuk tagihan kasbonnya ya.\n\n*📝 Rincian Belanja:*\n[Produk]\n-----------------------------------\n*Total Tagihan Awal : Rp [Total]*\n\n*💳 Riwayat Pembayaran:*\n[RiwayatCicilan]\n*(Total Sudah Dibayar : Rp [TotalDibayar])*\n-----------------------------------\n🚨 *SISA TAGIHAN : Rp [Sisa]*\n\nMohon bantuannya untuk pelunasan ya kak, terima kasih! 🙏",
                bos: "Laporan Masuk Bos! 🚀\nTanggal: [Tgl]\nPelanggan: [Nama]\n\n*Rincian Terjual:*\n[Produk]\n\nModal: Rp [Modal]\nTotal Jual: Rp [Total]\n*Untung Bersih: Rp [Untung]*",
                pengingat: "Halo kak *[Nama]*, permisi 🙏\nMengingatkan aja nih, paket/produk *[Produk]* kakak perkiraan akan habis dalam waktu dekat (Jatuh tempo: [TglTempo]).\n\nMau sekalian diisi ulang kah kak biar nggak kehabisan? 😊"
            };
        }

        db.utang.forEach(u => { if(!u.rincianBarang) { u.rincianBarang = [{ transId: u.transId || null, tanggal: ambilTanggal(), hari: getNamaHari(ambilTanggal()), produk: u.namaProduk || "Pinjaman/Tagihan", nominal: u.nominal }]; }});
        
        try { renderKategoriSelect(); } catch(e) {}
        try { ubahTema(db.tema, db.wallpaperText, false); } catch(e) {}
        document.getElementById('kasirTanggal').value = ambilTanggal();
        document.getElementById('inputWarnaTema').value = db.tema;
        if(document.getElementById('inputWallpaperTema')) document.getElementById('inputWallpaperTema').value = db.wallpaperText || '';
        filterSaatIni = db.filterRiwayat;
        document.getElementById('filterWaktuBeranda').value = db.filterRiwayat;
        document.getElementById('periodeAlokasi').value = db.filterAlokasi;
        if(!db.filterSumber) db.filterSumber = 'semua';
        sinkronFilterSumber();
        if(db.filterRiwayat === 'custom') { 
            document.getElementById('wadahFilterCustom').style.display = 'block'; 
            if(db.filterRiwayatCustom) { document.getElementById('tglMulaiCustom').value = db.filterRiwayatCustom.mulai; document.getElementById('tglAkhirCustom').value = db.filterRiwayatCustom.akhir; }
        }
        if(db.filterAlokasi === 'custom') {
            document.getElementById('wadahFilterCustomAlokasi').style.display = 'block';
            if(db.filterAlokasiCustom) { document.getElementById('tglMulaiAlokasi').value = db.filterAlokasiCustom.mulai || ''; document.getElementById('tglAkhirAlokasi').value = db.filterAlokasiCustom.akhir || ''; }
        }
        
        // Panggil fungsi krusial ini!
        prosesBungaOtomatis();
        updateSemuaTampilan();
    };


    // MESIN BUNGA PERSEN OTOMATIS
    function prosesBungaOtomatis() {
        let hariIni = ambilTanggal();
        let adaPerubahan = false;
        
        db.dompet.forEach(d => {
            if(d.bungaPersen && d.bungaPersen > 0) {
                if(!d.bungaLastUpdate) { 
                    d.bungaLastUpdate = hariIni; 
                    adaPerubahan = true;
                } else if(d.bungaLastUpdate !== hariIni) {
                    let tglTerakhir = new Date(d.bungaLastUpdate);
                    let tglSekarang = new Date(hariIni);
                    let selisihHari = Math.floor((tglSekarang - tglTerakhir) / (1000 * 60 * 60 * 24));
                    
                    if(selisihHari > 0) {
                        // Rumus Bunga Tahunan: (Saldo x (Persen/100)) / 365 hari
                        let bungaPerHari = (d.saldo * (d.bungaPersen / 100)) / 365;
                        let totalBunga = Math.floor(bungaPerHari * selisihHari);
                        
                        if(totalBunga > 0) {
                            d.saldo += totalBunga;
                            db.pemasukanLain.push({ 
                                id: Date.now() + Math.random(), 
                                tanggal: hariIni, 
                                keterangan: `🌱 Bunga ${d.bungaPersen}% p.a (${selisihHari} hari)`, 
                                nominal: totalBunga, 
                                dompetId: d.id 
                            });
                        }
                        
                        d.bungaLastUpdate = hariIni;
                        adaPerubahan = true;
                    }
                }
            }
        });
        
        if(adaPerubahan) { simpanData(); }
    }

function simpanData(renderFungsiKhusus = null) { 
    db.transaksi.sort((a, b) => { if(a.tanggal === b.tanggal) return a.id - b.id; return a.tanggal > b.tanggal ? 1 : -1; });

    // 📜 MESIN LOG MUTASI: catat setiap perubahan saldo Dompet Pribadi & Dompet Kebaikan
    if(!db.logMutasiDompet) db.logMutasiDompet = [];
    db.dompet.forEach(d => {
        if(d.kategori === 'Pribadi' || d.kategori === 'Kebaikan') {
            let saldoBaru = Number(d.saldo) || 0;
            let saldoLama = _saldoSnapshotDompet[String(d.id)];
            if(typeof saldoLama === 'undefined') saldoLama = saldoBaru; // dompet baru, bukan mutasi
            if(saldoBaru !== saldoLama) {
                let tglLog = ambilTanggal();
                db.logMutasiDompet.push({ id: Date.now() + Math.random(), dompetId: d.id, namaDompet: d.nama, tanggal: tglLog, hari: getNamaHari(tglLog), jam: ambilJamSekarang(), selisih: saldoBaru - saldoLama, saldoBaru: saldoBaru });
            }
            _saldoSnapshotDompet[String(d.id)] = saldoBaru;
        }
    });

    try { catatRiwayatSaldo(); } catch(e) { console.log('Riwayat saldo:', e); }

    let jsonString = JSON.stringify(db);
    
    try {
        localStorage.setItem('sistemUMKMPro', jsonString); 
        if(typeof fbTandaiUbah === 'function') { try { fbTandaiUbah(); } catch(e) {} }
        
        if (typeof renderFungsiKhusus === 'function') {
            renderFungsiKhusus();
        } else {
            updateSemuaTampilan(); 
        }
    } catch (e) {
        if (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED') {
            alert("⚠️ PERINGATAN: Memori browser penuh! Segera Backup Data (Excel/JSON) dan hapus Riwayat Transaksi lama.");
        } else {
            alert("Gagal menyimpan data: " + e.message);
        }
    }
}
    
    function formatTanggalIndo(tglStr) {
        if(!tglStr) return "";
        let parts = tglStr.split('-');
        if(parts.length !== 3) return tglStr;
        let d = parseInt(parts[2]), m = parseInt(parts[1]), y = parseInt(parts[0]);
        let hari = getNamaHari(tglStr);
        return `${hari}, ${d} ${namaBulanIndo[m-1]} ${y}`;
    }
    

    function formatInputRupiah(e) { 
        let v = e.target.value.replace(/[^0-9]/g, ''); 
        if (v === '') {
            e.target.value = '';
        } else if (/^0+$/.test(v)) {
            // Jika isinya cuma kumpulan angka nol (misal: 000), biarkan saja agar bisa diketik angka baru di depannya
            e.target.value = v; 
        } else {
            e.target.value = parseInt(v, 10).toLocaleString('id-ID'); 
        }
    }
    function getAngkaMurni(str) { return parseInt(str.toString().replace(/[^0-9]/g, ''), 10) || 0; }
    function formatRupiah(angka) { return (parseInt(angka) || 0).toLocaleString('id-ID'); } // Diperbaiki: Tambahan || 0 sebagai pengaman
    function ambilTanggal() { let d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
    function getNamaHari(tglString) { return ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"][new Date(tglString).getDay()]; }
    function ambilJamSekarang() { let d = new Date(); return String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0'); }
    
    function salinTeks(teks, pesan = "Berhasil disalin!") {
        if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard.writeText(teks).then(() => alert(pesan)).catch(e => copyFallback(teks, pesan));
        } else { copyFallback(teks, pesan); }
    }
    function copyFallback(teks, pesan) {
        let t = document.createElement("textarea"); t.value = teks; t.style.position = "fixed"; t.style.left = "-9999px"; document.body.appendChild(t); t.select();
        try { document.execCommand('copy'); alert(pesan); } catch (err) { alert("Gagal menyalin otomatis. Browser tidak support."); }
        document.body.removeChild(t);
    }
    // ========================================================
    // AKHIR AREA KHUSUS MESIN FOLDER
    // ========================================================

    function updateSemuaTampilan() {
        let sal = db.dompet.filter(d => d.kategori !== 'Pribadi' && d.kategori !== 'Kebaikan').reduce((s, d) => s + parseInt(d.saldo||0), 0); 
        let salPribadi = db.dompet.filter(d => d.kategori === 'Pribadi').reduce((s, d) => s + parseInt(d.saldo||0), 0);
        let salKebaikan = db.dompet.filter(d => d.kategori === 'Kebaikan').reduce((s, d) => s + parseInt(d.saldo||0), 0);

        let elBadgeKebaikan = document.getElementById('badge-dompet-kebaikan');
        if(elBadgeKebaikan) {
            if(db.dompet.some(d => d.kategori === 'Kebaikan')) {
                elBadgeKebaikan.style.display = 'block';
                document.getElementById('displaySaldoKebaikan').innerText = formatRupiah(salKebaikan);
            } else {
                elBadgeKebaikan.style.display = 'none';
            }
        }
        
        let elBadgePribadi = document.getElementById('badge-dompet-pribadi');
        if(elBadgePribadi) {
            if(salPribadi > 0 || db.dompet.some(d => d.kategori === 'Pribadi')) {
                elBadgePribadi.style.display = 'block';
                document.getElementById('displaySaldoPribadi').innerText = formatRupiah(salPribadi);
            } else {
                elBadgePribadi.style.display = 'none';
            }
        } 
        let totalPiutang = db.utang
    .filter(u => u.jenis === 'Piutang' && u.status !== 'Lunas')
    .reduce((s, u) => s + (
        (Number(u.nominal) || 0) -
        (Array.isArray(u.cicilan)
            ? u.cicilan.reduce((a, c) => a + (Number(c.nominal) || 0), 0)
            : 0)
    ), 0);

let totalUtang = db.utang
    .filter(u => u.jenis === 'Utang' && u.status !== 'Lunas')
    .reduce((s, u) => s + (
        (Number(u.nominal) || 0) -
        (Array.isArray(u.cicilan)
            ? u.cicilan.reduce((a, c) => a + (Number(c.nominal) || 0), 0)
            : 0)
    ), 0);

/*
 * DANA CICILAN PELANGGAN
 * ------------------------------------------
 * Ini adalah uang yang sudah masuk ke dompet,
 * tetapi belum dialokasikan untuk melunasi
 * produk tertentu.
 *
 * Jadi TIDAK ditambahkan lagi ke Saldo.
 */
let danaCicilanPelanggan = db.utang
    .filter(u => u.jenis === 'Piutang' && u.status !== 'Lunas')
    .reduce((total, u) => {
        if (!Array.isArray(u.cicilan)) return total;

        return total + u.cicilan.reduce((hasil, c) => {
            let masuk = Number(c.nominal) || 0;

            let sudahDialokasikan = Array.isArray(c.alokasi)
                ? c.alokasi.reduce((a, x) => a + (Number(x.nominal) || 0), 0)
                : 0;

            let sisaBelumDialokasikan = masuk - sudahDialokasikan;

            return hasil + Math.max(0, sisaBelumDialokasikan);
        }, 0);
    }, 0);

let untungDiKasbon = db.transaksi
    .filter(t => t.status !== 'Lunas')
    .reduce((s, t) => s + (Number(t.untung) || 0), 0);

let modalDiKasbon = totalPiutang - untungDiKasbon;

if(modalDiKasbon < 0) {
    modalDiKasbon = 0;
    untungDiKasbon = totalPiutang;
}

/*
 * SALDO PORTAL
 * Dana Cicilan TIDAK ditambahkan lagi.
 * Karena uang tersebut sudah berada di Saldo Aktual.
 */
let salPortal = sal;

if (db.simulasi.piutang) salPortal += modalDiKasbon;
if (db.simulasi.untungKasbon) salPortal += untungDiKasbon;
let nilaiVoucher = (db.voucher || []).reduce((s, v) => s + (Number(v.stok) || 0) * (Number(v.beli) || 0), 0);
if (db.simulasi.voucher) salPortal += nilaiVoucher;
if (db.simulasi.utang) salPortal -= totalUtang;

        let elBadge = document.getElementById('badge-header-saldo');
        if (db.simulasi.terapkanKeHeader) { 
            elBadge.classList.add('saldo-simulasi'); 
            elBadge.innerHTML = `⚠️ Saldo + Simulasi: Rp <span id="displaySaldo">${formatRupiah(salPortal)}</span>`; 
        } else { 
            elBadge.classList.remove('saldo-simulasi'); 
            elBadge.innerHTML = `Total Saldo Sistem: Rp <span id="displaySaldo">${formatRupiah(sal)}</span>`; 
        }

        if(document.getElementById('portal-saldo-asli')) {

    // Saldo fisik/aktual semua dompet
    document.getElementById('portal-saldo-asli').innerText =
        formatRupiah(sal);

    // Dana cicilan yang sudah masuk dompet tetapi belum dialokasikan
    if(document.getElementById('portal-dana-cicilan')) {
        document.getElementById('portal-dana-cicilan').innerText =
            formatRupiah(danaCicilanPelanggan);
    }

    // Saldo bebas = saldo aktual - dana cicilan
    let saldoBebas = sal - danaCicilanPelanggan;

    if(document.getElementById('portal-saldo-bebas')) {
        document.getElementById('portal-saldo-bebas').innerText =
            formatRupiah(saldoBebas);
    }

    if(document.getElementById('portal-angka-piutang-modal')) {
        document.getElementById('portal-angka-piutang-modal').innerText =
            formatRupiah(modalDiKasbon);
    }

    if(document.getElementById('portal-potensi-untung')) {
        document.getElementById('portal-potensi-untung').innerText =
            formatRupiah(untungDiKasbon);
    }

    if(document.getElementById('portal-nilai-voucher')) {
        document.getElementById('portal-nilai-voucher').innerText = formatRupiah(nilaiVoucher);
    }

    if(document.getElementById('portal-angka-utang')) {
        document.getElementById('portal-angka-utang').innerText =
            formatRupiah(totalUtang);
    }

    let elTotal = document.getElementById('portal-total-akhir');

    if(elTotal) {
        elTotal.innerText = formatRupiah(salPortal);
        elTotal.className =
            salPortal < 0 ? "text-red" : "text-blue";
    }

    document.getElementById('cb-portal-piutang').checked =
        db.simulasi.piutang;

    if(document.getElementById('cb-portal-untung')) {
        document.getElementById('cb-portal-untung').checked =
            db.simulasi.untungKasbon || false;
    }

    if(document.getElementById('cb-portal-voucher')) document.getElementById('cb-portal-voucher').checked = db.simulasi.voucher || false;

    document.getElementById('cb-portal-utang').checked =
        db.simulasi.utang;

    if(document.getElementById('cb-portal-header')) {
        document.getElementById('cb-portal-header').checked =
            db.simulasi.terapkanKeHeader;
    }
}

        // Hitungan kaku Omset dihapus, sudah dipindah ke Mesin Kalkulator Dinamis
        document.getElementById('rekapPiutang').innerText = formatRupiah(totalPiutang); document.getElementById('rekapUtang').innerText = formatRupiah(totalUtang);

        let opsiDompet = db.dompet.map(d => `<option value="${d.id}">${d.nama} (Rp ${formatRupiah(d.saldo)})</option>`).join('');
        let opsiDompetUtang = `<option value="none">-- Tanpa Dompet / Lewati --</option>` + opsiDompet;
        
        let simpanPilihan = (id) => document.getElementById(id) ? document.getElementById(id).value : null;
        let pMutasiDari = simpanPilihan('mutasiDari'), pMutasiKe = simpanPilihan('mutasiKe'), pUtang = simpanPilihan('utangDompetId'), pEditKasbon = simpanPilihan('editKasbonDompet'), pPengeluaran = simpanPilihan('pengeluaranDompetId');
        let pKasirAdmin = simpanPilihan('kasirDompetAdmin');
        let pKasirModal = simpanPilihan('kasirDompetModal'), pKasirMasuk = simpanPilihan('kasirDompetMasuk'), pProdModal = simpanPilihan('produkDompetModal'), pProdMasuk = simpanPilihan('produkDompetMasuk'), pProdModalRes = simpanPilihan('produkDompetModalReseller'), pProdMasukRes = simpanPilihan('produkDompetMasukReseller');

        if(document.getElementById('mutasiDari')) { document.getElementById('mutasiDari').innerHTML = opsiDompet; if(pMutasiDari) document.getElementById('mutasiDari').value = pMutasiDari; }
        if(document.getElementById('mutasiKe')) { document.getElementById('mutasiKe').innerHTML = opsiDompet; if(pMutasiKe) document.getElementById('mutasiKe').value = pMutasiKe; }
        if(document.getElementById('filterMutasiDompet')) { document.getElementById('filterMutasiDompet').innerHTML = opsiDompet; }
        
        if(document.getElementById('utangDompetId')) { document.getElementById('utangDompetId').innerHTML = opsiDompetUtang; if(pUtang) document.getElementById('utangDompetId').value = pUtang; }
        if(document.getElementById('editKasbonDompet')) { document.getElementById('editKasbonDompet').innerHTML = opsiDompetUtang; if(pEditKasbon) document.getElementById('editKasbonDompet').value = pEditKasbon; }
        if(document.getElementById('pengeluaranDompetId')) { document.getElementById('pengeluaranDompetId').innerHTML = opsiDompetUtang; if(pPengeluaran) document.getElementById('pengeluaranDompetId').value = pPengeluaran; }
        if(document.getElementById('pemasukanDompetId')) { let pPemasukan = simpanPilihan('pemasukanDompetId'); document.getElementById('pemasukanDompetId').innerHTML = opsiDompetUtang; if(pPemasukan) document.getElementById('pemasukanDompetId').value = pPemasukan; }
        
        if(document.getElementById('kasirDompetModal')) { document.getElementById('kasirDompetModal').innerHTML = opsiDompetUtang; if(pKasirModal) document.getElementById('kasirDompetModal').value = pKasirModal; }
        if(document.getElementById('kasirDompetMasuk')) { document.getElementById('kasirDompetMasuk').innerHTML = opsiDompetUtang; if(pKasirMasuk) document.getElementById('kasirDompetMasuk').value = pKasirMasuk; }
        if(document.getElementById('kasirDompetAdmin')) { document.getElementById('kasirDompetAdmin').innerHTML = opsiDompetUtang; if(pKasirAdmin) document.getElementById('kasirDompetAdmin').value = pKasirAdmin; }
        if(document.getElementById('editTransDompetModal')) document.getElementById('editTransDompetModal').innerHTML = opsiDompetUtang;
        if(document.getElementById('editTransDompetMasuk')) document.getElementById('editTransDompetMasuk').innerHTML = opsiDompetUtang;
        if(document.getElementById('cicilanDompetMasuk')) document.getElementById('cicilanDompetMasuk').innerHTML = opsiDompetUtang;
        if(document.getElementById('tabunganDompetId')) document.getElementById('tabunganDompetId').innerHTML = opsiDompet; // Dropdown tabungan
        if(document.getElementById('produkDompetModal')) { document.getElementById('produkDompetModal').innerHTML = opsiDompetUtang; if(pProdModal) document.getElementById('produkDompetModal').value = pProdModal; }
        if(document.getElementById('produkDompetMasuk')) { document.getElementById('produkDompetMasuk').innerHTML = opsiDompetUtang; if(pProdMasuk) document.getElementById('produkDompetMasuk').value = pProdMasuk; }
        if(document.getElementById('produkDompetModalReseller')) { document.getElementById('produkDompetModalReseller').innerHTML = opsiDompetUtang; if(pProdModalRes) document.getElementById('produkDompetModalReseller').value = pProdModalRes; }
        if(document.getElementById('produkDompetMasukReseller')) { document.getElementById('produkDompetMasukReseller').innerHTML = opsiDompetUtang; if(pProdMasukRes) document.getElementById('produkDompetMasukReseller').value = pProdMasukRes; }
        
        try { renderDaftarTransaksiBeranda(); } catch(e) {}
        
        try { renderRiwayatFull(); } catch(e) {}
        
        try { renderDaftarProduk(); } catch(e) {}
        try { renderDaftarPelanggan(); } catch(e) {}
        try { renderKasbonList(); } catch(e) {}
        try { renderPengeluaranList(); } catch(e) {}
        try { renderPemasukanList(); } catch(e) {}
        
        try { renderDaftarDompetFolder(); } catch(e) { console.log("Gagal memuat folder dompet: ", e); }
        
        try { renderAlokasiList(); } catch(e) {}
        try { renderStok(); } catch(e) {}
        try { renderCatatanList(); } catch(e) {}
    }

    // Pendaftaran Service Worker agar aplikasi bisa diinstal (PWA)
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('sw.js').then(reg => {
                console.log('Service Worker PWA berhasil didaftarkan!', reg);
            }).catch(err => {
                console.log('Pendaftaran Service Worker gagal:', err);
            });
        });
    }
