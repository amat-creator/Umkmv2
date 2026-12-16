// ===== navigasi.js : Pindah halaman, tema, pencarian, tombol kembali =====


    function bukaHalaman(pg, nav, jd) { 
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active')); 
        document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active')); 
        document.getElementById('page-'+pg).classList.add('active'); 
        if(nav) nav.classList.add('active'); 
        document.getElementById('judulHalaman').innerText = jd; 
        window.scrollTo({ top: 0, behavior: 'smooth' }); 
        if(pg==='menu') kembaliKeMenu(); 
    }
    
    function bukaSubHalaman(sub) { 
        document.getElementById('main-menu-grid').style.display = 'none';
        
        let allSub = ['sub-pengeluaran','sub-pemasukan','sub-log-mutasi','sub-kategori','sub-analisa-kategori','sub-grafik','sub-pelanggan','sub-alokasi','sub-dompet','sub-portal','sub-wa','sub-backup','sub-tema','sub-dompet-detail','sub-riwayat','sub-mutasi','sub-struk-manual','sub-rapor-pelanggan','sub-catatan','sub-jadwal','sub-voucher'];
        allSub.forEach(s => { let el = document.getElementById(s); if(el) el.style.display = 'none'; });

        document.getElementById(sub).style.display = 'block'; 
        
        let jd = "Menu Lainnya"; 
        if(sub==='sub-rapor-pelanggan') { jd="Rapor Pelanggan"; renderRaporPelanggan(); }
        if(sub==='sub-analisa-kategori') { jd="Laporan Folder"; renderAnalisaKategori(); }
        if(sub==='sub-pengeluaran') { jd="Pengeluaran"; document.getElementById('pengeluaranTgl').value = ambilTanggal(); }
        if(sub==='sub-pelanggan') { jd="Data Pelanggan"; renderDaftarPelanggan(); } 
        if(sub==='sub-dompet') { jd="Dompet Manual"; renderDaftarDompetFolder(); } 
        if(sub==='sub-backup') { jd="Data Excel"; cekKapasitasMemori(); } 
        if(sub==='sub-tema') jd="Tema Aplikasi"; 
        if(sub==='sub-riwayat') jd="Riwayat Full"; 
        if(sub==='sub-alokasi') { jd="Bagi Hasil"; updateLabaAlokasi(); } 
        if(sub==='sub-wa') { jd="Struk WA"; document.getElementById('tplPelanggan').value=db.templateWA.pelanggan; document.getElementById('tplTagihan').value=db.templateWA.tagihan; document.getElementById('tplBos').value=db.templateWA.bos; if(document.getElementById('tplPengingat')) document.getElementById('tplPengingat').value=db.templateWA.pengingat || "Halo kak *[Nama]*, permisi 🙏\nMengingatkan aja nih, paket/produk *[Produk]* kakak perkiraan akan habis dalam waktu dekat (Jatuh tempo: [TglTempo]).\n\nMau sekalian diisi ulang kah kak biar nggak kehabisan? 😊"; } 
        if(sub==='sub-kategori') { jd="Kategori Produk"; renderKategoriMasterList(); }
        if(sub==='sub-jadwal') { jd="Jadwal Isi Ulang"; renderJadwalList(); }
        if(sub==='sub-portal') { jd="Portal Dompet"; } 
        if(sub==='sub-grafik') { jd="Grafik Bisnis"; renderGrafik(); } 
        if(sub==='sub-mutasi') { jd="Mutasi Saldo"; document.getElementById('mutasiTglMulai').value = ambilTanggal(); document.getElementById('mutasiTglAkhir').value = ambilTanggal(); renderMutasiSaldo(); }
        if(sub==='sub-struk-manual') { 
            jd="Struk Manual"; 

            document.getElementById('strukManualTanggal').value =
                ambilTanggal();

            loadConfigStruk();

            // Muat draft terakhir jika tersedia
            muatDraftStrukManual();

            updatePreviewStruk(); 
        }
        if(sub==='sub-catatan') { jd="Catatan Bebas"; renderCatatanList(); }
        if(sub==='sub-pemasukan') { jd="Pemasukan"; document.getElementById('pemasukanTgl').value = ambilTanggal(); renderPemasukanList(); }
        if(sub==='sub-log-mutasi') { jd="Riwayat Mutasi Dompet"; renderLogMutasiDompet(); }
        if(sub==='sub-voucher') { jd="Kelola Voucher"; renderDaftarVoucher(); }
        document.getElementById('judulHalaman').innerText = jd; 
        window.scrollTo({ top: 0, behavior: 'smooth' }); 
    }

    function ubahTema(warna, wallpaper, simpan = true) {
        if(!warna) warna = '#007bff';
        document.documentElement.style.setProperty('--primary', warna);
        
        if(wallpaper && wallpaper.trim() !== "") {
            document.body.style.backgroundImage = `url('${wallpaper}')`;
            document.querySelector('.app-container').style.background = "rgba(244, 247, 246, 0.82)";
        } else {
            document.body.style.backgroundImage = "none";
            document.querySelector('.app-container').style.background = "#f4f7f6";
        }
        
        if(simpan) { 
            db.tema = warna; 
            db.wallpaperText = wallpaper; 
            localStorage.setItem('sistemUMKMPro', JSON.stringify(db)); 
        }
    }

    function pilihPresetTema(warna, wallpaperUrl) {
        document.getElementById('inputWarnaTema').value = warna;
        document.getElementById('inputWallpaperTema').value = wallpaperUrl;
        ubahTema(warna, wallpaperUrl, false);
    }

    function terapkanTemaBebas() {
        let wrn = document.getElementById('inputWarnaTema').value;
        let wlp = document.getElementById('inputWallpaperTema').value.trim();
        ubahTema(wrn, wlp, true);
        alert("✨ Tema Aesthetic Berhasil Dikunci!");
        kembaliKeMenu();
    }
    
                function kembaliKeMenu() { 
        let allSub = ['sub-pengeluaran','sub-pemasukan','sub-log-mutasi','sub-kategori','sub-grafik','sub-pelanggan','sub-alokasi','sub-dompet','sub-portal','sub-wa','sub-backup','sub-tema','sub-dompet-detail','sub-riwayat','sub-mutasi','sub-struk-manual','sub-rapor-pelanggan','sub-catatan','sub-jadwal','sub-voucher'];
        allSub.forEach(s => { let el = document.getElementById(s); if(el) el.style.display = 'none'; });
        
        if(document.getElementById('sub-analisa-kategori')) document.getElementById('sub-analisa-kategori').style.display = 'none';
        document.getElementById('main-menu-grid').style.display = 'grid'; 
        document.getElementById('judulHalaman').innerText = 'Menu Lainnya'; 
        idDompetAktif = null;
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function bukaPencarian(tipe) { 
        modePencarian = tipe; 
        document.getElementById('modal-pencarian').classList.add('active'); 
        document.getElementById('judulPencarian').innerText = tipe.includes('voucher') ? 'Pencarian Voucher' : ((tipe.includes('produk')) ? 'Pencarian Produk' : 'Pencarian Pelanggan'); 
        let input = document.getElementById('inputPencarian'); 
        input.value = ''; 
        filterPencarian(); 
        setTimeout(() => input.focus(), 100);
    }

    function tutupPencarian() { 
        document.getElementById('modal-pencarian').classList.remove('active'); 
    }

    function filterPencarian() {
        let kwRaw = document.getElementById('inputPencarian').value.toLowerCase(); 
        let kw = kwRaw.replace(/[^a-z0-9]/gi, ''); // Bersihkan spasi & simbol agar toleransi typo
        let html = '';
        if (modePencarian.startsWith('produk')) {
            let data = db.produk.map((p, i) => ({...p, idAsli: p.id})).filter(p => p.nama.toLowerCase().replace(/[^a-z0-9]/gi, '').includes(kw));
            if(data.length) html = data.map(p => `<div class="search-item" onclick="pilihProduk('${p.idAsli}', '${p.nama.replace(/'/g, "\\'").replace(/"/g, "&quot;")}', ${p.modal || 0}, ${p.harga || 0}, ${p.modalReseller || p.modal || 0}, ${p.hargaReseller || p.harga || 0}, '${p.dompetModal || 'none'}', '${p.dompetMasuk || 'none'}', '${p.dompetModalReseller || 'none'}', '${p.dompetMasukReseller || 'none'}')"><b>${p.nama}</b><span class="text-blue text-small">Rp ${formatRupiah(p.harga)}</span></div>`).join('');
            else html = `<div class="text-small text-center" style="padding:20px;">Pencarian tidak ditemukan.</div>`;
        }
        else if (modePencarian.startsWith('voucher')) {
            let data = db.voucher.map((v, i) => ({...v, idAsli: v.id})).filter(v => v.nama.toLowerCase().replace(/[^a-z0-9]/gi, '').includes(kw) && Number(v.stok) > 0);
            if(data.length) html = data.map(v => {
                let expTxt = v.tanggalKadaluarsa ? ` · Exp ${formatTanggalIndo(v.tanggalKadaluarsa).split(', ')[1] || v.tanggalKadaluarsa}` : '';
                let expWarna = v.tanggalKadaluarsa && v.tanggalKadaluarsa < ambilTanggal() ? ' style="color:#dc3545;"' : '';
                return `<div class="search-item" onclick="pilihVoucherKasir('${v.idAsli}', '${v.nama.replace(/'/g, "\\'").replace(/"/g, "&quot;")}', ${v.modal || 0}, ${v.harga || 0}, '${v.dompetModal || 'none'}', '${v.dompetMasuk || 'none'}')"><b>🎟️ ${v.nama}</b><span class="text-blue text-small"${expWarna}>Rp ${formatRupiah(v.harga)} · Stok ${Number(v.stok)}${expTxt}</span></div>`;
            }).join('');
            else html = `<div class="text-small text-center" style="padding:20px;">Voucher tidak ditemukan / stok habis.</div>`;
        }
        else if (modePencarian.startsWith('pelanggan')) {
            let data = db.pelanggan.map((p, i) => ({...p, idAsli: p.id})).filter(p => { 
                if(p.nama.toLowerCase().replace(/[^a-z0-9]/gi, '').includes(kw)) return true; 
                let foundInInfo = false; 
                (p.info||[]).forEach(inf => { if(inf.label.toLowerCase().replace(/[^a-z0-9]/gi, '').includes(kw) || inf.value.toLowerCase().replace(/[^a-z0-9]/gi, '').includes(kw)) foundInInfo = true; }); 
                return foundInInfo; 
            });
            if("umum pelanggan baru".replace(/[^a-z0-9]/gi, '').includes(kw) || kw === "") html += `<div class="search-item" onclick="pilihPelanggan('', 'Umum / Pelanggan Baru')"><b>Umum / Pelanggan Baru</b></div>`;
            html += data.map(p => {
                let namaAman = p.nama.replace(/\r/g, '').replace(/'/g, "\\'").replace(/"/g, "&quot;");
                return `<div class="search-item" onclick="pilihPelanggan('${p.idAsli}', '${namaAman}')"><b>${p.nama.replace(/\r/g, '')}</b></div>`;
            }).join('');
        }
        document.getElementById('listHasilPencarian').innerHTML = html;
    }
    
        function pilihProduk(i, nama, m, h, mReseller, hReseller, dModal, dMasuk, dModalRes, dMasukRes) { 
        let pelId = document.getElementById('kasirPelangganId') ? document.getElementById('kasirPelangganId').value : '';
        let modalFinal = m;
        let hargaFinal = h;
        let dompetModalFinal = dModal; // Default dompet modal biasa
        let dompetMasukFinal = dMasuk; // Default dompet masuk biasa

        // Logic Kasir Pintar: Jika pembeli adalah Reseller, ambil jalur amat
        if(pelId) {
            let pel = db.pelanggan.find(x => String(x.id) === String(pelId));
            if(pel && pel.tipe === 'Reseller') {
                modalFinal = mReseller !== undefined ? mReseller : m;
                hargaFinal = hReseller !== undefined ? hReseller : h;
                // Ambil dompet modal & masuk reseller jika ada
                if(dModalRes && dModalRes !== 'none') dompetModalFinal = dModalRes;
                if(dMasukRes && dMasukRes !== 'none') dompetMasukFinal = dMasukRes;
            }
        }

        if (modePencarian === 'produk-edit') {
            document.getElementById('editTransProduk').value = nama; 
            document.getElementById('editTransModal').value = formatRupiah(modalFinal); 
            document.getElementById('editTransTotal').value = formatRupiah(hargaFinal); 
            if(dompetModalFinal && dompetModalFinal !== 'none') document.getElementById('editTransDompetModal').value = dompetModalFinal;
            if(dompetMasukFinal && dompetMasukFinal !== 'none') document.getElementById('editTransDompetMasuk').value = dompetMasukFinal;
        } else {
            document.getElementById('kasirNamaProduk').value = nama; 
            document.getElementById('kasirHargaModal').value = formatRupiah(modalFinal); 
            document.getElementById('kasirHargaJual').value = formatRupiah(hargaFinal); 
            if(dompetModalFinal && dompetModalFinal !== 'none') document.getElementById('kasirDompetModal').value = dompetModalFinal;
            if(dompetMasukFinal && dompetMasukFinal !== 'none') document.getElementById('kasirDompetMasuk').value = dompetMasukFinal;
            if(document.getElementById('kasirVoucherId')) document.getElementById('kasirVoucherId').value = '';
            if(document.getElementById('kasirSimpanProduk')) document.getElementById('kasirSimpanProduk').disabled = false;
        }
        tutupPencarian(); 
    }

    function pilihPelanggan(i, nama) { 
        let noHp = '';
        if(i) { 
            let pData = db.pelanggan.find(x => String(x.id) === String(i)); 
            if(pData && pData.info) {
                let hpInfo = pData.info.find(inf => inf.label.toLowerCase().includes('hp') || inf.label.toLowerCase().includes('wa'));
                if(hpInfo) noHp = hpInfo.value;
            }
        }

        if (modePencarian === 'pelanggan-kasir') {
            let isReseller = false;
            if(i) { let pData = db.pelanggan.find(x => String(x.id) === String(i)); if(pData && pData.tipe === 'Reseller') isReseller = true; }
            document.getElementById('kasirPelangganId').value = i; document.getElementById('labelKasirPelanggan').innerHTML = `<b>${nama} ${isReseller ? '⭐' : ''}</b>`; 
            if(document.getElementById('kasirTargetId') && noHp) document.getElementById('kasirTargetId').value = noHp;
            
            // INJECT HTML UNTUK SPLIT PAYMENT TABUNGAN
            let wadahDep = document.getElementById('wadahDepositKasir');
            if(wadahDep) {
                let totalDeposit = 0;
                let utangToko = db.utang.filter(u => u.nama === nama && u.jenis === 'Utang' && u.status !== 'Lunas');
                utangToko.forEach(u => {
                    let sisa = (Number(u.nominal)||0) - (u.cicilan ? u.cicilan.reduce((a,c)=>a+Number(c.nominal),0) : 0);
                    if(sisa > 0) totalDeposit += sisa;
                });
                if(totalDeposit > 0) {
                    wadahDep.innerHTML = `
                        <span style="font-size:12px; color:#856404; display:block; margin-bottom:5px;">💡 Pelanggan ini punya Saldo Tabungan: <b id="teksSaldoDeposit">Rp ${formatRupiah(totalDeposit)}</b></span>
                        <label style="font-size:12px; font-weight:bold; cursor:pointer; color:#856404;">Potong bayar dari tabungan (Rp):</label>
                        <input type="text" inputmode="numeric" id="kasirInputDeposit" placeholder="Ketik nominal..." oninput="formatInputRupiah(event)" style="border-color:#ffc107; margin-top:5px; margin-bottom:0;">
                        <input type="hidden" id="kasirNominalDeposit" value="${totalDeposit}">
                    `;
                    wadahDep.style.display = 'block';
                } else {
                    wadahDep.style.display = 'none';
                    wadahDep.innerHTML = '';
                }
            }
        } else if (modePencarian === 'pelanggan-utang') {
            document.getElementById('utangPelangganId').value = i; document.getElementById('labelUtangPelanggan').innerHTML = `<b>${nama}</b>`; 
        } else if (modePencarian === 'pelanggan-tabungan') {
            document.getElementById('tabunganPelangganId').value = i; document.getElementById('labelTabunganPelanggan').innerHTML = `<b>${nama}</b>`; 
        } else if (modePencarian === 'pelanggan-transfer-tabungan') {
            document.getElementById('transferTabunganKeNama').value = nama; document.getElementById('labelTransferTabunganKe').innerHTML = `<b>${nama}</b>`; 
        } else if (modePencarian === 'pelanggan-edit-kasbon') {
            document.getElementById('editKasbonNama').value = nama; document.getElementById('labelEditKasbonPelanggan').innerHTML = `<b>${nama}</b>`; 
        } else if (modePencarian === 'pelanggan-edit-trans') {
            document.getElementById('editTransPelangganNama').value = nama; document.getElementById('labelEditTransPelanggan').innerHTML = `<b>${nama}</b>`; 
        } else if (modePencarian === 'pelanggan-jadwal') {
            document.getElementById('jadwalPelangganNama').value = nama; document.getElementById('labelJadwalPelanggan').innerHTML = `<b>${nama}</b>`;
            if(document.getElementById('jadwalTargetId') && noHp) document.getElementById('jadwalTargetId').value = noHp;
        }
        tutupPencarian(); 

        // OVERRIDE UI KASBON (Sapu Bersih yang Lama)
        let tUtang = document.getElementById('tab-btn-utang'); if(tUtang) tUtang.innerHTML = "💰 Tabungan / Titipan";
        let jUtang = document.getElementById('jenisUtang');
        if(jUtang && jUtang.options.length > 1) {
            jUtang.options[0].text = "Pelanggan Ngasbon (Piutang)";
            jUtang.options[1].text = "Pelanggan Nabung/Titip Uang (Tabungan)";
        }
    }

    // [ FITUR UX ] KLIK DI LUAR MODAL UNTUK MENUTUP
    window.addEventListener('click', function(e) {
        if (e.target.classList.contains('modal-popup') || e.target.classList.contains('modal-search')) {
            e.target.classList.remove('active');
        }
    });

    // [ FITUR 17 ] PENGAMAN TOMBOL KEMBALI HP (HARDWARE BACK BUTTON)
    history.pushState(null, null, window.location.href);
    window.addEventListener('popstate', function(event) {
        let adaModal = document.querySelector('.modal-popup.active, .modal-search.active');
        let menuTertutup = document.getElementById('main-menu-grid') && document.getElementById('main-menu-grid').style.display === 'none';
        let detailDompet = document.getElementById('sub-dompet-detail') && document.getElementById('sub-dompet-detail').style.display === 'block';

        if (adaModal) {
            adaModal.classList.remove('active');
            history.pushState(null, null, window.location.href); 
        } else if (detailDompet) {
            kembaliKeDompetUtama();
            history.pushState(null, null, window.location.href);
        } else if (menuTertutup && document.getElementById('page-menu').classList.contains('active')) {
            kembaliKeMenu();
            history.pushState(null, null, window.location.href);
        } else {
            // Jika tidak ada pop-up, biarkan keluar dari aplikasi dengan normal
        }
    });
