// ===== kasir.js : Transaksi, riwayat, edit transaksi =====


    // ===== Voucher di Kasir: potong modal, harga jual tetap =====
    function bukaPilihVoucher() {
        let ada = (db.voucher || []).filter(v => Number(v.stok) > 0);
        document.getElementById('listPilihVoucher').innerHTML = ada.length
            ? ada.map(v => `<button type="button" class="btn-outline" style="display:block; width:100%; text-align:left; margin-bottom:6px;" onclick="pilihVoucherKasir('${v.id}')">🎟️ <b>${v.nama}</b><br><span style="font-size:11px;">Potong modal Rp ${formatRupiah(v.potongan)} · sisa ${v.stok} lembar</span></button>`).join('')
            : '<div class="text-small">Belum ada voucher yang tersedia. Beli dulu di halaman Dompet (🎟️ Beli Voucher).</div>';
        document.getElementById('modal-pilih-voucher').classList.add('active');
    }
    function pilihVoucherKasir(id) {
        document.getElementById('kasirVoucherId').value = id;
        document.getElementById('modal-pilih-voucher').classList.remove('active');
        tampilVoucherKasir();
    }
    function lepasVoucherKasir() { document.getElementById('kasirVoucherId').value = ''; tampilVoucherKasir(); }
    function tampilVoucherKasir() {
        let el = document.getElementById('kasirInfoVoucher'), id = document.getElementById('kasirVoucherId').value;
        let v = id ? (db.voucher || []).find(x => String(x.id) === String(id)) : null;
        if(!v) { el.style.display = 'none'; el.innerHTML = ''; return; }
        let m = getAngkaMurni(document.getElementById('kasirHargaModal').value), j = getAngkaMurni(document.getElementById('kasirHargaJual').value);
        let pot = Math.min(Number(v.potongan), m || Number(v.potongan));
        let info = m > 0 ? `<br>Modal Rp ${formatRupiah(m)} → <b>Rp ${formatRupiah(m - pot)}</b> (per barang)` + (j > 0 ? `<br>Untung per barang: <b>Rp ${formatRupiah(j - (m - pot) - Number(v.beli))}</b> <span style="color:#666;">(sudah dikurangi harga beli voucher Rp ${formatRupiah(v.beli)})</span>` : '') : '<br>Isi harga modal untuk melihat hasilnya.';
        el.style.display = 'block';
        el.innerHTML = `🎟️ <b>${v.nama}</b> dipakai (sisa ${v.stok}) <button type="button" class="btn-red" style="width:auto; padding:2px 8px; font-size:11px; margin:0 0 0 6px;" onclick="lepasVoucherKasir()">Lepas</button>${info}`;
    }
    document.addEventListener('input', function(e) { if(e.target && (e.target.id === 'kasirHargaModal' || e.target.id === 'kasirHargaJual')) tampilVoucherKasir(); });

    function eksekusiKasir(e) {
        e.preventDefault();
        try {
            let tgl = document.getElementById('kasirTanggal').value;
            let nmProd = document.getElementById('kasirNamaProduk').value.trim();
            let m = getAngkaMurni(document.getElementById('kasirHargaModal').value);
            let j = getAngkaMurni(document.getElementById('kasirHargaJual').value);
            let qty = parseInt(document.getElementById('kasirJumlah').value) || 0;
            let diskon = document.getElementById('kasirDiskon') ? getAngkaMurni(document.getElementById('kasirDiskon').value) : 0;
            let titipKembalian = document.getElementById('kasirTambahDeposit') ? getAngkaMurni(document.getElementById('kasirTambahDeposit').value) : 0;
            
            let siklusHari = document.getElementById('kasirSiklus') ? parseInt(document.getElementById('kasirSiklus').value) : 0;
            let targetIdVal = document.getElementById('kasirTargetId') ? document.getElementById('kasirTargetId').value.trim() : "";
            
            let adminVal = document.getElementById('kasirBiayaAdmin') ? getAngkaMurni(document.getElementById('kasirBiayaAdmin').value) : 0;
            let dAdminId = document.getElementById('kasirDompetAdmin') ? document.getElementById('kasirDompetAdmin').value : 'none';

            let elDompetModal = document.getElementById('kasirDompetModal');
            let elDompetMasuk = document.getElementById('kasirDompetMasuk');
            let dModalId = elDompetModal ? elDompetModal.value : 'none';
            let dMasukId = elDompetMasuk ? elDompetMasuk.value : 'none';
            let pilihSumber = document.getElementById('kasirSumber') ? document.getElementById('kasirSumber').value : 'auto';
            let sumberFinal = (pilihSumber === 'PPOB' || pilihSumber === 'Pribadi') ? pilihSumber : sumberOtomatis(dMasukId, dModalId);

            if(!tgl) return alert("Pilih tanggal transaksi!");
            if(!nmProd) return alert("Nama produk tidak boleh kosong!");
            if(qty < 1) return alert("Jumlah barang minimal 1!");
            let vKasir = null, potPerItem = 0, beliPerItem = 0;
            let idVch = document.getElementById('kasirVoucherId') ? document.getElementById('kasirVoucherId').value : '';
            if(idVch) {
                vKasir = (db.voucher || []).find(x => String(x.id) === String(idVch));
                if(!vKasir) return alert("Voucher tidak ditemukan. Pilih ulang voucher.");
                if(Number(vKasir.stok) < qty) return alert(`⛔ Stok voucher "${vKasir.nama}" tidak cukup.\n\nSisa: ${vKasir.stok} lembar\nDibutuhkan: ${qty} lembar (1 lembar per barang)`);
                potPerItem = Math.min(Number(vKasir.potongan), m); beliPerItem = Number(vKasir.beli) || 0;
            }
            if(diskon > (j * qty)) return alert("Waduh, Diskon tidak boleh lebih besar dari harga jual total!");

            let isBaru = false, isUpdate = false;
            let existing = db.produk.find(p => p.nama.toLowerCase() === nmProd.toLowerCase());
            let pesanStokMenipis = '';
            // Barang titipan: modal = setoran ke pemilik, TIDAK memotong dompet. Jalur ikut pengaturan produk.
            if(existing && existing.titipanPemilik) {
                dModalId = 'none';
                if((existing.sumber === 'PPOB' || existing.sumber === 'Pribadi') && !(pilihSumber === 'PPOB' || pilihSumber === 'Pribadi')) sumberFinal = existing.sumber;
            }
            if(existing && produkPakaiStok(existing) && Number(existing.stok) < qty) {
                return alert(`⛔ Stok "${existing.nama}" tidak cukup.\n\nStok di aplikasi: ${Math.max(0, Number(existing.stok))}\nYang mau dijual: ${qty}\n\nTambah stok dulu lewat menu Produk (tombol ➕ Stok) kalau kamu baru kulakan.`);
            }

            if(document.getElementById('kasirSimpanProduk').checked) {
                if(!existing) {
                    db.produk.push({ id: Date.now(), nama: nmProd, kategoriId: 'umum', modal: m, harga: j, dompetModal: dModalId, dompetMasuk: dMasukId, jenis: 'Digital' });
                } else {
                    existing.modal = m; existing.harga = j; existing.dompetModal = dModalId; existing.dompetMasuk = dMasukId;
                }
            }

            let pelIdx = document.getElementById('kasirPelangganId').value;
            let nmPel = document.getElementById('labelKasirPelanggan').innerText.trim();
            if(nmPel === "" || nmPel === "Umum / Pelanggan Baru") nmPel = "Umum";

            let elStatus = document.getElementById('kasirStatusVal') || document.getElementById('kasirStatus');
            let stat = elStatus ? elStatus.value : 'Lunas';

            let gabung = document.getElementById('kasirGabungQty') ? document.getElementById('kasirGabungQty').checked : true;
            let loopCount = gabung ? 1 : qty;
            let qPerItem = gabung ? qty : 1;
            
            // Logika Pembagian Diskon Cerdas
            let diskonPerItem = gabung ? diskon : Math.floor(diskon / qty);
            let sisaDiskonMurni = gabung ? 0 : diskon % qty; // Untuk menangani pembagian angka ganjil agar tidak selisih 1 perak
            let adminPerItem = gabung ? adminVal : Math.floor(adminVal / qty);

            for(let i=0; i<loopCount; i++) {
                // Baris pertama saat dipecah akan mendapatkan sisa pembagian agar totalnya pas murni
                let diskonBarisIni = gabung ? diskon : (diskonPerItem + (i === 0 ? sisaDiskonMurni : 0));
                let adminBarisIni = gabung ? adminVal : adminPerItem;
                
                let nmProdFinal = nmProd; // Nama produk tetap bersih, detail diskon akan disimpan di database variabel mandiri
                let modalFinal = (m - potPerItem) * qPerItem;
                let jualFinal = (j * qPerItem) + adminBarisIni - diskonBarisIni;
                let untungFinal = jualFinal - modalFinal - (beliPerItem * qPerItem);

                let tr = { 
                    id: Date.now() + i + Math.random(), 
                    tanggal: tgl, 
                    namaProduk: nmProdFinal, 
                    jumlah: qPerItem, 
                    modal: modalFinal, 
                    total: jualFinal, 
                    untung: untungFinal, 
                    status: stat, 
                    pembeli: nmPel, 
                    dompetModal: dModalId, 
                    dompetMasuk: dMasukId, 
                    dompetAdmin: dAdminId, 
                    admin: adminBarisIni,
                    sumber: sumberFinal,
                    diskon: diskonBarisIni 
                };
                if(existing && produkPakaiStok(existing)) { existing.stok = Number(existing.stok) - qPerItem; tr.stokProdukId = existing.id; tr.stokQty = qPerItem; catatStok(existing, 'jual', -qPerItem, 'Penjualan' + (nmPel && nmPel !== 'Umum' ? ' ke ' + nmPel : '')); }
                if(vKasir) { tr.voucherId = vKasir.id; tr.voucherNama = vKasir.nama; tr.voucherQty = qPerItem; tr.voucherPotong = potPerItem * qPerItem; tr.voucherBeli = beliPerItem * qPerItem; tr.modalAwal = m * qPerItem; vKasir.stok = Number(vKasir.stok) - qPerItem; }
                if(existing && existing.titipanPemilik) { tr.titipanPemilik = existing.titipanPemilik; }
                db.transaksi.push(tr);
                if(stat !== 'Lunas') tambahUtangOtomatis(tr);

                if(siklusHari > 0 && nmPel !== "Umum") {
                    let tglSkrg = new Date(tgl);
                    tglSkrg.setDate(tglSkrg.getDate() + siklusHari);
                    let tglJatuhTempo = `${tglSkrg.getFullYear()}-${String(tglSkrg.getMonth()+1).padStart(2,'0')}-${String(tglSkrg.getDate()).padStart(2,'0')}`;
                    
                    let existJadwal = db.jadwal.find(j => j.pembeli === nmPel && j.produk === nmProdFinal);
                    if(existJadwal) {
                        existJadwal.tglBeli = tgl; existJadwal.tglJatuhTempo = tglJatuhTempo; existJadwal.siklus = siklusHari;
                        if(targetIdVal) existJadwal.targetId = targetIdVal;
                    } else {
                        db.jadwal.push({ id: 'jdwl_' + Date.now() + i, pembeli: nmPel, produk: nmProdFinal, tglBeli: tgl, siklus: siklusHari, tglJatuhTempo: tglJatuhTempo, targetId: targetIdVal });
                    }
                }

                if(dModalId !== 'none') { let dm = db.dompet.find(x => String(x.id) === String(dModalId)); if(dm) dm.saldo -= modalFinal; }
                if(stat === 'Lunas') { 
                    if(dMasukId !== 'none') { let dk = db.dompet.find(x => String(x.id) === String(dMasukId)); if(dk) dk.saldo += ((j * qPerItem) - diskonBarisIni); }
                    if(adminBarisIni > 0 && dAdminId !== 'none') { let da = db.dompet.find(x => String(x.id) === String(dAdminId)); if(da) da.saldo += adminBarisIni; }
                }
            }

            // MESIN POTONG TABUNGAN (SPLIT PAYMENT DENGAN INPUT)
            let inputDepositVal = document.getElementById('kasirInputDeposit') ? getAngkaMurni(document.getElementById('kasirInputDeposit').value) : 0;
            let totalJualSemua = (j * qty) + adminVal - diskon;
            let depositDipakai = 0;

            if(inputDepositVal > 0) {
                let depTersedia = Number(document.getElementById('kasirNominalDeposit').value) || 0;
                // Pastikan gak motong tabungan lebih banyak dari total belanjaan atau sisa tabungan
                depositDipakai = Math.min(inputDepositVal, depTersedia, totalJualSemua);

                if(depositDipakai > 0) {
                    if(stat === 'Lunas' && dMasukId !== 'none') { let dk = db.dompet.find(x => String(x.id) === String(dMasukId)); if(dk) dk.saldo -= depositDipakai; }

                    let sisaPotong = depositDipakai;
                    let utangTeman = db.utang.filter(u => u.nama === nmPel && u.jenis === 'Utang' && u.status !== 'Lunas');
                    for(let u of utangTeman) {
                        if(sisaPotong <= 0) break;
                        let sisaUtangIni = (Number(u.nominal) || 0) - (u.cicilan ? u.cicilan.reduce((a,c)=>a+Number(c.nominal),0) : 0);
                        let potongIni = Math.min(sisaPotong, sisaUtangIni);
                        if(potongIni > 0) {
                            if(!u.cicilan) u.cicilan = [];
                            u.cicilan.push({ id: Date.now()+Math.random(), tanggal: tgl, hari: getNamaHari(tgl), nominal: potongIni });
                            sisaPotong -= potongIni;
                            let tD = u.cicilan.reduce((a,c)=>a+Number(c.nominal),0);
                            if(tD >= u.nominal) { u.status = 'Lunas'; }
                        }
                    }
                    
                    // JIKA NGASBON: Langsung catat pembayaran cicilan ke Kasbon yang baru terbuat!
                    if(stat === 'Piutang') {
                        let utangBaru = db.utang.find(u => u.nama === nmPel && u.jenis === 'Piutang' && u.status !== 'Lunas' && sumberUtang(u) === sumberFinal);
                        if(utangBaru) {
                            if(!utangBaru.cicilan) utangBaru.cicilan = [];
                            utangBaru.cicilan.push({ id: Date.now()+Math.random(), tanggal: tgl, hari: getNamaHari(tgl), nominal: depositDipakai, keterangan: "Potong Otomatis dr Tabungan" });
                            let tD = utangBaru.cicilan.reduce((a,c)=>a+Number(c.nominal),0);
                            if(tD >= utangBaru.nominal) { utangBaru.status = 'Lunas'; }
                        }
                    }
                }
            }

            // MESIN SIMPAN DEPOSIT BARU
            if(titipKembalian > 0 && stat === 'Lunas') {
                let ex = db.utang.find(u => u.nama === nmPel && u.jenis === 'Utang' && u.status !== 'Lunas');
                let r = { transId: null, tanggal: tgl, hari: getNamaHari(tgl), produk: "Titipan / Deposit Kasir", nominal: titipKembalian };
                if(ex) {
                    ex.nominal = (Number(ex.nominal) || 0) + titipKembalian;
                    if(!ex.rincianBarang) ex.rincianBarang=[];
                    ex.rincianBarang.push(r);
                } else {
                    db.utang.push({ id: Date.now()+Math.random(), transId: null, jenis: 'Utang', nama: nmPel, namaProduk: "Deposit", nominal: titipKembalian, status: 'Belum Lunas', cicilan: [], rincianBarang: [r], dompetId: dMasukId });
                }
                if(dMasukId !== 'none') { let dk = db.dompet.find(x => String(x.id) === String(dMasukId)); if(dk) dk.saldo += titipKembalian; }
            }

            if(existing && produkPakaiStok(existing)) {
                let sisaStok = Number(existing.stok), batas = Number(existing.stokMin) || 0;
                if(sisaStok === 0) pesanStokMenipis = `📦 Stok "${existing.nama}" sekarang HABIS (0).`;
                else if(batas > 0 && sisaStok <= batas) pesanStokMenipis = `📦 Stok "${existing.nama}" menipis: sisa ${sisaStok} (batas peringatan ${batas}).`;
            }
            document.getElementById('kasirNamaProduk').value = ''; document.getElementById('kasirHargaModal').value = ''; document.getElementById('kasirHargaJual').value = ''; document.getElementById('kasirJumlah').value = '1';
            if(document.getElementById('kasirDiskon')) document.getElementById('kasirDiskon').value = '';
            if(document.getElementById('kasirVoucherId')) { document.getElementById('kasirVoucherId').value = ''; tampilVoucherKasir(); }
            if(document.getElementById('kasirBiayaAdmin')) document.getElementById('kasirBiayaAdmin').value = '';
            if(document.getElementById('wadahDepositKasir')) { document.getElementById('wadahDepositKasir').style.display = 'none'; document.getElementById('wadahDepositKasir').innerHTML = ''; }

            updateCatatanOtomatis(tgl);
            simpanData();

            let pesanAkhir = stat === 'Lunas' ? '✅ Lunas! Saldo masuk & modal terpotong.' : '📝 Masuk Kasbon! Modal terpotong.';
            if(pesanStokMenipis) pesanAkhir += '\n\n' + pesanStokMenipis;
            if(vKasir) pesanAkhir += `\n(🎟️ Voucher ${vKasir.nama}: modal -Rp ${formatRupiah(potPerItem * qty)}, sisa ${vKasir.stok} lembar)`;
            if(diskon > 0) pesanAkhir += `\n(Diskon Rp ${formatRupiah(diskon)} berhasil diterapkan)`;
            if(adminVal > 0) pesanAkhir += `\n(Jasa Admin Rp ${formatRupiah(adminVal)} dipisah ke Jalur Dompet Admin)`;
            if(depositDipakai > 0) pesanAkhir += `\n(Potong Saldo Tabungan: -Rp ${formatRupiah(depositDipakai)})`;
            if(titipKembalian > 0) pesanAkhir += `\n(Titipan Tabungan Rp ${formatRupiah(titipKembalian)} disimpan)`;

            if(stat === 'Lunas') { mainkanSuara('kaching'); } else { mainkanSuara('ting'); }
            setTimeout(() => { alert(pesanAkhir); }, 300);
            
        } catch(err) { alert("Error Kasir: " + err.message); }
    }

    function renderRiwayatFull() {
        let el = document.getElementById('cariRiwayatFullInput');
        let kw = el ? el.value.toLowerCase().trim() : "";

        let dataFilter = db.transaksi.filter(t => {
            if (!lolosSumber(t)) return false;
            if (!kw) return true;
            let pembeli = (t.pembeli || "").toLowerCase();
            let produk = (t.namaProduk || "").toLowerCase();
            let status = (t.status || "").toLowerCase();
            return pembeli.includes(kw) || produk.includes(kw) || status.includes(kw);
        });

        let htmlRiwayatFull = ""; let lastDateFull = "";
        dataFilter.slice().reverse().forEach(t => {
            if (t.tanggal !== lastDateFull) { htmlRiwayatFull += `<tr><td colspan="7" style="background:#eef2f5; font-weight:bold; text-align:center; padding:10px 5px; color:#555; border-top: 2px solid #ccc;">📅 ${formatTanggalIndo(t.tanggal)}</td></tr>`; lastDateFull = t.tanggal; }
            htmlRiwayatFull += renderItemTransaksi(t, 'riwayat');
        });
        document.getElementById('listRiwayatFullTabel').innerHTML = htmlRiwayatFull || '<tr><td colspan="7" class="text-center">Tidak ditemukan</td></tr>';
    }
    function eksekusiSimpanEditTransaksi() { 
        let id = document.getElementById('editTransId').value; 
        let t = db.transaksi.find(x => String(x.id) === String(id)); 
        if(t) { 
            if(t.dompetModal && t.dompetModal !== 'none') { let dm = db.dompet.find(x => String(x.id) === String(t.dompetModal)); if(dm) dm.saldo += t.modal; }
            if(tempStatusLama === 'Lunas' && t.dompetMasuk && t.dompetMasuk !== 'none') { let dk = db.dompet.find(x => String(x.id) === String(t.dompetMasuk)); if(dk) dk.saldo -= t.total; }
            
            t.tanggal = document.getElementById('editTransTgl').value; 
            t.pembeli = document.getElementById('editTransPelangganNama').value || 'Umum'; 
            t.namaProduk = document.getElementById('editTransProduk').value; 
            t.modal = getAngkaMurni(document.getElementById('editTransModal').value); 
            t.total = getAngkaMurni(document.getElementById('editTransTotal').value); 
            t.untung = t.total - t.modal - (Number(t.voucherBeli) || 0); 
            t.status = document.getElementById('editTransStatus').value; 
            t.dompetModal = document.getElementById('editTransDompetModal').value;
            t.dompetMasuk = document.getElementById('editTransDompetMasuk').value;
            if(document.getElementById('editTransSumber')) t.sumber = document.getElementById('editTransSumber').value;

            if(t.dompetModal !== 'none') { let dm = db.dompet.find(x => String(x.id) === String(t.dompetModal)); if(dm) dm.saldo -= t.modal; }
            if(t.status === 'Lunas' && t.dompetMasuk !== 'none') { let dk = db.dompet.find(x => String(x.id) === String(t.dompetMasuk)); if(dk) dk.saldo += t.total; }

            if(tempStatusLama==='Lunas'&&t.status==='Piutang') tambahUtangOtomatis(t); 
            else if(tempStatusLama==='Piutang'&&t.status==='Lunas') hapusDariUtangOtomatis(t.id); 
            else if(t.status==='Piutang') { hapusDariUtangOtomatis(t.id); tambahUtangOtomatis(t); }
            
            simpanData(); 
            tutupEditTransaksi(); 
            alert("Perubahan disimpan & dompet disesuaikan!");
        } 
    }

    function ubahFilterBeranda() { filterSaatIni = document.getElementById('filterWaktuBeranda').value; db.filterRiwayat = filterSaatIni; simpanData(); document.getElementById('wadahFilterCustom').style.display = filterSaatIni === 'custom' ? 'block' : 'none'; document.getElementById('checkSemuaTransaksi').checked = false; renderDaftarTransaksiBeranda(); }
    function terapkanFilterCustom() { 
    db.filterRiwayatCustom = { mulai: document.getElementById('tglMulaiCustom').value, akhir: document.getElementById('tglAkhirCustom').value };
    simpanData();
    document.getElementById('checkSemuaTransaksi').checked = false; 
    renderDaftarTransaksiBeranda(); 
}
    function togglePilihSemuaTransaksi() { let chk = document.getElementById('checkSemuaTransaksi').checked; document.querySelectorAll('.check-transaksi-beranda').forEach(cb => cb.checked = chk); }
    function togglePilihSemuaTransaksiRiwayat() { let chk = document.getElementById('checkSemuaTransaksiRiwayat').checked; document.querySelectorAll('.check-transaksi-riwayat').forEach(cb => cb.checked = chk); }
    function hapusTransaksiTerpilih() { let arr = Array.from(document.querySelectorAll('.check-transaksi-beranda:checked')).map(cb => String(cb.value)); if(arr.length===0) return alert("Centang barisnya!"); if(confirm(`Hapus ${arr.length} baris?`)) { arr.forEach(id => { kembalikanStokByTransId(id); hapusDariUtangOtomatis(id); }); db.transaksi = db.transaksi.filter(t => !arr.includes(String(t.id))); document.getElementById('checkSemuaTransaksi').checked=false; simpanData(); } }
    function hapusTransaksiTerpilihRiwayat() { let arr = Array.from(document.querySelectorAll('.check-transaksi-riwayat:checked')).map(cb => String(cb.value)); if(arr.length===0) return alert("Centang barisnya!"); if(confirm(`Hapus ${arr.length} baris?`)) { arr.forEach(id => { kembalikanStokByTransId(id); hapusDariUtangOtomatis(id); }); db.transaksi = db.transaksi.filter(t => !arr.includes(String(t.id))); document.getElementById('checkSemuaTransaksiRiwayat').checked=false; simpanData(); } }
    function hapusTransaksi(id) { if(confirm("Yakin menghapus?")) { kembalikanStokByTransId(id); hapusDariUtangOtomatis(id); db.transaksi = db.transaksi.filter(t => String(t.id) !== String(id)); simpanData(); } }

    // (Fungsi cetakStrukDariRiwayat dipindah ke struk.js)


    let tempStatusLama = "";
    
    function bukaEditTransaksi(id) { 
        let t = db.transaksi.find(x => String(x.id) === String(id)); 
        if(!t) return; 
        tempStatusLama = t.status; 
        document.getElementById('editTransId').value = t.id; 
        document.getElementById('editTransTgl').value = t.tanggal; 
        
        let namaAman = t.pembeli || 'Umum';
        document.getElementById('editTransPelangganNama').value = namaAman; 
        document.getElementById('labelEditTransPelanggan').innerHTML = `<b>${namaAman}</b>`; 
        
        document.getElementById('editTransProduk').value = t.namaProduk; 
        document.getElementById('editTransModal').value = formatRupiah(t.modal); 
        document.getElementById('editTransTotal').value = formatRupiah(t.total); 
        document.getElementById('editTransStatus').value = t.status; 
        if(t.dompetModal) document.getElementById('editTransDompetModal').value = t.dompetModal; 
        if(t.dompetMasuk) document.getElementById('editTransDompetMasuk').value = t.dompetMasuk; 
        if(document.getElementById('editTransSumber')) document.getElementById('editTransSumber').value = sumberTrans(t);
        document.getElementById('modal-edit-transaksi').classList.add('active'); 
    }

    function tutupEditTransaksi() { 
        document.getElementById('modal-edit-transaksi').classList.remove('active'); 
    }
function renderDaftarTransaksiBeranda() {
    let tglH = ambilTanggal(), blnI = tglH.substring(0, 7), thnI = tglH.substring(0, 4);
    let dt = new Date(); dt.setDate(dt.getDate()-7); let tglM = `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`;
    
    let data = db.transaksi.filter(t => {
        if(t.status !== 'Lunas') return false; 
        if(!lolosSumber(t)) return false;

        if(filterSaatIni==='harian') return t.tanggal===tglH; 
        if(filterSaatIni==='mingguan') return t.tanggal>=tglM&&t.tanggal<=tglH; 
        if(filterSaatIni==='bulanan') return t.tanggal.startsWith(blnI); 
        if(filterSaatIni==='tahunan') return t.tanggal.startsWith(thnI);
        if(filterSaatIni==='custom') { let m=document.getElementById('tglMulaiCustom').value, a=document.getElementById('tglAkhirCustom').value; return (m&&a)?(t.tanggal>=m&&t.tanggal<=a):true; }
        return true;
    }).slice().reverse();
    
    // --- MESIN KALKULATOR DINAMIS ---
    let oh = 0, lh = 0;
    db.transaksi.forEach(t => { if(t.status === 'Lunas' && lolosSumber(t) && t.tanggal === tglH) { oh += t.total; lh += t.untung; } });
    
    let od = 0, ld = 0;
    data.forEach(t => { od += t.total; ld += t.untung; });
    
    document.getElementById('rekapHarian').innerText = formatRupiah(oh); 
    document.getElementById('labaHarian').innerText = formatRupiah(lh); 
    document.getElementById('rekapBulanan').innerText = formatRupiah(od); 
    document.getElementById('labaBulanan').innerText = formatRupiah(ld);
    
    if(document.getElementById('judulOmset2')) {
        document.getElementById('judulOmset2').innerText = (filterSaatIni === 'semua') ? "Total Semua Omset" : "Omset Bulan Ini";
        document.getElementById('judulUntung2').innerText = (filterSaatIni === 'semua') ? "Total Semua Untung" : "Untung Bulan Ini";
    }

    document.getElementById('jumlahTransaksiBeranda').innerText = data.length;
    
    // --- MESIN REKAP HARIAN PINTAR ---
    let htmlTabel = ""; 
    let groupedByDate = {};
    data.forEach(t => {
        if(!groupedByDate[t.tanggal]) groupedByDate[t.tanggal] = [];
        groupedByDate[t.tanggal].push(t);
    });

    let uniqueDates = [...new Set(data.map(t => t.tanggal))];
    uniqueDates.forEach(tgl => {
        let items = groupedByDate[tgl];
        let totalQty = items.reduce((s, x) => s + (x.jumlah || 1), 0);
        let totalModal = items.reduce((s, x) => s + (x.modal || 0), 0);
        let totalJual = items.reduce((s, x) => s + (x.total || 0), 0);
        let totalDiskon = items.reduce((s, x) => s + (x.diskon || 0), 0);
        let totalUntung = items.reduce((s, x) => s + (x.untung || 0), 0);
        let totalStruk = items.length;

        htmlTabel += `<tr style="background:#e8f4fd; font-size:11px; font-weight:bold; border-top:3px solid var(--primary);">
            <td colspan="2" class="text-blue" style="padding:8px 10px;">📊 📅 ${formatTanggalIndo(tgl)}</td>
            <td style="color:#555;">Qty: ${totalQty} (${totalStruk} Struk)</td>
            <td class="text-right text-red">M: Rp ${formatRupiah(totalModal)}</td>
            <td class="text-right text-blue">O: Rp ${formatRupiah(totalJual)}</td>
            <td class="text-right text-orange">D: Rp ${formatRupiah(totalDiskon)}</td>
            <td class="text-right text-green">U: Rp ${formatRupiah(totalUntung)}</td>
            <td></td>
        </tr>`;
        
        items.forEach(t => {
            htmlTabel += renderItemTransaksi(t, 'beranda');
        });
    });

    document.getElementById('listTransaksiBerandaTabel').innerHTML = htmlTabel || '<tr><td colspan="7" class="text-center">Kosong</td></tr>';
}
    function renderItemTransaksi(t, st) {
        let sc = st==='beranda'?'check-transaksi-beranda':'check-transaksi-riwayat';
        
        let nmDompetModal = 'Tanpa Dompet';
        if(t.dompetModal && t.dompetModal !== 'none') { let d = db.dompet.find(x => String(x.id) === String(t.dompetModal)); if(d) nmDompetModal = d.nama; }
        
        let nmDompetMasuk = 'Tanpa Dompet';
        if(t.dompetMasuk && t.dompetMasuk !== 'none') { let d = db.dompet.find(x => String(x.id) === String(t.dompetMasuk)); if(d) nmDompetMasuk = d.nama; }

        return `<tr><td class="text-center"><input type="checkbox" class="${sc}" value="${t.id}" style="margin:0;"></td>
        <td><b>${t.pembeli}</b><br><span style="font-size:10px;">${t.status==='Lunas'?'<span class="text-green">Lunas</span>':'<span class="text-red">Ngasbon</span>'}${sumberTrans(t)==='Pribadi' ? ' <span style="font-size:9px; background:#fff3cd; padding:1px 6px; border-radius:8px; color:#856404;">💼 Pribadi</span>' : ''}</span></td>
        <td>${t.namaProduk} (x${t.jumlah})${t.voucherNama ? `<br><span style="font-size:10px; color:#28a745;">🎟️ ${t.voucherNama}: modal awal Rp ${formatRupiah(t.modalAwal || (t.modal + (t.voucherPotong||0)))} − Rp ${formatRupiah(t.voucherPotong || 0)}, beli voucher Rp ${formatRupiah(t.voucherBeli || 0)}</span>` : ''}</td>
        <td class="text-right">Rp ${formatRupiah(t.modal)}<br><span style="font-size:9px; color:#dc3545; display:block;">Keluar: ${nmDompetModal}</span></td>
        <td class="text-right text-blue" style="font-weight:bold;">Rp ${formatRupiah(t.total)}<br><span style="font-size:9px; color:#28a745; display:block; font-weight:normal;">Masuk: ${nmDompetMasuk}</span></td>
        <td class="text-right text-orange" style="font-weight:bold;">Rp ${formatRupiah(t.diskon || 0)}</td>
        <td class="text-right text-green" style="font-weight:bold;">Rp ${formatRupiah(t.untung)}</td>
        <td class="text-center">
            <button type="button" class="btn-outline" style="padding:4px 8px; font-size:11px; width:auto; margin:0 2px;" onclick="bukaEditTransaksi('${t.id}')">E</button>
            <button type="button" class="btn-outline" style="padding:4px 8px; font-size:11px; width:auto; margin:0 2px; border-color:#28a745; color:#28a745;" onclick="cetakStrukDariRiwayat('${t.id}')">🖨️</button>
            <button type="button" class="btn-red" style="padding:4px 8px; font-size:11px; width:auto; margin:0 2px;" onclick="hapusTransaksi('${t.id}')">X</button>
        </td></tr>`;
    }
