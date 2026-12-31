// ===== dompet.js : Dompet, pecahan, mutasi, pemasukan, pengeluaran =====

    

    function eksekusiPengeluaran(e) {
        e.preventDefault();
        try {
            let tgl = document.getElementById('pengeluaranTgl').value;
            let ket = document.getElementById('pengeluaranKet').value.trim();
            let nom = getAngkaMurni(document.getElementById('pengeluaranNominal').value);
            let dId = document.getElementById('pengeluaranDompetId').value;

            if(!tgl || !ket || nom <= 0) return alert("Isi data dengan benar!");
            
            db.pengeluaran.push({ id: Date.now(), tanggal: tgl, keterangan: ket, nominal: nom, dompetId: dId });
            
            if(dId !== 'none') {
                let d = db.dompet.find(x => String(x.id) === String(dId));
                if(d) d.saldo -= nom;
            }
            
            updateCatatanOtomatis(tgl);

            document.getElementById('pengeluaranTgl').value = ambilTanggal();
            document.getElementById('pengeluaranKet').value = '';
            document.getElementById('pengeluaranNominal').value = '';
            
            simpanData(); alert("Pengeluaran berhasil dicatat dan saldo dompet telah dipotong!");
        } catch(err) { alert("Error: " + err.message); }
    }

    function hapusPengeluaran(id) {
        if(confirm("Hapus catatan pengeluaran ini?\n(Catatan: Saldo dompet TIDAK otomatis kembali, silakan edit manual jika perlu)")) {
            let pHapus = db.pengeluaran.find(p => String(p.id) === String(id));
            let tglHapus = pHapus ? pHapus.tanggal : null;
            db.pengeluaran = db.pengeluaran.filter(p => String(p.id) !== String(id));
            if(tglHapus) updateCatatanOtomatis(tglHapus);
            simpanData();
        }
    }

    function eksekusiPemasukan(e) {
        e.preventDefault();
        try {
            let tgl = document.getElementById('pemasukanTgl').value;
            let ket = document.getElementById('pemasukanKet').value.trim();
            let nom = getAngkaMurni(document.getElementById('pemasukanNominal').value);
            let dId = document.getElementById('pemasukanDompetId').value;

            if(!tgl || !ket || nom <= 0) return alert("Isi data dengan benar!");

            if(!db.pemasukan) db.pemasukan = [];
            db.pemasukan.push({ id: Date.now(), tanggal: tgl, keterangan: ket, nominal: nom, dompetId: dId });

            if(dId !== 'none') {
                let d = db.dompet.find(x => String(x.id) === String(dId));
                if(d) d.saldo += nom;
            }

            updateCatatanOtomatis(tgl);

            document.getElementById('pemasukanTgl').value = ambilTanggal();
            document.getElementById('pemasukanKet').value = '';
            document.getElementById('pemasukanNominal').value = '';

            simpanData(); alert("Pemasukan berhasil dicatat dan saldo dompet telah ditambah!");
        } catch(err) { alert("Error: " + err.message); }
    }

    function renderPemasukanList() {
        let container = document.getElementById('listPemasukan');
        if(!container) return;
        if(!db.pemasukan) db.pemasukan = [];

        let data = db.pemasukan.slice().reverse();
        container.innerHTML = data.map(p => {
            let namaDompet = "Tanpa Dompet";
            if(p.dompetId !== 'none') {
                let d = db.dompet.find(x => String(x.id) === String(p.dompetId));
                if(d) namaDompet = d.nama;
            }
            return `<div class="list-item flex-between" style="background:#fff; border:1px solid #ddd; border-radius:8px; padding:10px; margin-bottom:8px; align-items:center;">
                <div style="display:flex; align-items:center; gap:10px;">
                    <input type="checkbox" class="check-pemasukan" value="${p.id}" style="width:auto; margin:0;">
                    <div>
                        <span class="text-small">📅 ${formatTanggalIndo(p.tanggal)}</span><br>
                        <b>${p.keterangan}</b><br>
                        <span class="text-small" style="color:#666;">Ke: <b class="text-green">${namaDompet}</b></span>
                    </div>
                </div>
                <div style="text-align:right;">
                    <b class="text-green" style="font-size:16px;">+ Rp ${formatRupiah(p.nominal)}</b><br>
                    <button type="button" class="btn-outline" style="padding:4px 10px; font-size:10px; margin-top:5px; width:auto; border-color:#dc3545; color:#dc3545;" onclick="hapusPemasukan('${p.id}')">Hapus</button>
                </div>
            </div>`;
        }).join('') || '<div class="text-center text-small" style="padding:20px;">Belum ada pemasukan.</div>';
    }

    function togglePilihSemuaPemasukan() {
        let chk = document.getElementById('checkSemuaPemasukan').checked;
        document.querySelectorAll('.check-pemasukan').forEach(cb => cb.checked = chk);
    }

    function hapusPemasukan(id) {
        if(confirm("Hapus catatan pemasukan ini?\n(Catatan: Saldo dompet TIDAK otomatis kembali, silakan edit manual jika perlu)")) {
            let pHapus = db.pemasukan.find(x => String(x.id) === String(id));
            let tglHapus = pHapus ? pHapus.tanggal : null;
            db.pemasukan = db.pemasukan.filter(x => String(x.id) !== String(id));
            if(tglHapus) updateCatatanOtomatis(tglHapus);
            simpanData();
        }
    }

    function hapusPemasukanTerpilih() {
        let arr = Array.from(document.querySelectorAll('.check-pemasukan:checked')).map(cb => String(cb.value));
        if(arr.length === 0) return alert("Pilih minimal 1 pemasukan!");
        if(confirm(`Hapus ${arr.length} pemasukan terpilih?`)) {
            let tglTerdampak = [...new Set(db.pemasukan.filter(p => arr.includes(String(p.id))).map(p => p.tanggal))];
            db.pemasukan = db.pemasukan.filter(p => !arr.includes(String(p.id)));
            tglTerdampak.forEach(t => updateCatatanOtomatis(t));
            if(document.getElementById('checkSemuaPemasukan')) document.getElementById('checkSemuaPemasukan').checked = false;
            simpanData();
        }
    }

    let tabPengeluaranAktif = 'kas';
    function switchPengeluaranTab(tab) {
        tabPengeluaranAktif = tab;
        document.getElementById('tab-peng-kas').classList.remove('active');
        document.getElementById('tab-peng-pribadi').classList.remove('active');
        document.getElementById('tab-peng-kebaikan').classList.remove('active');
        document.getElementById('tab-peng-' + tab).classList.add('active');
        renderPengeluaranList();
    }
    
    function togglePilihSemuaPengeluaran() {
        let chk = document.getElementById('checkSemuaPengeluaran').checked;
        document.querySelectorAll('.check-pengeluaran').forEach(cb => cb.checked = chk);
    }
    
    function hapusPengeluaranTerpilih() {
        let arr = Array.from(document.querySelectorAll('.check-pengeluaran:checked')).map(cb => String(cb.value));
        if(arr.length === 0) return alert("Pilih minimal 1 pengeluaran!");
        if(confirm(`Hapus ${arr.length} pengeluaran terpilih?`)) {
            let tglTerdampak = [...new Set(db.pengeluaran.filter(p => arr.includes(String(p.id))).map(p => p.tanggal))];
            db.pengeluaran = db.pengeluaran.filter(p => !arr.includes(String(p.id)));
            tglTerdampak.forEach(t => updateCatatanOtomatis(t));
            if(document.getElementById('checkSemuaPengeluaran')) document.getElementById('checkSemuaPengeluaran').checked = false;
            simpanData();
        }
    }

    function renderPengeluaranList() {
        let container = document.getElementById('listPengeluaran');
        if(!container) return;
        
        let data = db.pengeluaran.slice().reverse().filter(p => {
            let kat = 'kas';
            if(p.dompetId !== 'none') {
                let d = db.dompet.find(x => String(x.id) === String(p.dompetId));
                if(d && d.kategori === 'Pribadi') kat = 'pribadi';
                else if(d && d.kategori === 'Kebaikan') kat = 'kebaikan';
            }
            return kat === tabPengeluaranAktif;
        });
        
        container.innerHTML = data.map(p => {
            let namaDompet = "Tanpa Dompet";
            if(p.dompetId !== 'none') {
                let d = db.dompet.find(x => String(x.id) === String(p.dompetId));
                if(d) namaDompet = d.nama;
            }
            return `<div class="list-item flex-between" style="background:#fff; border:1px solid #ddd; border-radius:8px; padding:10px; margin-bottom:8px; align-items:center;">
                <div style="display:flex; align-items:center; gap:10px;">
                    <input type="checkbox" class="check-pengeluaran" value="${p.id}" style="width:auto; margin:0;">
                    <div>
                        <span class="text-small">📅 ${formatTanggalIndo(p.tanggal)}</span><br>
                        <b>${p.keterangan}</b><br>
                        <span class="text-small" style="color:#666;">Sumber: <b class="text-red">${namaDompet}</b></span>
                    </div>
                </div>
                <div style="text-align:right;">
                    <b class="text-red" style="font-size:16px;">- Rp ${formatRupiah(p.nominal)}</b><br>
                    <button type="button" class="btn-outline" style="padding:4px 10px; font-size:10px; margin-top:5px; width:auto; border-color:#dc3545; color:#dc3545;" onclick="hapusPengeluaran('${p.id}')">Hapus</button>
                </div>
            </div>`;
        }).join('') || '<div class="text-small text-center" style="padding:15px;">Belum ada pengeluaran di kategori ini</div>';
    }

    function hitungPortalDompet() { 
        db.simulasi.piutang = document.getElementById('cb-portal-piutang').checked; 
        db.simulasi.untungKasbon = document.getElementById('cb-portal-untung') ? document.getElementById('cb-portal-untung').checked : false;
        db.simulasi.utang = document.getElementById('cb-portal-utang').checked; 
        db.simulasi.voucher = document.getElementById('cb-portal-voucher') ? document.getElementById('cb-portal-voucher').checked : false;
        db.simulasi.terapkanKeHeader = document.getElementById('cb-portal-header').checked;
        simpanData(); 
    }

    function eksekusiTambahDompet(e) { 
        e.preventDefault();
        try {
            let nama = document.getElementById('namaDompetBaru').value.trim(); let kat = document.getElementById('kategoriDompetBaru').value; let saldo = getAngkaMurni(document.getElementById('saldoAwalDompet').value);
            if(!nama) return alert("Isi nama dompet!");
            db.dompet.push({ id: Date.now(), nama: nama, kategori: kat, saldo: saldo, pecahan: [] }); document.getElementById('namaDompetBaru').value = ''; document.getElementById('saldoAwalDompet').value = ''; simpanData(); 
        } catch(err) { alert("Error: " + err.message); }
    }
    
    function hapusDompetItem(id) { if(confirm("Hapus dompet ini beserta isinya?")) { db.dompet = db.dompet.filter(d => String(d.id) !== String(id)); simpanData(); } }



    
    function eksekusiEditSaldoPintar(e) {
        e.preventDefault();
        let id = document.getElementById('editSaldoDompetId').value;
        let d = db.dompet.find(x => String(x.id) === String(id)); 
        if(!d) return;
        
        let jenis = document.getElementById('jenisEditSaldo').value;
        let nom = getAngkaMurni(document.getElementById('editSaldoNominal').value);
        if(nom < 0) return alert("Nominal tidak valid!");
        
        if(jenis === 'tambah') d.saldo += nom;
        else if(jenis === 'kurang') d.saldo -= nom;
        else if(jenis === 'ubah') d.saldo = nom;
        
        simpanData();
        document.getElementById('modal-edit-saldo').classList.remove('active');
        alert("Saldo " + d.nama + " berhasil disesuaikan!");
    }

    function bukaModalEditSaldo(id) {
        let d = db.dompet.find(x => String(x.id) === String(id)); 
        if(!d) return;
        document.getElementById('editSaldoDompetId').value = id;
        document.getElementById('labelEditSaldoDompet').innerText = d.nama + " (Saat ini: Rp " + formatRupiah(d.saldo) + ")";
        document.getElementById('jenisEditSaldo').value = 'tambah';
        document.getElementById('editSaldoNominal').value = '';
        document.getElementById('modal-edit-saldo').classList.add('active');
    }


    function bukaModalBungaBank(id) {
        let d = db.dompet.find(x => String(x.id) === String(id)); 
        if(!d) return;
        document.getElementById('bungaDompetId').value = id;
        document.getElementById('labelBungaDompet').innerText = d.nama + " (Saldo: Rp " + formatRupiah(d.saldo) + ")";
        document.getElementById('bungaPersenVal').value = d.bungaPersen || '';
        document.getElementById('modal-bunga-bank').classList.add('active');
    }

    function eksekusiSetBunga(e) {
        e.preventDefault();
        let id = document.getElementById('bungaDompetId').value;
        let d = db.dompet.find(x => String(x.id) === String(id)); 
        if(!d) return;
        
        let persen = parseFloat(document.getElementById('bungaPersenVal').value);
        if(isNaN(persen) || persen < 0) return alert("Persentase tidak valid!");
        
        d.bungaPersen = persen;
        if(!d.bungaLastUpdate) d.bungaLastUpdate = ambilTanggal(); // Trigger tanggal agar tidak error
        
        simpanData();
        document.getElementById('modal-bunga-bank').classList.remove('active');
        alert("Sip! Bunga " + persen + "% per hari aktif untuk " + d.nama);
    }


    function bukaModalMutasi() {
        if(db.dompet.length < 2) return alert("Minimal harus punya 2 dompet untuk mutasi!");
        document.getElementById('mutasiNominal').value = '';
        document.getElementById('modal-mutasi').classList.add('active');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    
    function eksekusiMutasi(e) {
        e.preventDefault();
        let idDari = document.getElementById('mutasiDari').value;
        let idKe = document.getElementById('mutasiKe').value;
        let nominal = getAngkaMurni(document.getElementById('mutasiNominal').value);
        
        if(idDari === idKe) return alert("Dompet asal dan tujuan tidak boleh sama!");
        if(nominal <= 0) return alert("Nominal mutasi tidak valid!");
        
        let dDari = db.dompet.find(x => String(x.id) === String(idDari));
        let dKe = db.dompet.find(x => String(x.id) === String(idKe));
        
        if(!dDari || !dKe) return alert("Dompet tidak ditemukan!");
        if(dDari.saldo < nominal) {
            if(!confirm(`Saldo ${dDari.nama} kurang dari nominal yang dipindah. Lanjutkan jadi minus?`)) return;
        }
        
        dDari.saldo -= nominal;
        dKe.saldo += nominal;

        // Catat jejak pemindahan saldo supaya muncul di laporan Mutasi Saldo
        if(!db.mutasiManual) db.mutasiManual = [];
        db.mutasiManual.push({
            id: Date.now() + Math.random(),
            tanggal: ambilTanggal(),
            dariId: dDari.id,
            dariNama: dDari.nama,
            keId: dKe.id,
            keNama: dKe.nama,
            nominal: nominal
        });
        
        simpanData();
        document.getElementById('modal-mutasi').classList.remove('active');
        alert(`Berhasil pindah saldo Rp ${formatRupiah(nominal)} dari ${dDari.nama} ke ${dKe.nama}!`);
    }


    // ===== Beli Voucher: stok voucher potongan modal, dibayar dari satu dompet =====
    function bukaBeliVoucher() {
        if(db.dompet.length < 1) return alert("Buat dompet dulu!");
        if(!db.voucher) db.voucher = [];
        document.getElementById('bvDari').innerHTML = db.dompet.map(x => `<option value="${x.id}">${x.nama} (Rp ${formatRupiah(x.saldo)})</option>`).join('');
        ['bvNama','bvPotongan','bvJumlah','bvHarga'].forEach(i => document.getElementById(i).value = '');
        document.getElementById('bvDaftarNama').innerHTML = db.voucher.map(v => `<option value="${v.nama}">`).join('');
        document.getElementById('bvStok').innerHTML = db.voucher.length
            ? '<b>Stok voucher sekarang:</b><br>' + db.voucher.map(v => `<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-top:4px;"><span>🎟️ ${v.nama}: sisa <b>${v.stok}</b> (potong Rp ${formatRupiah(v.potongan)}, beli Rp ${formatRupiah(v.beli)})</span><span style="white-space:nowrap;"><button type="button" class="btn-outline" style="width:auto; margin:0 2px; padding:3px 8px; font-size:11px;" onclick="bukaEditVoucher('${v.id}')">✏️</button><button type="button" class="btn-red" style="width:auto; margin:0 2px; padding:3px 8px; font-size:11px;" onclick="hapusVoucher('${v.id}')">🗑️</button></span></div>`).join('')
            : 'Belum ada voucher.';
        ['bvJumlah','bvHarga','bvPotongan'].forEach(i => document.getElementById(i).oninput = function(ev) { formatInputRupiah(ev); infoBeliVoucher(); });
        infoBeliVoucher();
        document.getElementById('modal-beli-voucher').classList.add('active');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    function bukaEditVoucher(id) {
        let v = (db.voucher || []).find(x => String(x.id) === String(id)); if(!v) return;
        document.getElementById('evId').value = v.id;
        document.getElementById('evNama').value = v.nama;
        document.getElementById('evPotongan').value = formatRupiah(v.potongan);
        document.getElementById('evHarga').value = formatRupiah(v.beli);
        document.getElementById('evStok').value = formatRupiah(v.stok);
        document.getElementById('modal-beli-voucher').classList.remove('active');
        document.getElementById('modal-edit-voucher').classList.add('active');
    }
    function simpanEditVoucher() {
        let v = (db.voucher || []).find(x => String(x.id) === String(document.getElementById('evId').value)); if(!v) return;
        let nama = document.getElementById('evNama').value.trim();
        let pot = getAngkaMurni(document.getElementById('evPotongan').value);
        if(!nama || pot <= 0) return alert("Isi nama dan potongan voucher!");
        v.nama = nama; v.potongan = pot;
        v.beli = getAngkaMurni(document.getElementById('evHarga').value);
        v.stok = getAngkaMurni(document.getElementById('evStok').value);
        simpanData();
        document.getElementById('modal-edit-voucher').classList.remove('active');
        bukaBeliVoucher();
    }
    function hapusVoucher(id) {
        let v = (db.voucher || []).find(x => String(x.id) === String(id)); if(!v) return;
        if(!confirm(`Hapus voucher "${v.nama}" dari daftar?\n\nSaldo dompet tidak ikut kembali. Transaksi lama tidak berubah.`)) return;
        db.voucher = db.voucher.filter(x => String(x.id) !== String(id));
        simpanData();
        bukaBeliVoucher();
    }
    function infoBeliVoucher() {
        let n = getAngkaMurni(document.getElementById('bvJumlah').value), h = getAngkaMurni(document.getElementById('bvHarga').value), p = getAngkaMurni(document.getElementById('bvPotongan').value);
        document.getElementById('bvInfo').innerHTML = n > 0 && h >= 0 ? `Total bayar: Rp ${formatRupiah(n * h)}` + (p > 0 ? `<br>Hemat bersih per lembar: Rp ${formatRupiah(p - h)}` : '') : '';
    }
    function eksekusiBeliVoucher(e) {
        e.preventDefault();
        let nama = document.getElementById('bvNama').value.trim();
        let pot = getAngkaMurni(document.getElementById('bvPotongan').value);
        let jml = getAngkaMurni(document.getElementById('bvJumlah').value);
        let harga = getAngkaMurni(document.getElementById('bvHarga').value);
        let dari = db.dompet.find(x => String(x.id) === String(document.getElementById('bvDari').value));
        if(!nama || pot <= 0 || jml <= 0) return alert("Isi nama, potongan, dan jumlah lembar voucher!");
        if(!dari) return alert("Dompet pembayar tidak ditemukan!");
        let total = jml * harga;
        if(dari.saldo < total) { if(!confirm(`Saldo ${dari.nama} kurang dari Rp ${formatRupiah(total)}. Lanjutkan jadi minus?`)) return; }
        if(!db.voucher) db.voucher = [];
        if(!db.beliVoucher) db.beliVoucher = [];
        let v = db.voucher.find(x => x.nama.toLowerCase() === nama.toLowerCase() && Number(x.potongan) === pot && Number(x.beli) === harga);
        if(v) { v.stok = Number(v.stok) + jml; }
        else { v = { id: Date.now() + Math.random(), nama: nama, potongan: pot, beli: harga, stok: jml }; db.voucher.push(v); }
        dari.saldo -= total;
        db.beliVoucher.push({ id: Date.now() + Math.random(), tanggal: ambilTanggal(), voucherId: v.id, nama: nama, jumlah: jml, beli: harga, total: total, dompetId: dari.id, dompetNama: dari.nama });
        simpanData();
        document.getElementById('modal-beli-voucher').classList.remove('active');
        alert(`Berhasil! ${jml} lembar ${nama} masuk stok.\n${dari.nama} berkurang Rp ${formatRupiah(total)}.`);
    }

    function bukaDetailDompet(id) {
        idDompetAktif = String(id); let d = db.dompet.find(x => String(x.id) === String(id)); if(!d) return;
        document.getElementById('sub-dompet').style.display = 'none'; document.getElementById('sub-dompet-detail').style.display = 'block';
        document.getElementById('jd-nama-dompet').innerText = d.nama; document.getElementById('jd-kategori-dompet').innerText = "Kategori: " + (d.kategori || "Kas Fisik"); document.getElementById('jd-saldo-sistem').innerText = formatRupiah(d.saldo);
        // Pecahan dikosongkan agar pengguna menambah manual
        if (!d.pecahan) { d.pecahan = []; }
        renderPecahanDompet();
    }
    function kembaliKeDompetUtama() { document.getElementById('sub-dompet-detail').style.display = 'none'; document.getElementById('sub-dompet').style.display = 'block'; idDompetAktif = null; }

    function geserPosisiDompet(index) {
        let total = db.dompet.length;
        let opsi = prompt(`Pindahkan dompet ini ke urutan nomor berapa?\n\nKetik angka 1 sampai ${total}:`, index + 1);
        if (opsi !== null && opsi.trim() !== "") {
            let target = parseInt(opsi) - 1;
            if (isNaN(target) || target < 0 || target >= total) {
                alert(`Nomor tidak valid! Harap masukkan angka antara 1 sampai ${total}.`);
                return;
            }
            if (target === index) return; // Tidak ada perubahan
            
            // Pindahkan item
            let dipindah = db.dompet.splice(index, 1)[0];
            db.dompet.splice(target, 0, dipindah);
            
            simpanData();
        }
    }

    function togglePilihSemuaDompet() { let chk = document.getElementById('checkSemuaDompet').checked; document.querySelectorAll('.check-dompet').forEach(cb => cb.checked = chk); }
    function cekStatusPilihSemuaDompet() { let cb = document.querySelectorAll('.check-dompet'); if(document.getElementById('checkSemuaDompet')) document.getElementById('checkSemuaDompet').checked = (cb.length > 0 && document.querySelectorAll('.check-dompet:not(:checked)').length === 0); }
    function hapusDompetTerpilih() { 
        let arr = Array.from(document.querySelectorAll('.check-dompet:checked')).map(cb => String(cb.value)); 
        if(arr.length === 0) return alert("Pilih minimal 1 dompet untuk dihapus!"); 
        if(confirm(`Yakin ingin menghapus ${arr.length} dompet terpilih beserta saldonya?`)) { 
            db.dompet = db.dompet.filter(d => !arr.includes(String(d.id))); 
            if(document.getElementById('checkSemuaDompet')) document.getElementById('checkSemuaDompet').checked = false; 
            simpanData(); 
        } 
    }
    function renderPecahanDompet() {
        let d = db.dompet.find(x => String(x.id) === String(idDompetAktif));
        if (!d) return;

        document.getElementById('daftar-pecahan-dinamis').innerHTML = d.pecahan.map((p, idx) => {
            // Mesin pembaca UI: Jika Auto 000 aktif, angka di kotak dibagi 1000 agar terlihat seperti aslinya
            let nilaiTampil = p.nilai === 0 ? '' : (p.autoRibuan ? formatRupiah(p.nilai / 1000) : formatRupiah(p.nilai));
            let adjustTampil = p.adjust ? formatRupiah(p.adjust) : '';
            // Ganti warna tombol kalau saklar Auto 000 aktif
            let btnAutoStyle = p.autoRibuan ? 'background:#28a745; color:white; border-color:#28a745;' : 'background:#fff; color:#007bff; border-color:#007bff;';

            return `
        <div style="display:flex; align-items:center; background:#f8f9fa; padding:10px; border-radius:8px; border:1px solid #ddd; margin-bottom:8px;">
            <div style="flex:1;">
                <span style="font-size:13px; font-weight:bold; color: #333; display:block; margin-bottom:5px;">${p.nama}</span>
                <div style="display:flex; align-items:center; gap:5px;">
                    <span style="font-size:12px; color:#666; font-weight:bold;">Rp</span>
                    <input type="text" id="input-pecahan-${idx}" inputmode="numeric" value="${nilaiTampil}" placeholder="0" oninput="formatInputRupiah(event); updateNilaiPecahan(${idx}, this.value)" style="margin-bottom:0; padding:8px; width:100px;">
                    
                    <button type="button" class="btn-outline" style="width:auto; padding:8px; margin:0; font-size:12px; background:#fff;" onclick="tambahNolTigaPecahan(${idx})"><b>000</b></button>
                    
                    <button type="button" class="btn-outline" style="width:auto; padding:8px; margin:0; font-size:12px; ${btnAutoStyle}" onclick="toggleAutoRibuan(${idx})"><b>Auto 000</b></button>

                    <button type="button" class="btn-warning" style="width:auto; padding:8px; margin:0; font-size:13px; border:none; background:#ffc107;" onclick="resetNilaiPecahan(${idx})">🧹</button>
                </div>
                
                <div style="display:flex; align-items:center; gap:5px; margin-top: 5px;">
                    <input type="text" id="input-adjust-${idx}" inputmode="numeric" value="${adjustTampil}" placeholder="Hitung cepat (Rp)" oninput="formatInputRupiah(event); simpanNilaiAdjust(${idx}, this.value)" style="margin-bottom:0; padding:6px; width:115px; font-size:11px;">
                    <button type="button" class="btn-green" style="width:auto; padding:6px 12px; margin:0; font-size:11px;" onclick="adjustPecahan(${idx}, 'tambah')">➕</button>
                    <button type="button" class="btn-red" style="width:auto; padding:6px 12px; margin:0; font-size:11px;" onclick="adjustPecahan(${idx}, 'kurang')">➖</button>
                </div>

                <div class="text-bantuan" id="bantuan-pecahan-${idx}" style="font-size:10px; color:#888; margin-top:3px;">Terbaca: Rp ${formatRupiah(p.nilai)}</div>
            </div>
            <button type="button" class="btn-red" style="width:auto; padding:10px 12px; margin-left:5px; font-size:12px; border-radius:6px;" onclick="hapusBarisPecahan(${idx})">X</button>
        </div>`
        }).join(''); 
        
        hitungOtomatisPecahan();
    }

    function adjustPecahan(idx, operasi) {
        let adjustInput = document.getElementById('input-adjust-' + idx);
        let mainInput = document.getElementById('input-pecahan-' + idx);
        if (!adjustInput || !mainInput) return;
        
        let valAdjust = getAngkaMurni(adjustInput.value);
        if (valAdjust === 0) return;
        
        let valMain = getAngkaMurni(mainInput.value);
        if (operasi === 'tambah') {
            valMain += valAdjust;
        } else if (operasi === 'kurang') {
            valMain -= valAdjust;
            if (valMain < 0) valMain = 0;
        }
        
        mainInput.value = formatRupiah(valMain);
        updateNilaiPecahan(idx, valMain);
        // adjustInput.value = ''; // (Baris ini dihapus agar nilai standby)
        mainInput.focus();
    }
    
    function tambahNolTigaPecahan(idx) {
        let inputEl = document.getElementById('input-pecahan-' + idx);
        if(!inputEl) return;
        let val = getAngkaMurni(inputEl.value);
        if(val === 0) return; 
        
        let newVal = val * 1000;
        inputEl.value = formatRupiah(newVal);
        updateNilaiPecahan(idx, inputEl.value);
        inputEl.focus(); // Tarik paksa keyboard agar tidak hilang!
    }

    function resetNilaiPecahan(idx) {
        let inputEl = document.getElementById('input-pecahan-' + idx);
        if(!inputEl) return;
        inputEl.value = '';
        updateNilaiPecahan(idx, '');
        inputEl.focus(); // Tarik paksa keyboard agar tetap tampil di layar
    }

    function tambahPecahan() { let namaP = prompt("Masukkan jenis pecahan:"); if(namaP && namaP.trim() !== "") { let d = db.dompet.find(x => String(x.id) === String(idDompetAktif)); d.pecahan.push({ nama: namaP.trim(), nilai: 0, adjust: 0, autoRibuan: false }); renderPecahanDompet(); } }
    function hapusBarisPecahan(idx) { if(confirm("Hapus baris pecahan ini?")) { let d = db.dompet.find(x => String(x.id) === String(idDompetAktif)); d.pecahan.splice(idx, 1); renderPecahanDompet(); } }
    function updateNilaiPecahan(idx, val) { 
        let d = db.dompet.find(x => String(x.id) === String(idDompetAktif)); 
        let angka = getAngkaMurni(val); 
        // Jika saklar Auto 000 aktif, angka yang diketik otomatis dikali 1000 di background
        if(d.pecahan[idx].autoRibuan) angka = angka * 1000;
        
        d.pecahan[idx].nilai = angka; 
        document.getElementById('bantuan-pecahan-'+idx).innerText = "Terbaca: Rp " + formatRupiah(angka); 
        hitungOtomatisPecahan(); 
        // Simpan senyap agar aman bila ter-refresh (tanpa render ulang UI biar keyboard gak hilang)
        localStorage.setItem('sistemUMKMPro', JSON.stringify(db));
    }

    function toggleAutoRibuan(idx) {
        let d = db.dompet.find(x => String(x.id) === String(idDompetAktif));
        // Balikkan state saklar (On/Off)
        d.pecahan[idx].autoRibuan = !d.pecahan[idx].autoRibuan;
        
        let inputEl = document.getElementById('input-pecahan-' + idx);
        if(inputEl) updateNilaiPecahan(idx, inputEl.value);
        
        renderPecahanDompet(); // Refresh UI untuk mengganti warna tombol
    }

    function simpanNilaiAdjust(idx, val) {
        let d = db.dompet.find(x => String(x.id) === String(idDompetAktif));
        d.pecahan[idx].adjust = getAngkaMurni(val);
        localStorage.setItem('sistemUMKMPro', JSON.stringify(db));
    }

    function hitungOtomatisPecahan() {
        let d = db.dompet.find(x => String(x.id) === String(idDompetAktif)); let totalFisik = d.pecahan.reduce((sum, p) => sum + p.nilai, 0); document.getElementById('jd-saldo-fisik').innerText = formatRupiah(totalFisik);
        let selisih = totalFisik - d.saldo; let elSelisih = document.getElementById('jd-status-selisih');
        if (selisih === 0) elSelisih.innerHTML = "<span class='text-green'>✅ Pas (Rp 0)</span>"; else if (selisih > 0) elSelisih.innerHTML = "<span class='text-blue'>⚠ Lebih (+ Rp " + formatRupiah(selisih) + ")</span>"; else elSelisih.innerHTML = "<span class='text-red'>❌ Kurang (- Rp " + formatRupiah(Math.abs(selisih)) + ")</span>";
    }
    function simpanFinalPecahan() {
        let d = db.dompet.find(x => String(x.id) === String(idDompetAktif)); let totalFisik = d.pecahan.reduce((sum, p) => sum + p.nilai, 0); let selisih = totalFisik - d.saldo;
        let pesan = `Konfirmasi Laci:\nSaldo Sistem: Rp ${formatRupiah(d.saldo)}\nFisik Laci: Rp ${formatRupiah(totalFisik)}\n`;
        if (selisih !== 0) pesan += `\nAda selisih ${selisih > 0 ? "LEBIH" : "KURANG"} Rp ${formatRupiah(Math.abs(selisih))}.\nKlik OK untuk mengubah saldo sistem.`; else pesan += "\nSaldo Pas! Simpan catatan ini?";
        if(confirm(pesan)) { if (selisih !== 0) d.saldo = totalFisik; simpanData(); alert("Berhasil dikunci!"); kembaliKeDompetUtama(); }
    }

    // ========================================================
    // 🗂️ AREA KHUSUS MESIN FOLDER (DOMPET, DLL)
    // Area ini dibuat agar aman saat kita mau otak-atik (odadek)
    // ========================================================
    function toggleFolderDinamis(idFolder) {
        let el = document.getElementById(idFolder);
        if (el) el.classList.toggle('active');
    }

    function renderDaftarDompetFolder() {
        let wadah = document.getElementById('listDompet');
        if (!wadah) return;

        if (db.dompet.length === 0) {
            wadah.innerHTML = '<div class="text-small text-center" style="padding:15px; color: gray;">Belum ada dompet.</div>';
            return;
        }

        // 1. Kelompokkan Dompet Berdasarkan Kategori
        let grupKat = {
            "Kas Fisik": [],
            "Bank Digital": [],
            "Pribadi": [],
            "Kebaikan": [],
            "Lainnya": []
        };

        db.dompet.forEach((d, index) => {
            let dLengkap = { ...d, indexAsli: index };
            let kat = d.kategori || 'Kas Fisik';
            if (grupKat[kat]) grupKat[kat].push(dLengkap);
            else grupKat["Lainnya"].push(dLengkap);
        });

        // 2. Render HTML Folder
        let htmlFinal = "";
        let folderIkon = { "Kas Fisik": "💵", "Bank Digital": "🏦", "Pribadi": "💼", "Kebaikan": "🤲", "Lainnya": "📁" };

        for (let namaKat in grupKat) {
            let isiDompet = grupKat[namaKat];
            if (isiDompet.length > 0) {
                let totalSaldoGrup = isiDompet.reduce((sum, d) => sum + (Number(d.saldo) || 0), 0);
                let idFolder = "folder-dompet-" + namaKat.replace(/\s+/g, '-').toLowerCase();

                htmlFinal += `
                <div class="kat-folder" onclick="toggleFolderDinamis('${idFolder}')">
                    <div>${folderIkon[namaKat]} ${namaKat}</div>
                    <div style="font-size:11px; background:rgba(255,255,255,0.2); padding:2px 8px; border-radius:12px;">
                        ${isiDompet.length} Dompet | Rp ${formatRupiah(totalSaldoGrup)}
                    </div>
                </div>
                <div id="${idFolder}" class="kat-content active">`;
                
                htmlFinal += isiDompet.map(d => `
                <div class="list-item" ondblclick="geserPosisiDompet(${d.indexAsli})" style="border-left: 4px solid var(--primary); padding: 10px; background: #fff; margin-bottom:8px; border-radius:6px; box-shadow:0 1px 3px rgba(0,0,0,0.05); cursor: pointer;" title="Ketuk 2x untuk geser urutan!">
                    <div class="flex-between" style="align-items: center;">
                        <div style="display:flex; align-items:center; gap:8px;">
                            <input type="checkbox" class="check-dompet" value="${d.id}" style="width:auto; margin:0;" onchange="cekStatusPilihSemuaDompet()">
                            <div>
                                <b style="font-size: 14px;">${d.nama}</b><br>
                                <span class="text-green" style="font-size: 13px; font-weight: bold;">Rp ${formatRupiah(d.saldo)}</span>
                            </div>
                        </div>
                        
                        <!-- Tombol Aksi Minimalis 1 Baris -->
                        <div style="display:flex; gap:5px;">
                            <button type="button" class="btn-outline" style="width:auto; padding:6px 8px; margin:0; font-size:14px; background: #eef2f5;" onclick="bukaDetailDompet('${d.id}')" title="Hitung Pecahan">🧮</button>
                            <button type="button" class="btn-green" style="width:auto; padding:6px 8px; margin:0; font-size:14px; border:none;" onclick="bukaModalBungaBank('${d.id}')" title="Bunga Bank">🌱</button>
                            <button type="button" class="btn-warning" style="width:auto; padding:6px 8px; margin:0; font-size:14px; border:none; color:white;" onclick="bukaModalEditSaldo('${d.id}')" title="Edit Saldo">✏️</button>
                            <button type="button" class="btn-red" style="width:auto; padding:6px 8px; margin:0; font-size:14px;" onclick="hapusDompetItem('${d.id}')" title="Hapus Dompet">🗑️</button>
                        </div>
                    </div>
                </div>`).join('');
                
                htmlFinal += `</div>`;
            }
        }
        wadah.innerHTML = htmlFinal;
    }
// ==========================================
    // MESIN MUTASI ARUS KAS
    // ==========================================
    function switchMutasiTab(tab) {
        mutasiTabAktif = tab;
        document.querySelectorAll('#sub-mutasi .tab-btn').forEach(btn => btn.classList.remove('active'));
        document.getElementById('tab-mutasi-' + tab).classList.add('active');
        document.getElementById('wadahFilterDompetMutasi').style.display = (tab === 'dompet') ? 'block' : 'none';
        renderMutasiSaldo();
    }

    // Pergerakan satu dompet + saldo setelah tiap kejadian (dihitung mundur dari saldo sekarang)
    function bangunEventDompet(dId, tglMulai, tglAkhir) {
        let w = db.dompet.find(x => String(x.id) === String(dId));
        if(!w) return { tampil: [], totalIn: 0, totalOut: 0 };
        let ev = [], n = 0;
        kumpulAliranDana('0000-00-00', '9999-12-31').aliranDana.forEach(e => {
            if(e.tipe === 'GROUP') {
                let m = String(e.dMasuk) === String(dId), k = String(e.dModal) === String(dId);
                if(!m && !k) return;
                ev.push(Object.assign({}, e, { _ord: n++, _delta: (m ? Number(e.masuk) : 0) - (k ? Number(e.keluar) : 0) }));
            } else if(String(e.dId) === String(dId)) {
                ev.push(Object.assign({}, e, { _ord: n++, _delta: (e.tipe === 'IN' ? 1 : -1) * (Number(e.nominal) || 0) }));
            }
        });
        // Kejadian yang tidak ada di daftar lama: setoran titipan, Cek Kecocokan, edit saldo manual / perubahan di luar pencatatan
        let tambah = (tgl, ket, delta) => { ev.push({ tgl: tgl, ket: ket, tipe: delta >= 0 ? 'IN' : 'OUT', nominal: Math.abs(delta), dId: dId, _ord: 100000 + n++, _delta: delta }); };
        (db.setoranTitipan || []).forEach(s => { if(String(s.dompetId) === String(dId)) tambah(s.tanggal, '🤝 Setor titipan ke ' + s.pemilik, -(Number(s.nominal) || 0)); });
        (db.logKecocokan || []).forEach(l => { if(l.jenis === 'Saldo' && l.nama === w.nama) tambah(l.tanggal, '🧮 Cek Kecocokan: saldo disesuaikan', Number(l.baru) - Number(l.lama)); });
        (db.riwayatSaldo || []).forEach(r => {
            if(String(r.i) !== String(dId)) return;
            if(/^Edit saldo manual/.test(r.k || '')) tambah(r.t, '✏️ Edit saldo manual', Number(r.d));
            else if(/^Berubah di luar pencatatan/.test(r.k || '')) tambah(r.t, '⚠️ Saldo berubah di luar pencatatan (restore/impor)', Number(r.d));
        });
        ev.sort((a, b) => a.tgl < b.tgl ? -1 : (a.tgl > b.tgl ? 1 : a._ord - b._ord));
        let saldo = Number(w.saldo) || 0;
        for(let i = ev.length - 1; i >= 0; i--) { ev[i].saldoSetelah = saldo; saldo -= ev[i]._delta; }
        let tampil = ev.filter(e => e.tgl >= tglMulai && e.tgl <= tglAkhir).reverse();
        let totalIn = 0, totalOut = 0;
        tampil.forEach(e => {
            if(e.tipe === 'GROUP') {
                if(String(e.dMasuk) === String(dId)) totalIn += Number(e.masuk) || 0;
                if(String(e.dModal) === String(dId)) totalOut += Number(e.keluar) || 0;
            } else if(e.tipe === 'IN') totalIn += Number(e.nominal) || 0;
            else totalOut += Number(e.nominal) || 0;
        });
        return { tampil: tampil, totalIn: totalIn, totalOut: totalOut };
    }

    // Tombol periode cepat di layar Mutasi Kas: 7 hari, 1 bulan, 1 tahun, semua, atau ketik jumlah hari
    function setPeriodeMutasi(hari) {
        let akhir = ambilTanggal();
        let mulai = hari > 0 ? tanggalMundurCek(hari) : '2000-01-01';
        document.getElementById('mutasiTglMulai').value = mulai;
        document.getElementById('mutasiTglAkhir').value = akhir;
        renderMutasiSaldo();
    }
    function setPeriodeMutasiKetik() {
        let h = parseInt((document.getElementById('mutasiHariKetik') || {}).value);
        if(!h || h < 1) return alert("Ketik jumlah hari dulu, misalnya 8.");
        setPeriodeMutasi(h);
    }

    // Mengumpulkan semua pergerakan uang pada rentang tanggal tertentu (dipakai Mutasi Kas)
    function kumpulAliranDana(tglMulai, tglAkhir) {
        let aliranDana = [];
        let totalIn = 0;
        let totalOut = 0;

        // 1. Ambil dari Transaksi Jualan
        db.transaksi.forEach(t => {
            if (t.tanggal >= tglMulai && t.tanggal <= tglAkhir) {
                if (t.modal > 0 && t.status === 'Lunas') {
                    aliranDana.push({ tgl: t.tanggal, ket: t.namaProduk, tipe: 'GROUP', masuk: t.total, keluar: t.modal, dMasuk: t.dompetMasuk, dModal: t.dompetModal });
                    totalIn += t.total; totalOut += t.modal;
                } else if (t.status === 'Lunas') {
                    aliranDana.push({ tgl: t.tanggal, ket: "Jualan: " + t.namaProduk, tipe: 'IN', nominal: t.total, dId: t.dompetMasuk });
                    totalIn += t.total;
                } else if (t.modal > 0) {
                    aliranDana.push({ tgl: t.tanggal, ket: "Beli Modal: " + t.namaProduk, tipe: 'OUT', nominal: t.modal, dId: t.dompetModal });
                    totalOut += t.modal;
                }
            }
        });

        // 2. Ambil dari Pengeluaran
        db.pengeluaran.forEach(p => {
            if (p.tanggal >= tglMulai && p.tanggal <= tglAkhir) {
                aliranDana.push({ tgl: p.tanggal, ket: "Biaya: " + p.keterangan, tipe: 'OUT', nominal: p.nominal, dId: p.dompetId });
                totalOut += p.nominal;
            }
        });

        // 3a. Pembelian voucher
        if (Array.isArray(db.beliVoucher)) {
            db.beliVoucher.forEach(b => {
                if (b.tanggal >= tglMulai && b.tanggal <= tglAkhir) {
                    aliranDana.push({ tgl: b.tanggal, ket: "🎟️ Beli Voucher: " + b.nama + " (" + b.jumlah + " lembar)", tipe: 'OUT', nominal: b.total, dId: b.dompetId });
                    totalOut += Number(b.total);
                }
            });
        }

        // 3b. Ambil dari Pemindahan Saldo Manual (Mutasi Antar Dompet)
        if (Array.isArray(db.mutasiManual)) {
            db.mutasiManual.forEach(m => {
                if (m.tanggal >= tglMulai && m.tanggal <= tglAkhir) {
                    let nMasuk = m.nilaiMasuk != null ? Number(m.nilaiMasuk) : Number(m.nominal);
                    aliranDana.push({ tgl: m.tanggal, ket: m.voucher ? "🎟️ Beli Voucher (" + m.keNama + ")" : "🔄 Pindah Saldo ke " + m.keNama, tipe: 'OUT', nominal: m.nominal, dId: m.dariId });
                    aliranDana.push({ tgl: m.tanggal, ket: m.voucher ? "🎟️ Voucher masuk dari " + m.dariNama : "🔄 Terima Pindah Saldo dari " + m.dariNama, tipe: 'IN', nominal: nMasuk, dId: m.keId });
                    totalOut += Number(m.nominal);
                    totalIn += nMasuk;
                }
            });
        }

        // 3. Ambil dari Cicilan & Catatan Awal Utang/Piutang
        db.utang.forEach(u => {
            // A. Catat pencairan awal Kasbon Manual (yang tidak masuk lewat Kasir / tidak ada transId)
            if (u.rincianBarang) {
                u.rincianBarang.forEach(r => {
                    // Jika transId kosong, berarti ini utang manual yang memotong saldo langsung
                    if (!r.transId && r.tanggal >= tglMulai && r.tanggal <= tglAkhir) {
                        let tipeDanaAwal = u.jenis === 'Piutang' ? 'OUT' : 'IN';
                        let ketDanaAwal = u.jenis === 'Piutang' ? "Ngasbon: " + u.nama : "Titipan/Nabung: " + u.nama;
                        aliranDana.push({ tgl: r.tanggal, ket: ketDanaAwal, tipe: tipeDanaAwal, nominal: r.nominal, dId: u.dompetId });
                        if (tipeDanaAwal === 'IN') totalIn += Number(r.nominal); else totalOut += Number(r.nominal);
                    }
                });
            }

            // B. Catat cicilan pembayarannya
            if (u.cicilan) {
                u.cicilan.forEach(c => {
                    if (c.tanggal >= tglMulai && c.tanggal <= tglAkhir) {
                        let tipeDana = u.jenis === 'Piutang' ? 'IN' : 'OUT';
                        let ketDana = u.jenis === 'Piutang' ? "Terima Cicilan dr " + u.nama : "Bayar Utang ke " + u.nama;
                        aliranDana.push({ tgl: c.tanggal, ket: ketDana, tipe: tipeDana, nominal: c.nominal, dId: u.dompetId });
                        if (tipeDana === 'IN') totalIn += Number(c.nominal); else totalOut += Number(c.nominal);
                    }
                });
            }
        });

        return { aliranDana: aliranDana, totalIn: totalIn, totalOut: totalOut };
    }

    function renderMutasiSaldo() {
        let tglMulai = document.getElementById('mutasiTglMulai').value;
        let tglAkhir = document.getElementById('mutasiTglAkhir').value;
        let dFilterId = document.getElementById('filterMutasiDompet').value;

        if (!tglMulai || !tglAkhir) return alert("Pilih tanggal dulu!");

        let _k = kumpulAliranDana(tglMulai, tglAkhir);
        let aliranDana = _k.aliranDana, totalIn = _k.totalIn, totalOut = _k.totalOut;

        aliranDana.sort((a, b) => new Date(b.tgl) - new Date(a.tgl));

        let headerSaldo = '';
        if(mutasiTabAktif === 'dompet' && dFilterId && dFilterId !== 'none') {
            let hasil = bangunEventDompet(dFilterId, tglMulai, tglAkhir);
            aliranDana = hasil.tampil; totalIn = hasil.totalIn; totalOut = hasil.totalOut;
            let wd = db.dompet.find(x => String(x.id) === String(dFilterId));
            if(wd) headerSaldo = `<div style="background:#eef6ff; border:1px solid #b8daff; border-radius:8px; padding:8px 10px; margin-bottom:10px; font-size:12px;"><div class="flex-between"><span>Saldo <b>${wd.nama}</b> sekarang</span><b class="text-blue" style="font-size:14px;">Rp ${formatRupiah(wd.saldo)}</b></div><div style="color:#718096; font-size:10px; margin-top:3px;">Angka "Saldo" di tiap baris dihitung mundur dari saldo sekarang, berdasarkan semua catatan aplikasi.</div></div>`;
        }
        let barisSaldoMutasi = (d) => (d.saldoSetelah === undefined) ? '' : `<div style="text-align:right; margin-top:5px; padding-top:4px; border-top:1px dashed #eee; font-size:12px; color:#555;">Saldo: <b>Rp ${formatRupiah(d.saldoSetelah)}</b></div>`;

        document.getElementById('rekapMutasiRingkas').style.display = 'grid';
        document.getElementById('totalMutasiMasuk').innerText = formatRupiah(totalIn);
        document.getElementById('totalMutasiKeluar').innerText = formatRupiah(totalOut);

        document.getElementById('listMutasiSaldo').innerHTML = headerSaldo + aliranDana.map(d => {
            if(d.tipe === 'GROUP') {
                let nmMasuk = "Sistem"; let nmModal = "Sistem";
                if(d.dMasuk && d.dMasuk !== 'none') { let dm = db.dompet.find(x => String(x.id) === String(d.dMasuk)); if(dm) nmMasuk = dm.nama; }
                if(d.dModal && d.dModal !== 'none') { let dm = db.dompet.find(x => String(x.id) === String(d.dModal)); if(dm) nmModal = dm.nama; }
                
                return `
                <div class="list-item" style="border-left: 4px solid #333; background: white; padding: 10px; margin-bottom: 8px; border-radius: 6px; box-shadow: 0 1px 3px rgba(0,0,0,0.05);">
                    <div style="margin-bottom: 8px; border-bottom: 1px dashed #eee; padding-bottom: 5px;">
                        <span class="text-small">📅 ${formatTanggalIndo(d.tgl)}</span><br>
                        <b>🛒 ${d.ket}</b>
                    </div>
                    <div class="flex-between" style="margin-bottom: 3px;">
                        <span class="text-small">Uang Masuk <span style="color:#28a745; font-weight:bold;">(${nmMasuk})</span></span>
                        <b class="text-green">+ Rp ${formatRupiah(d.masuk)}</b>
                    </div>
                    <div class="flex-between">
                        <span class="text-small">Modal Keluar <span style="color:#dc3545; font-weight:bold;">(${nmModal})</span></span>
                        <b class="text-red">- Rp ${formatRupiah(d.keluar)}</b>
                    </div>
                    ${barisSaldoMutasi(d)}
                </div>`;
            } else {
                let nmDompet = "Sistem";
                if(d.dId && d.dId !== 'none') { let dm = db.dompet.find(x => String(x.id) === String(d.dId)); if(dm) nmDompet = dm.nama; }
                
                return `
                <div class="list-item" style="border-left: 4px solid ${d.tipe === 'IN' ? '#28a745' : '#dc3545'}; background: white; padding: 10px; margin-bottom: 8px; border-radius: 6px; box-shadow: 0 1px 3px rgba(0,0,0,0.05);">
                    <div class="flex-between">
                        <div>
                            <span class="text-small">📅 ${formatTanggalIndo(d.tgl)}</span><br>
                            <b>${d.ket}</b><br>
                            <span class="text-small" style="color:#555;">Dompet: <b>${nmDompet}</b></span>
                        </div>
                        <div style="text-align: right;">
                            <b class="${d.tipe === 'IN' ? 'text-green' : 'text-red'}">${d.tipe === 'IN' ? '+' : '-'} Rp ${formatRupiah(d.nominal)}</b>
                        </div>
                    </div>
                    ${barisSaldoMutasi(d)}
                </div>`;
            }
        }).join('') || '<div class="text-center text-small" style="padding: 20px;">Tidak ada pergerakan uang di tanggal tersebut.</div>';
    }

    // Point 2: render Riwayat Mutasi Dompet Pribadi & Kebaikan
    let tabLogMutasi = 'semua';

    function switchLogMutasiTab(tab) {
        tabLogMutasi = tab;
        ['semua', 'pribadi', 'kebaikan'].forEach(t => {
            let el = document.getElementById('tab-log-' + t);
            if(el) el.classList.toggle('active', t === tab);
        });
        let cs = document.getElementById('checkSemuaLogMutasi');
        if(cs) cs.checked = false;
        renderLogMutasiDompet();
    }

    // Ambil daftar log sesuai tab aktif (terbaru di atas)
    function ambilLogMutasiTampil() {
        if(!db.logMutasiDompet) db.logMutasiDompet = [];
        return db.logMutasiDompet.slice().reverse().filter(l => {
            if(tabLogMutasi === 'semua') return true;
            let d = db.dompet.find(x => String(x.id) === String(l.dompetId));
            if(!d) return false;
            return tabLogMutasi === 'pribadi' ? d.kategori === 'Pribadi' : d.kategori === 'Kebaikan';
        });
    }

    function renderLogMutasiDompet() {
        let container = document.getElementById('listLogMutasi');
        if(!container) return;

        let data = ambilLogMutasiTampil();

        // Kelompokkan per tanggal (urutan tetap: terbaru di atas)
        let grup = {};
        let urutanTgl = [];
        data.forEach(l => {
            if(!grup[l.tanggal]) { grup[l.tanggal] = []; urutanTgl.push(l.tanggal); }
            grup[l.tanggal].push(l);
        });

        let html = urutanTgl.map(tgl => {
            let items = grup[tgl];
            let masuk = items.filter(l => l.selisih > 0).reduce((s, l) => s + l.selisih, 0);
            let keluar = items.filter(l => l.selisih < 0).reduce((s, l) => s + Math.abs(l.selisih), 0);

            let baris = items.map(l => {
                let naik = l.selisih >= 0;
                return `<div class="list-item" style="background:#fff; border:1px solid #ddd; padding:8px 10px; border-radius:8px; margin-bottom:6px;">
                    <div class="flex-between" style="align-items:flex-start;">
                        <div style="display:flex; gap:8px; align-items:flex-start;">
                            <input type="checkbox" class="check-log-mutasi" data-tgl="${tgl}" value="${l.id}" style="width:auto; margin:3px 0 0 0;" onchange="cekStatusPilihSemuaLog()">
                            <div>
                                <b>${l.namaDompet}</b><br>
                                <span class="text-small" style="color:#888;">⏰ ${l.jam}</span>
                            </div>
                        </div>
                        <div style="text-align:right;">
                            <span class="${naik ? 'text-green' : 'text-red'}" style="font-weight:bold;">${naik ? '+' : '-'} Rp ${formatRupiah(Math.abs(l.selisih))}</span><br>
                            <span class="text-small">Saldo jadi: Rp ${formatRupiah(l.saldoBaru)}</span><br>
                            <button type="button" class="btn-outline" style="padding:2px 8px; font-size:10px; margin:4px 0 0 0; width:auto; border-color:#dc3545; color:#dc3545;" onclick="hapusLogMutasi('${l.id}')">🗑 Hapus</button>
                        </div>
                    </div>
                </div>`;
            }).join('');

            return `<div style="background:#e8f4fd; border-top:3px solid var(--primary); border-radius:8px 8px 0 0; padding:8px 10px; margin-top:12px; margin-bottom:6px;">
                <div class="flex-between">
                    <label style="display:flex; align-items:center; gap:8px; font-weight:bold; font-size:12px; cursor:pointer; margin:0;">
                        <input type="checkbox" onchange="togglePilihTanggalLog('${tgl}', this.checked)" style="width:auto; margin:0;"> 📅 ${formatTanggalIndo(tgl)}
                    </label>
                    <span class="text-small">${items.length} perubahan</span>
                </div>
                <div style="font-size:11px; margin-top:4px;">
                    <span class="text-green">Masuk: Rp ${formatRupiah(masuk)}</span> &nbsp;|&nbsp; <span class="text-red">Keluar: Rp ${formatRupiah(keluar)}</span>
                </div>
            </div>${baris}`;
        }).join('');

        container.innerHTML = html || '<div class="text-center text-small" style="padding:20px;">Belum ada mutasi tercatat.</div>';
    }

    function togglePilihSemuaLog() {
        let chk = document.getElementById('checkSemuaLogMutasi').checked;
        document.querySelectorAll('.check-log-mutasi').forEach(cb => cb.checked = chk);
    }

    function cekStatusPilihSemuaLog() {
        let cb = document.querySelectorAll('.check-log-mutasi');
        let cs = document.getElementById('checkSemuaLogMutasi');
        if(cs) cs.checked = (cb.length > 0 && document.querySelectorAll('.check-log-mutasi:not(:checked)').length === 0);
    }

    function togglePilihTanggalLog(tgl, checked) {
        document.querySelectorAll('.check-log-mutasi').forEach(cb => { if(cb.dataset.tgl === tgl) cb.checked = checked; });
        cekStatusPilihSemuaLog();
    }

    function hapusLogMutasi(id) {
        if(!confirm("Hapus catatan mutasi ini?\n(Catatan: Saldo dompet TIDAK berubah, hanya riwayatnya yang dihapus)")) return;
        db.logMutasiDompet = (db.logMutasiDompet || []).filter(l => String(l.id) !== String(id));
        simpanData(renderLogMutasiDompet);
    }

    function hapusLogMutasiTerpilih() {
        let arr = Array.from(document.querySelectorAll('.check-log-mutasi:checked')).map(cb => String(cb.value));
        if(arr.length === 0) return alert("Pilih minimal 1 catatan mutasi!");
        if(!confirm(`Hapus ${arr.length} catatan mutasi terpilih?\n(Saldo dompet TIDAK berubah)`)) return;
        db.logMutasiDompet = (db.logMutasiDompet || []).filter(l => !arr.includes(String(l.id)));
        let cs = document.getElementById('checkSemuaLogMutasi');
        if(cs) cs.checked = false;
        simpanData(renderLogMutasiDompet);
    }

    function hapusSemuaLogMutasi() {
        if(!db.logMutasiDompet || db.logMutasiDompet.length === 0) return alert("Belum ada riwayat mutasi untuk dihapus!");
        if(!confirm(`⚠️ PERINGATAN!\n\nSEMUA ${db.logMutasiDompet.length} catatan mutasi (Pribadi & Kebaikan) akan dihapus dan tidak bisa dikembalikan.\n\nSaldo dompet tidak berubah. Lanjutkan?`)) return;
        db.logMutasiDompet = [];
        let cs = document.getElementById('checkSemuaLogMutasi');
        if(cs) cs.checked = false;
        simpanData(renderLogMutasiDompet);
    }

    // ==========================================
    // CEK KECOCOKAN: saldo dompet vs uang asli, stok vs barang di rak
    // Tidak mengubah apa pun sebelum kamu menekan tombol "Sesuaikan" dan menyetujui.
    // ==========================================
    function escCek(t) { return String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

    function bukaCekKecocokan() {
        let el = document.getElementById('kartuCekKecocokan'); if(!el) return;
        if(el.style.display === 'block') { el.style.display = 'none'; return; }
        el.style.display = 'block';
        renderCekKecocokan();
    }

    function renderCekKecocokan() {
        let el = document.getElementById('kartuCekKecocokan'); if(!el) return;
        if(!db.logKecocokan) db.logKecocokan = [];
        let totalApp = db.dompet.reduce((s, d) => s + (Number(d.saldo) || 0), 0);
        let utangSetoran = 0;
        try { utangSetoran = hitungTitipan().reduce((s, o) => s + Math.max(0, o.wajib - o.disetor), 0); } catch(e) {}

        let html = `<div style="border:2px solid #28a745; border-radius:10px; padding:12px; background:#f6fff8;">
            <h4 style="color:#1e7e34; margin-bottom:5px;">✅ Cek Kecocokan</h4>
            <p class="text-small" style="margin-bottom:10px;">Isi uang yang benar-benar ada. Aplikasi menghitung selisihnya. Tidak ada yang berubah sebelum kamu menekan tombol Sesuaikan.</p>
            <b class="text-small">💰 1. Saldo Dompet</b>`;
        db.dompet.forEach((d, i) => {
            html += `<div style="background:#fff; border:1px solid #ddd; border-radius:8px; padding:8px; margin-top:6px;">
                <div class="flex-between"><b style="font-size:13px;">${escCek(d.nama)} <span style="font-weight:normal; color:#888; font-size:10px;">(${escCek(d.kategori || '')})</span></b><span class="text-small">Di aplikasi: <b>Rp ${formatRupiah(d.saldo)}</b></span></div>
                <div class="flex-between" style="gap:8px; margin-top:5px;">
                    <input type="text" inputmode="numeric" id="cekSaldo_${i}" placeholder="Uang asli (Rp)" oninput="formatInputRupiah(event); hitungSelisihCek()" style="margin:0;">
                    <b id="cekSaldoSel_${i}" style="min-width:110px; text-align:right; font-size:12px; color:#888;">-</b>
                </div>
                ${(Array.isArray(d.pecahan) && d.pecahan.length) ? `<button type="button" class="btn-outline" style="margin:6px 0 0; padding:6px; font-size:12px; border-color:#007bff; color:#007bff;" onclick="togglePecahanCek(${i})">🧮 Hitung Pecahan</button><div id="cekPec_${i}" style="display:none; margin-top:6px;">${renderBarisPecahanCek(d, i)}</div>` : ''}
            </div>`;
        });
        html += `<div style="background:#eef6ff; padding:8px; border-radius:8px; margin-top:8px; font-size:12px;">
            <div class="flex-between"><span>Total saldo di aplikasi</span><b>Rp ${formatRupiah(totalApp)}</b></div>
            <div class="flex-between"><span>Utang setoran barang titipan</span><b class="text-red">- Rp ${formatRupiah(utangSetoran)}</b></div>
            <div class="flex-between" style="border-top:1px dashed #9cc; margin-top:4px; padding-top:4px;"><span>Uang milikku (bukan uang titipan)</span><b class="text-green">Rp ${formatRupiah(totalApp - utangSetoran)}</b></div>
            <div id="cekTotalSelisihSaldo" style="margin-top:6px; font-weight:bold;"></div>
        </div>
        <button type="button" class="btn-green" style="margin-top:8px;" onclick="terapkanSelisihSaldo()">💾 Sesuaikan Saldo yang Selisih</button>`;

        let prodStok = db.produk.map((p, i) => ({p, i})).filter(x => produkPakaiStok(x.p));
        html += `<hr style="margin:14px 0; border:0; border-top:1px dashed #9c9;"><b class="text-small">📦 2. Stok Barang</b>`;
        if(prodStok.length === 0) {
            html += `<div class="text-small" style="color:#888; margin-top:6px;">Belum ada produk yang memakai stok.</div>`;
        } else {
            prodStok.forEach(x => {
                let p = x.p;
                html += `<div style="background:#fff; border:1px solid #ddd; border-radius:8px; padding:8px; margin-top:6px;">
                    <div class="flex-between"><b style="font-size:13px;">${escCek(p.nama)}${p.titipanPemilik ? ' <span style="font-size:10px; color:#075985;">🤝 ' + escCek(p.titipanPemilik) + '</span>' : ''}</b><span class="text-small">Tercatat: <b>${Number(p.stok)}</b></span></div>
                    <div class="flex-between" style="gap:8px; margin-top:5px;">
                        <input type="text" inputmode="numeric" id="cekStok_${x.i}" placeholder="Jumlah di rak" oninput="hitungSelisihCek()" style="margin:0;">
                        <b id="cekStokSel_${x.i}" style="min-width:110px; text-align:right; font-size:12px; color:#888;">-</b>
                    </div>
                </div>`;
            });
            html += `<button type="button" class="btn-green" style="margin-top:8px;" onclick="terapkanSelisihStok()">💾 Sesuaikan Stok yang Selisih</button>`;
        }

        let log = db.logKecocokan.slice(-8).reverse();
        if(log.length) {
            html += `<hr style="margin:14px 0; border:0; border-top:1px dashed #9c9;"><b class="text-small">🕘 Penyesuaian Terakhir</b>` + log.map(l => `<div style="font-size:11px; border-bottom:1px dashed #ddd; padding:3px 0;">${formatTanggalIndo(l.tanggal)} - ${escCek(l.jenis)} <b>${escCek(l.nama)}</b>: ${l.jenis === 'Saldo' ? 'Rp ' + formatRupiah(l.lama) + ' → Rp ' + formatRupiah(l.baru) : l.lama + ' → ' + l.baru}</div>`).join('');
        }
        el.innerHTML = html + '</div>';
    }

    function warnaSelisihCek(sel, rupiah) {
        if(sel === 0) return { t: '✅ Cocok', c: '#28a745' };
        let tanda = sel > 0 ? '+' : '-';
        let abs = Math.abs(sel);
        return { t: (sel > 0 ? 'Lebih ' : 'Kurang ') + tanda + (rupiah ? 'Rp ' + formatRupiah(abs) : abs), c: sel > 0 ? '#d68910' : '#dc3545' };
    }

    function hitungSelisihCek() {
        let totalSel = 0, adaIsi = false;
        db.dompet.forEach((d, i) => {
            let inp = document.getElementById('cekSaldo_' + i), out = document.getElementById('cekSaldoSel_' + i);
            if(!inp || !out) return;
            if(inp.value.trim() === '') { out.innerText = '-'; out.style.color = '#888'; return; }
            let sel = getAngkaMurni(inp.value) - (Number(d.saldo) || 0);
            totalSel += sel; adaIsi = true;
            let w = warnaSelisihCek(sel, true); out.innerText = w.t; out.style.color = w.c;
        });
        let elTot = document.getElementById('cekTotalSelisihSaldo');
        if(elTot) { if(adaIsi) { let w = warnaSelisihCek(totalSel, true); elTot.innerHTML = 'Total selisih dompet yang diisi: <span style="color:' + w.c + '">' + w.t + '</span>'; } else elTot.innerHTML = ''; }
        db.produk.forEach((p, i) => {
            let inp = document.getElementById('cekStok_' + i), out = document.getElementById('cekStokSel_' + i);
            if(!inp || !out) return;
            if(inp.value.trim() === '' || isNaN(parseInt(inp.value))) { out.innerText = '-'; out.style.color = '#888'; return; }
            let w = warnaSelisihCek(parseInt(inp.value) - Number(p.stok), false); out.innerText = w.t; out.style.color = w.c;
        });
    }

    function terapkanSelisihSaldo() {
        let daftar = [];
        db.dompet.forEach((d, i) => {
            let inp = document.getElementById('cekSaldo_' + i);
            if(!inp || inp.value.trim() === '') return;
            let baru = getAngkaMurni(inp.value), lama = Number(d.saldo) || 0;
            if(baru !== lama) daftar.push({ d, lama, baru });
        });
        if(daftar.length === 0) return alert("Tidak ada selisih untuk disesuaikan. Isi uang asli dulu, atau semuanya sudah cocok.");
        let teks = daftar.map(x => `• ${x.d.nama}: Rp ${formatRupiah(x.lama)} → Rp ${formatRupiah(x.baru)}`).join('\n');
        if(!confirm(`Saldo berikut akan DIUBAH mengikuti uang asli:\n\n${teks}\n\nLanjut?`)) return;
        if(!db.logKecocokan) db.logKecocokan = [];
        daftar.forEach(x => { x.d.saldo = x.baru; db.logKecocokan.push({ id: Date.now() + Math.random(), tanggal: ambilTanggal(), jenis: 'Saldo', nama: x.d.nama, lama: x.lama, baru: x.baru }); });
        simpanData();
        renderCekKecocokan();
        alert(`✅ ${daftar.length} saldo dompet sudah disesuaikan.`);
    }

    function terapkanSelisihStok() {
        let daftar = [];
        db.produk.forEach((p, i) => {
            let inp = document.getElementById('cekStok_' + i);
            if(!inp || inp.value.trim() === '' || isNaN(parseInt(inp.value))) return;
            let baru = parseInt(inp.value), lama = Number(p.stok);
            if(baru < 0) return;
            if(baru !== lama) daftar.push({ p, lama, baru });
        });
        if(daftar.length === 0) return alert("Tidak ada selisih stok untuk disesuaikan. Isi jumlah di rak dulu, atau semuanya sudah cocok.");
        let teks = daftar.map(x => `• ${x.p.nama}: ${x.lama} → ${x.baru}`).join('\n');
        if(!confirm(`Stok berikut akan DIUBAH mengikuti barang di rak:\n\n${teks}\n\nLanjut?`)) return;
        if(!db.logKecocokan) db.logKecocokan = [];
        daftar.forEach(x => { x.p.stok = x.baru; catatStok(x.p, 'koreksi', x.baru - x.lama, 'Cek Kecocokan (hitung di rak)'); db.logKecocokan.push({ id: Date.now() + Math.random(), tanggal: ambilTanggal(), jenis: 'Stok', nama: x.p.nama, lama: x.lama, baru: x.baru }); });
        simpanData();
        renderCekKecocokan();
        alert(`✅ ${daftar.length} stok produk sudah disesuaikan.`);
    }

    // ----- Hitung pecahan di dalam Cek Kecocokan (memakai baris pecahan yang sudah ada di tiap dompet) -----
    // Kalau nama baris memuat nominal (Seribu, Dua Ribu, 5.000, Rp10000...), kolomnya = JUMLAH LEMBAR.
    // Kalau tidak terbaca (misal "Laci"), kolomnya = nominal Rp biasa.
    function satuanDariNamaPecahan(nama) {
        let n = String(nama || '').toLowerCase();
        let kata = [['seratus ribu',100000],['lima puluh ribu',50000],['dua puluh ribu',20000],['sepuluh ribu',10000],['lima ribu',5000],['tiga ribu',3000],['dua ribu',2000],['seribu',1000],['satu ribu',1000],['lima ratus',500],['dua ratus',200],['seratus',100]];
        for(let k of kata) { if(n.includes(k[0])) return k[1]; }
        let m = n.match(/(\d{1,3}(?:[.,]\d{3})+|\d+)\s*(rb|ribu|k)?/);
        if(m) {
            let angka = parseInt(m[1].replace(/[.,]/g, ''));
            if(m[2]) angka *= 1000;
            if(angka >= 100 && angka <= 1000000) return angka;
        }
        return 0;
    }

    function renderBarisPecahanCek(d, i) {
        let html = d.pecahan.map((p, idx) => {
            let sat = satuanDariNamaPecahan(p.nama);
            if(sat > 0) {
                return `<div style="display:flex; align-items:center; gap:5px; background:#f8f9fa; border:1px solid #ddd; border-radius:8px; padding:6px; margin-bottom:5px;">
                    <div style="flex:1; min-width:0;"><b style="font-size:12px;">${escCek(p.nama)}</b><div style="font-size:10px; color:#888;">Rp ${formatRupiah(sat)} per lembar</div></div>
                    <button type="button" class="btn-red" style="width:36px; padding:6px 0; margin:0; font-size:16px;" onclick="ubahLembarCek(${i}, ${idx}, -1)">−</button>
                    <input type="text" inputmode="numeric" id="cekPecN_${i}_${idx}" data-satuan="${sat}" placeholder="0" oninput="hitungPecahanCek(${i})" style="width:54px; margin:0; padding:6px; text-align:center;">
                    <button type="button" class="btn-green" style="width:36px; padding:6px 0; margin:0; font-size:16px;" onclick="ubahLembarCek(${i}, ${idx}, 1)">+</button>
                    <b id="cekPecSub_${i}_${idx}" style="width:78px; text-align:right; font-size:11px;">Rp 0</b>
                </div>`;
            }
            return `<div style="display:flex; align-items:center; gap:5px; background:#f8f9fa; border:1px solid #ddd; border-radius:8px; padding:6px; margin-bottom:5px;">
                <div style="flex:1; min-width:0;"><b style="font-size:12px;">${escCek(p.nama)}</b><div style="font-size:10px; color:#888;">Isi nominal (Rp)</div></div>
                <input type="text" inputmode="numeric" id="cekPecN_${i}_${idx}" data-satuan="0" placeholder="0" oninput="formatInputRupiah(event); hitungPecahanCek(${i})" style="width:110px; margin:0; padding:6px; text-align:right;">
                <b id="cekPecSub_${i}_${idx}" style="width:78px; text-align:right; font-size:11px;"></b>
            </div>`;
        }).join('');
        return html + `<div class="flex-between" style="background:#e8f5e9; padding:8px; border-radius:8px;"><b style="font-size:12px;">Total hitungan</b><b id="cekPecTotal_${i}" class="text-green">Rp 0</b></div>
            <button type="button" class="btn-outline" style="margin:6px 0 0; padding:6px; font-size:12px;" onclick="kosongkanPecahanCek(${i})">🧹 Kosongkan hitungan</button>`;
    }

    function togglePecahanCek(i) {
        let el = document.getElementById('cekPec_' + i); if(!el) return;
        el.style.display = el.style.display === 'none' ? 'block' : 'none';
    }

    function ubahLembarCek(i, idx, delta) {
        let inp = document.getElementById('cekPecN_' + i + '_' + idx); if(!inp) return;
        let v = (parseInt(inp.value) || 0) + delta; if(v < 0) v = 0;
        inp.value = v === 0 ? '' : String(v);
        hitungPecahanCek(i);
    }

    function hitungPecahanCek(i) {
        let d = db.dompet[i]; if(!d) return;
        let total = 0, adaIsi = false;
        d.pecahan.forEach((p, idx) => {
            let inp = document.getElementById('cekPecN_' + i + '_' + idx); if(!inp) return;
            let sat = parseInt(inp.dataset.satuan) || 0, sub = 0;
            if(inp.value.trim() !== '') adaIsi = true;
            if(sat > 0) { sub = (parseInt(inp.value) || 0) * sat; let o = document.getElementById('cekPecSub_' + i + '_' + idx); if(o) o.innerText = 'Rp ' + formatRupiah(sub); }
            else { sub = getAngkaMurni(inp.value); }
            total += sub;
        });
        let elTot = document.getElementById('cekPecTotal_' + i); if(elTot) elTot.innerText = 'Rp ' + formatRupiah(total);
        let uang = document.getElementById('cekSaldo_' + i);
        if(uang) { uang.value = adaIsi ? formatRupiah(total) : ''; hitungSelisihCek(); }
    }

    function kosongkanPecahanCek(i) {
        let d = db.dompet[i]; if(!d) return;
        d.pecahan.forEach((p, idx) => { let inp = document.getElementById('cekPecN_' + i + '_' + idx); if(inp) inp.value = ''; let o = document.getElementById('cekPecSub_' + i + '_' + idx); if(o && parseInt(inp && inp.dataset.satuan) > 0) o.innerText = 'Rp 0'; });
        hitungPecahanCek(i);
    }

    function tanggalMundurCek(hari) {
        let d = new Date(ambilTanggal() + 'T00:00:00');
        d.setDate(d.getDate() - hari);
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }
