// ===== voucher.js : Kelola Voucher (beli/ambil stok pakai Dompet, jual lewat Kasir) =====
// Voucher TIDAK pakai kode unik. Yang dicatat cuma stok (jumlah) dan pemakaiannya,
// persis seperti Produk yang pakai stok, hanya saja disimpan terpisah di db.voucher.

function toggleInputMasaAktif() {
    let mode = document.getElementById('voucherMasaAktifMode').value;
    document.getElementById('wadahMasaAktifHari').style.display = mode === 'hari' ? 'block' : 'none';
    document.getElementById('wadahMasaAktifTanggal').style.display = mode === 'tanggal' ? 'block' : 'none';
}

// Info masa aktif buat ditampilkan di kartu voucher / hasil pencarian kasir
function infoMasaAktifVoucher(v) {
    if(!v.tanggalKadaluarsa) return { html: '', expired: false };
    let hariIni = ambilTanggal();
    let expired = v.tanggalKadaluarsa < hariIni;
    let selisihHari = Math.floor((new Date(v.tanggalKadaluarsa) - new Date(hariIni)) / (1000 * 60 * 60 * 24));
    let html;
    if(expired) html = `<div class="text-small" style="color:#dc3545; font-weight:bold; margin-top:4px;">❌ Kadaluarsa: ${formatTanggalIndo(v.tanggalKadaluarsa)}</div>`;
    else if(selisihHari <= 3) html = `<div class="text-small" style="color:#d68910; font-weight:bold; margin-top:4px;">⚠️ Akan kadaluarsa: ${formatTanggalIndo(v.tanggalKadaluarsa)} (${selisihHari} hari lagi)</div>`;
    else html = `<div class="text-small" style="color:#28a745; margin-top:4px;">⏰ Berlaku s/d: ${formatTanggalIndo(v.tanggalKadaluarsa)}</div>`;
    return { html, expired };
}

function renderDaftarVoucher() {
    let container = document.getElementById('listVoucher');
    if(!container) return; // halaman belum dibuka / belum ada di index.html
    let kw = (document.getElementById('cariVoucherListInput') || {value:''}).value.toLowerCase();
    let data = db.voucher.filter(v => v.nama.toLowerCase().includes(kw));

    if(data.length === 0) {
        container.innerHTML = '<div class="text-small text-center" style="padding:15px; color:gray;">Belum ada voucher. Tambah dulu lewat form di atas.</div>';
        return;
    }

    container.innerHTML = data.map(v => {
        let batas = Number(v.stokMin) || 0;
        let stokWarna = Number(v.stok) === 0 ? '#dc3545' : (batas > 0 && Number(v.stok) <= batas ? '#d68910' : '#28a745');
        let namaDompetModal = (db.dompet.find(d => String(d.id) === String(v.dompetModal)) || {}).nama || '-';
        let namaDompetMasuk = (db.dompet.find(d => String(d.id) === String(v.dompetMasuk)) || {}).nama || '-';
        let infoExp = infoMasaAktifVoucher(v).html;
        return `<div class="list-item" style="background:#fff8f0; border:1px solid #ffe0b2; border-radius:8px; padding:10px; margin-bottom:8px;">
            <div class="flex-between"><b>🎟️ ${v.nama}</b><b style="color:${stokWarna};">Stok: ${Number(v.stok)}</b></div>
            <div class="text-small" style="margin-top:4px; color:#555;">Modal Rp ${formatRupiah(v.modal)} &nbsp;·&nbsp; Jual Rp ${formatRupiah(v.harga)}</div>
            <div class="text-small" style="color:#888;">💼 Modal dari: ${namaDompetModal} &nbsp;·&nbsp; 📥 Masuk ke: ${namaDompetMasuk}</div>
            ${infoExp}
            <div class="flex-between" style="gap:5px; margin-top:8px;">
                <button type="button" class="btn-green" style="width:auto; flex:1; padding:6px; margin:0; font-size:12px;" onclick="ambilVoucher('${v.id}')">➕ Ambil Voucher</button>
                <button type="button" class="btn-outline" style="width:auto; flex:1; padding:6px; margin:0; font-size:12px;" onclick="editVoucher('${v.id}')">✏️ Edit</button>
                <button type="button" class="btn-red" style="width:auto; padding:6px 10px; margin:0; font-size:12px;" onclick="hapusVoucher('${v.id}')">🗑</button>
            </div>
        </div>`;
    }).join('');
}

function eksekusiSimpanVoucher(e) {
    e.preventDefault();
    try {
        let nama = document.getElementById('namaVoucher').value.trim();
        if(!nama) return alert("Isi nama voucher!");
        let m = getAngkaMurni(document.getElementById('voucherHargaModal').value);
        let j = getAngkaMurni(document.getElementById('voucherHargaJual').value);
        let stokMinTxt = (document.getElementById('voucherStokMin') || {value:''}).value.trim();
        let stokMinVal = (stokMinTxt === '' || isNaN(parseInt(stokMinTxt))) ? 0 : parseInt(stokMinTxt);
        let dModal = document.getElementById('voucherDompetModal').value;
        let dMasuk = document.getElementById('voucherDompetMasuk').value;
        let idEdit = document.getElementById('editVoucherId').value;

        let masaAktifMode = document.getElementById('voucherMasaAktifMode').value; // '', 'hari', 'tanggal'
        let masaAktifHariTxt = (document.getElementById('voucherMasaAktifHari') || {value:''}).value.trim();
        let masaAktifHariVal = (masaAktifHariTxt === '' || isNaN(parseInt(masaAktifHariTxt))) ? 0 : parseInt(masaAktifHariTxt);
        let masaAktifTanggalVal = (document.getElementById('voucherMasaAktifTanggal') || {value:''}).value;

        if(idEdit !== "") {
            let v = db.voucher.find(x => String(x.id) === String(idEdit));
            if(v) {
                v.nama = nama; v.modal = m; v.harga = j; v.stokMin = stokMinVal; v.dompetModal = dModal; v.dompetMasuk = dMasuk;
                v.masaAktifMode = masaAktifMode; v.masaAktifHari = masaAktifHariVal; v.masaAktifTanggal = masaAktifTanggalVal;
                if(masaAktifMode === 'tanggal') v.tanggalKadaluarsa = masaAktifTanggalVal || null;
                else if(masaAktifMode === '') v.tanggalKadaluarsa = null;
                // mode 'hari': tanggalKadaluarsa yang sudah ada dibiarkan, baru dihitung ulang pas "Ambil Voucher" berikutnya
            }
        } else {
            // Voucher baru selalu mulai dari stok 0. Stok cuma bisa nambah lewat "Ambil Voucher" (biar dompet ikut kepotong).
            db.voucher.push({
                id: Date.now(), nama: nama, modal: m, harga: j, stok: 0, stokMin: stokMinVal, dompetModal: dModal, dompetMasuk: dMasuk,
                masaAktifMode: masaAktifMode, masaAktifHari: masaAktifHariVal, masaAktifTanggal: masaAktifTanggalVal,
                tanggalKadaluarsa: masaAktifMode === 'tanggal' ? (masaAktifTanggalVal || null) : null
            });
        }
        batalEditVoucher();
        simpanData();
    } catch(err) { alert("Error: " + err.message); }
}

function editVoucher(id) {
    let v = db.voucher.find(x => String(x.id) === String(id));
    if(!v) return;
    document.getElementById('editVoucherId').value = v.id;
    document.getElementById('namaVoucher').value = v.nama;
    document.getElementById('voucherHargaModal').value = formatRupiah(v.modal);
    document.getElementById('voucherHargaJual').value = formatRupiah(v.harga);
    document.getElementById('voucherStokMin').value = v.stokMin ? v.stokMin : '';
    if(v.dompetModal) document.getElementById('voucherDompetModal').value = v.dompetModal;
    if(v.dompetMasuk) document.getElementById('voucherDompetMasuk').value = v.dompetMasuk;
    document.getElementById('voucherMasaAktifMode').value = v.masaAktifMode || '';
    document.getElementById('voucherMasaAktifHari').value = v.masaAktifHari || '';
    document.getElementById('voucherMasaAktifTanggal').value = v.masaAktifTanggal || '';
    toggleInputMasaAktif();
    document.getElementById('judulFormVoucher').innerText = "Edit Voucher";
    document.getElementById('btnSubmitVoucher').innerText = "Simpan Perubahan";
    document.getElementById('btnSubmitVoucher').classList.add('btn-green');
    document.getElementById('btnBatalEditVoucher').style.display = "block";
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function batalEditVoucher() {
    document.getElementById('editVoucherId').value = '';
    document.getElementById('namaVoucher').value = '';
    document.getElementById('voucherHargaModal').value = '';
    document.getElementById('voucherHargaJual').value = '';
    document.getElementById('voucherStokMin').value = '';
    document.getElementById('voucherDompetModal').value = 'none';
    document.getElementById('voucherDompetMasuk').value = 'none';
    document.getElementById('voucherMasaAktifMode').value = '';
    document.getElementById('voucherMasaAktifHari').value = '';
    document.getElementById('voucherMasaAktifTanggal').value = '';
    toggleInputMasaAktif();
    document.getElementById('judulFormVoucher').innerText = "Tambah Voucher Baru";
    document.getElementById('btnSubmitVoucher').innerText = "Tambah Voucher";
    document.getElementById('btnSubmitVoucher').classList.remove('btn-green');
    document.getElementById('btnBatalEditVoucher').style.display = "none";
}

function hapusVoucher(id) {
    if(confirm("Hapus voucher ini? (Riwayat transaksi yang sudah terjual TIDAK ikut terhapus)")) {
        db.voucher = db.voucher.filter(v => String(v.id) !== String(id));
        simpanData();
    }
}

// Ambil/beli voucher baru: stok nambah DAN saldo Dompet Modal otomatis kepotong
function ambilVoucher(id) {
    let v = db.voucher.find(x => String(x.id) === String(id));
    if(!v) return;
    let jawab = prompt(`🎟️ Ambil/Beli Voucher "${v.nama}"\nStok sekarang: ${Number(v.stok)}\n\nMasukkan jumlah voucher yang diambil:`, '');
    if(jawab === null) return;
    let n = parseInt(String(jawab).replace(/\D/g, ''));
    if(!n || n < 1) return alert("Jumlah tidak valid.");

    let totalModal = n * (Number(v.modal) || 0);
    let namaDompet = (db.dompet.find(d => String(d.id) === String(v.dompetModal)) || {}).nama || 'Tanpa Dompet';

    // Hitung masa aktif baru (kalau diset)
    let tglKadaluarsaBaru = v.tanggalKadaluarsa || null;
    if(v.masaAktifMode === 'hari' && Number(v.masaAktifHari) > 0) {
        let d = new Date(ambilTanggal());
        d.setDate(d.getDate() + Number(v.masaAktifHari));
        tglKadaluarsaBaru = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    } else if(v.masaAktifMode === 'tanggal' && v.masaAktifTanggal) {
        tglKadaluarsaBaru = v.masaAktifTanggal;
    }
    let teksMasaAktif = tglKadaluarsaBaru ? `\nMasa aktif s/d: ${formatTanggalIndo(tglKadaluarsaBaru)}` : '';

    if(!confirm(`Ambil ${n} voucher "${v.nama}"\nTotal modal: Rp ${formatRupiah(totalModal)}\nDipotong dari dompet: ${namaDompet}${teksMasaAktif}\n\nLanjutkan?`)) return;

    v.stok = Number(v.stok) + n;
    v.tanggalKadaluarsa = tglKadaluarsaBaru;
    if(v.dompetModal && v.dompetModal !== 'none') {
        let dm = db.dompet.find(x => String(x.id) === String(v.dompetModal));
        if(dm) dm.saldo -= totalModal;
    }
    simpanData();
    alert(`✅ Stok voucher "${v.nama}" sekarang ${v.stok}.`);
}

// ----- Dipanggil dari modal pencarian Kasir (lihat navigasi.js: filterPencarian) -----
function pilihVoucherKasir(id, nama, modal, harga, dModal, dMasuk) {
    document.getElementById('kasirNamaProduk').value = '🎟️ ' + nama;
    document.getElementById('kasirHargaModal').value = formatRupiah(modal);
    document.getElementById('kasirHargaJual').value = formatRupiah(harga);
    if(document.getElementById('kasirVoucherId')) document.getElementById('kasirVoucherId').value = id;
    if(dModal && dModal !== 'none') document.getElementById('kasirDompetModal').value = dModal;
    if(dMasuk && dMasuk !== 'none') document.getElementById('kasirDompetMasuk').value = dMasuk;
    // Voucher bukan produk, jadi jangan sampai ke-create/ke-update ke db.produk
    if(document.getElementById('kasirSimpanProduk')) {
        document.getElementById('kasirSimpanProduk').checked = false;
        document.getElementById('kasirSimpanProduk').disabled = true;
    }
    tutupPencarian();
}
