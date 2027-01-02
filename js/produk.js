// ===== produk.js : Produk, kategori, Sapu Magnet =====


    function renderKategoriSelect() {
        let html = db.kategoriProduk.map(k => `<option value="${k.id}">${k.nama}</option>`).join('');
        document.getElementById('produkKategoriId').innerHTML = html;
        document.getElementById('selectPindahKat').innerHTML = html;
        renderKategoriMasterList();
    }
    function eksekusiTambahKategori(e) {
        e.preventDefault();
        try {
            let val = document.getElementById('namaKategoriBaru').value.trim();
            if(!val) return alert("Nama kategori tidak boleh kosong!");
            db.kategoriProduk.push({ id: 'kat_' + Date.now(), nama: val }); 
            document.getElementById('namaKategoriBaru').value = ''; 
            simpanData(); renderKategoriSelect(); 
        } catch(err) { alert("Error: " + err.message); }
    }
    function hapusKategoriMaster(id) {
        if(id === 'umum') return alert("Kategori Umum tidak bisa dihapus!");
        let dp = db.produk.filter(p => p.kategoriId === id);
        if(dp.length > 0) return alert(`Gagal! Ada ${dp.length} produk di dalam folder ini. Pindahkan atau hapus produknya dulu.`);
        if(confirm("Hapus kategori/folder ini?")) { db.kategoriProduk = db.kategoriProduk.filter(k => k.id !== id); simpanData(); renderKategoriSelect(); }
    }
    function renderKategoriMasterList() {
        let h = document.getElementById('listKategoriMaster');
        if(h) { h.innerHTML = db.kategoriProduk.map(k => `<div class="list-item flex-between" style="background:#f8f9fa; padding:10px; border-radius:6px; border:1px solid #ddd; margin-bottom:5px;"><b>📁 ${k.nama}</b>${k.id !== 'umum' ? `<button type="button" class="btn-red" style="width:auto; padding:4px 8px; margin:0; font-size:11px;" onclick="hapusKategoriMaster('${k.id}')">Hapus</button>` : ''}</div>`).join(''); }
    }
    function toggleKatFolder(id) { document.getElementById('kat-konten-' + id).classList.toggle('active'); }
    
    function bukaModalPindahKategori() {
        let arr = Array.from(document.querySelectorAll('.check-produk:checked')).map(cb => String(cb.value));
        if(arr.length === 0) return alert("Centang produk yang mau dipindah dulu!");
        document.getElementById('modal-pindah-kategori').classList.add('active');
    }
    function tutupModalPindahKategori() { document.getElementById('modal-pindah-kategori').classList.remove('active'); }
    function eksekusiPindahKategoriMassal() {
        let arr = Array.from(document.querySelectorAll('.check-produk:checked')).map(cb => String(cb.value));
        let katTujuan = document.getElementById('selectPindahKat').value;
        db.produk.forEach(p => { if(arr.includes(String(p.id))) p.kategoriId = katTujuan; });
        document.querySelectorAll('.check-produk').forEach(cb => cb.checked = false);
        if(document.getElementById('checkSemuaProduk')) document.getElementById('checkSemuaProduk').checked = false;
        simpanData(); tutupModalPindahKategori(); alert(`${arr.length} produk berhasil dipindahkan!`);
    }

    function eksekusiSapuMagnet() {
        let kata = prompt("🧲 SAPU MAGNET\n\nMasukkan kata kunci untuk disapu dari folder Umum.\n(contoh: dana, pulsa, token):");
        if(!kata || kata.trim() === "") return;
        kata = kata.trim().toLowerCase();
        
        let targetProduk = db.produk.filter(p => p.kategoriId === 'umum' && p.nama.toLowerCase().includes(kata));
        
        if(targetProduk.length === 0) {
            alert(`Sapu meleset! Tidak ada produk di folder "Umum" yang namanya mengandung kata "${kata}".`);
            return;
        }
        
        let namaFolderBaru = "Grup: " + kata.charAt(0).toUpperCase() + kata.slice(1);
        if(confirm(`🔎 Ditemukan ${targetProduk.length} produk dengan kata "${kata}" di folder Umum.\n\nApakah kamu mau memindahkan semua produk itu?`)) {
            
            let folderAda = db.kategoriProduk.find(k => k.nama.toLowerCase() === namaFolderBaru.toLowerCase());
            let katIdBaru = 'kat_' + Date.now();

            if(folderAda) {
                // Interaksi Sapu Magnet: Pilihan Gabung atau Pisah folder jika nama mirip
                let tanyaGabung = confirm(`🗂️ Folder bernama "${namaFolderBaru}" ternyata SUDAH ADA!\n\n• Klik [OK] untuk GABUNGKAN data ke folder lama.\n• Klik [BATAL] untuk PISAHKAN menjadi folder baru (nama otomatis ditandai 'Pisah').`);
                if(tanyaGabung) {
                    katIdBaru = folderAda.id;
                } else {
                    katIdBaru = 'kat_' + Date.now() + '_pisah';
                    db.kategoriProduk.push({ id: katIdBaru, nama: namaFolderBaru + " (Pisah)" });
                }
            } else {
                db.kategoriProduk.push({ id: katIdBaru, nama: namaFolderBaru });
            }
            
            targetProduk.forEach(tp => {
                let pIndex = db.produk.findIndex(p => p.id === tp.id);
                if(pIndex > -1) db.produk[pIndex].kategoriId = katIdBaru;
            });
            
            simpanData();
            renderKategoriSelect();
            alert(`✅ Mantap Bos! ${targetProduk.length} produk berhasil dirapikan.`);
        }
    }

    function renderDaftarProduk() {
        let kw = (document.getElementById('cariProdukListInput') || {}).value || ""; kw = kw.toLowerCase();
        let container = document.getElementById('listProduk'); let html = '';
        db.kategoriProduk.forEach(kat => {
            let prods = db.produk.filter(p => !produkPakaiStok(p) && p.kategoriId === kat.id && (p.nama.toLowerCase().includes(kw) || kat.nama.toLowerCase().includes(kw)));
            if(prods.length > 0) {
                html += `<div class="kat-folder" onclick="toggleKatFolder('${kat.id}')">📁 ${kat.nama} <span style="background:rgba(255,255,255,0.2); padding:2px 8px; border-radius:15px; font-size:11px;">${prods.length} Produk</span></div>`;
                html += `<div id="kat-konten-${kat.id}" class="kat-content ${kw !== '' ? 'active' : ''}">`;
                html += prods.map(p => `<div class="list-item flex-between" style="align-items: flex-start; background:#fff; padding:10px; border-radius:6px; border:1px solid #ddd; margin-bottom:5px;"><div style="display:flex; gap:10px; align-items:flex-start;"><input type="checkbox" class="check-produk" value="${p.id}" style="width:auto; margin-top:4px;" onchange="cekStatusPilihSemua()"><div><b>${p.nama}</b>${p.titipanPemilik ? ` <span style="background:#e0f2fe; color:#075985; font-size:10px; padding:2px 6px; border-radius:10px; font-weight:bold;">🤝 Titipan: ${p.titipanPemilik}</span>` : ''}<br><span class="text-small">Modal: Rp ${formatRupiah(p.modal)} | Jual: Rp ${formatRupiah(p.harga)}</span>${produkPakaiStok(p) ? `<br><span style="font-size:11px; font-weight:bold; padding:2px 7px; border-radius:10px; background:${Number(p.stok) < 0 ? '#f8d7da' : (Number(p.stok) === 0 || (p.stokMin > 0 && Number(p.stok) <= p.stokMin)) ? '#fff3cd' : '#e8f5e9'}; color:${Number(p.stok) < 0 ? '#721c24' : (Number(p.stok) === 0 || (p.stokMin > 0 && Number(p.stok) <= p.stokMin)) ? '#856404' : '#155724'};">📦 Stok: ${Number(p.stok)}${Number(p.stok) < 0 ? ' (MINUS)' : Number(p.stok) === 0 ? ' (HABIS)' : (p.stokMin > 0 && Number(p.stok) <= p.stokMin) ? ' (menipis)' : ''}</span>` : ''}</div></div><div style="display:flex; flex-direction:column; gap:5px;">${produkPakaiStok(p) ? `<button type="button" class="btn-green" style="width:auto; padding:4px 10px; margin:0; font-size:11px;" onclick="tambahStokProduk('${p.id}')">➕ Stok</button>` : ''}<button type="button" class="btn-outline" style="width:auto; padding:4px 10px; margin:0; font-size:11px;" onclick="editProduk('${p.id}')">Edit</button><button type="button" class="btn-red" style="width:auto; padding:4px 10px; margin:0; font-size:11px;" onclick="hapusProduk('${p.id}')">Hapus</button></div></div>`).join('');
                html += `</div>`;
            }
        });
        container.innerHTML = html || '<div class="text-small text-center" style="padding:15px; color:gray;">Produk tidak ditemukan</div>';
    }
    function eksekusiSimpanProduk(e) { 
        e.preventDefault();
        try {
            let nama = document.getElementById('namaProduk').value.trim(); 
            let katId = document.getElementById('produkKategoriId').value; 
            let m = getAngkaMurni(document.getElementById('hargaModal').value); 
            let j = getAngkaMurni(document.getElementById('hargaJual').value); 
            let mr = document.getElementById('modalReseller') ? getAngkaMurni(document.getElementById('modalReseller').value) : m;
            let hr = document.getElementById('hargaReseller') ? getAngkaMurni(document.getElementById('hargaReseller').value) : j;
            if (mr === 0) mr = m; 
            if (hr === 0) hr = j; 
            let dModal = document.getElementById('produkDompetModal').value;
            let dMasuk = document.getElementById('produkDompetMasuk').value;
            let dModalRes = document.getElementById('produkDompetModalReseller') ? document.getElementById('produkDompetModalReseller').value : 'none';
            let dMasukRes = document.getElementById('produkDompetMasukReseller') ? document.getElementById('produkDompetMasukReseller').value : 'none';
            let idEdit = document.getElementById('editProdukId').value; 
            let titipanTxt = (document.getElementById('produkTitipan') || {value:''}).value.trim();
            let titipanSumber = (document.getElementById('produkTitipanSumber') || {value:'Pribadi'}).value;
            let stokTxt = (document.getElementById('produkStok') || {value:''}).value.trim();
            let stokVal = (stokTxt === '' || isNaN(parseInt(stokTxt))) ? null : parseInt(stokTxt);
            let stokMinTxt = (document.getElementById('produkStokMin') || {value:''}).value.trim();
            let stokMinVal = (stokMinTxt === '' || isNaN(parseInt(stokMinTxt))) ? 0 : parseInt(stokMinTxt);
            
            if(!nama) return alert("Isi nama produk!");
            if(idEdit !== "") { 
                let p = db.produk.find(x => String(x.id) === String(idEdit)); 
                if(p) { let stokLama = produkPakaiStok(p) ? Number(p.stok) : null; if(stokVal !== null && stokLama !== null && stokVal !== stokLama) { p.stok = stokVal; catatStok(p, 'koreksi', stokVal - stokLama, 'Diubah di form produk'); } else if(stokVal !== null && stokLama === null) { p.stok = stokVal; catatStok(p, 'awal', stokVal, 'Stok awal'); } p.nama=nama; p.kategoriId=katId; p.modal=m; p.harga=j; p.modalReseller=mr; p.hargaReseller=hr; p.dompetModal=dModal; p.dompetMasuk=dMasuk; p.dompetModalReseller=dModalRes; p.dompetMasukReseller=dMasukRes; p.stok=stokVal; p.stokMin=stokMinVal; p.titipanPemilik=titipanTxt; p.sumber=titipanTxt ? titipanSumber : undefined; } 
            } else { 
                db.produk.push({ id: Date.now(), nama: nama, kategoriId: katId, modal: m, harga: j, modalReseller: mr, hargaReseller: hr, dompetModal: dModal, dompetMasuk: dMasuk, dompetModalReseller: dModalRes, dompetMasukReseller: dMasukRes, jenis: 'Digital', stok: stokVal, stokMin: stokMinVal, titipanPemilik: titipanTxt, sumber: titipanTxt ? titipanSumber : undefined }); if(stokVal !== null) catatStok(db.produk[db.produk.length - 1], 'awal', stokVal, 'Stok awal'); 
            } 
            batalEditProduk(); simpanData(); 
            if(stokVal !== null) alert("📦 Produk yang memakai stok dipindah ke halaman Stok. Kelola barang fisik di sana.");
        } catch(err) { alert("Error: " + err.message); }
    }
    function editProduk(id) { 
        let p = db.produk.find(x => String(x.id) === String(id)); 
        if(p) { 
            document.getElementById('editProdukId').value = p.id; 
            document.getElementById('namaProduk').value = p.nama; 
            document.getElementById('produkKategoriId').value = p.kategoriId || 'umum'; 
            document.getElementById('hargaModal').value = formatRupiah(p.modal); 
            document.getElementById('hargaJual').value = formatRupiah(p.harga); 
            if(document.getElementById('hargaReseller')) document.getElementById('hargaReseller').value = p.hargaReseller ? formatRupiah(p.hargaReseller) : formatRupiah(p.harga);
            if(p.dompetModal) document.getElementById('produkDompetModal').value = p.dompetModal;
            if(p.dompetMasuk) document.getElementById('produkDompetMasuk').value = p.dompetMasuk;
            if(p.dompetModalReseller && document.getElementById('produkDompetModalReseller')) document.getElementById('produkDompetModalReseller').value = p.dompetModalReseller;
            if(p.dompetMasukReseller && document.getElementById('produkDompetMasukReseller')) document.getElementById('produkDompetMasukReseller').value = p.dompetMasukReseller;
            if(document.getElementById('produkStok')) document.getElementById('produkStok').value = produkPakaiStok(p) ? p.stok : '';
            if(document.getElementById('produkStokMin')) document.getElementById('produkStokMin').value = p.stokMin ? p.stokMin : '';
            if(document.getElementById('produkTitipan')) document.getElementById('produkTitipan').value = p.titipanPemilik || '';
            if(document.getElementById('produkTitipanSumber')) document.getElementById('produkTitipanSumber').value = p.sumber === 'PPOB' ? 'PPOB' : 'Pribadi';
            document.getElementById('judulFormProduk').innerText = "Edit Produk"; 
            document.getElementById('btnSubmitProduk').innerText = "Simpan Perubahan"; 
            document.getElementById('btnSubmitProduk').classList.add('btn-green'); 
            document.getElementById('btnBatalEdit').style.display = "block"; 
            window.scrollTo({ top: 0, behavior: 'smooth' }); 
        } 
    }
    function batalEditProduk() { 
        document.getElementById('editProdukId').value = ''; 
        document.getElementById('namaProduk').value = ''; 
        document.getElementById('produkKategoriId').value = 'umum'; 
        document.getElementById('hargaModal').value = ''; 
        document.getElementById('hargaJual').value = ''; 
        if(document.getElementById('hargaReseller')) document.getElementById('hargaReseller').value = '';
        document.getElementById('produkDompetModal').value = 'none';
        document.getElementById('produkDompetMasuk').value = 'none';
        if(document.getElementById('produkDompetModalReseller')) document.getElementById('produkDompetModalReseller').value = 'none';
        if(document.getElementById('produkDompetMasukReseller')) document.getElementById('produkDompetMasukReseller').value = 'none';
        if(document.getElementById('produkStok')) document.getElementById('produkStok').value = '';
        if(document.getElementById('produkStokMin')) document.getElementById('produkStokMin').value = '';
        if(document.getElementById('produkTitipan')) document.getElementById('produkTitipan').value = '';
        if(document.getElementById('produkTitipanSumber')) document.getElementById('produkTitipanSumber').value = 'Pribadi';
        document.getElementById('judulFormProduk').innerText = "Tambah Produk Baru"; 
        document.getElementById('btnSubmitProduk').innerText = "Tambah Produk"; 
        document.getElementById('btnSubmitProduk').classList.remove('btn-green'); 
        document.getElementById('btnBatalEdit').style.display = "none"; 
    }
    function hapusProduk(id) { if(confirm("Hapus produk ini?")) { db.produk = db.produk.filter(p => String(p.id) !== String(id)); simpanData(); } }
    function togglePilihSemuaProduk() { let chk = document.getElementById('checkSemuaProduk').checked; document.querySelectorAll('.check-produk').forEach(cb => cb.checked = chk); }
    function cekStatusPilihSemua() { let cb = document.querySelectorAll('.check-produk'); if(document.getElementById('checkSemuaProduk')) document.getElementById('checkSemuaProduk').checked = (cb.length > 0 && document.querySelectorAll('.check-produk:not(:checked)').length === 0); }
    function hapusProdukTerpilih() { let arr = Array.from(document.querySelectorAll('.check-produk:checked')).map(cb => String(cb.value)); if(arr.length===0) return alert("Pilih minimal 1!"); if(confirm(`Hapus ${arr.length} produk?`)) { db.produk = db.produk.filter(p => !arr.includes(String(p.id))); if(document.getElementById('checkSemuaProduk')) document.getElementById('checkSemuaProduk').checked = false; simpanData(); } }

    // Tambah stok saat kulakan (hanya mengubah jumlah stok, tidak menyentuh dompet)
    function tambahStokProduk(id) {
        let p = db.produk.find(x => String(x.id) === String(id));
        if(!p || !produkPakaiStok(p)) return;
        let jawab = prompt(`Tambah stok "${p.nama}"\nStok sekarang: ${Number(p.stok)}\n\nMasukkan jumlah barang yang baru masuk:`, '');
        if(jawab === null) return;
        let n = parseInt(String(jawab).replace(/\D/g, ''));
        if(!n || n < 1) return alert("Jumlah tidak valid.");
        p.stok = Number(p.stok) + n;
        catatStok(p, 'tambah', n, 'Barang masuk');
        simpanData();
        alert(`✅ Stok "${p.nama}" sekarang ${p.stok}.`);
    }
