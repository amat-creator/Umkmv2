// ===== kasbon.js : Utang, piutang, cicilan, tabungan =====


    function eksekusiTambahUtang(e) {
        e.preventDefault();
        try {
            let nmUtang = document.getElementById('labelUtangPelanggan').innerText.trim();
            if(nmUtang === "" || nmUtang === "Umum / Pelanggan Baru") nmUtang = "Umum";

            let n = getAngkaMurni(document.getElementById('nominalUtang').value);
            let j = document.getElementById('jenisUtang').value;
            let dId = document.getElementById('utangDompetId').value; 
            let ket = document.getElementById('keteranganUtang').value.trim();

            if(n <= 0) return alert("Silakan isi nominal uangnya terlebih dahulu!");
            if(!ket) return alert("Keterangan wajib diisi biar tidak lupa!");

            // Jalur kasbon manual (hanya untuk Piutang): pilihan manual, atau otomatis dari dompet
            let pilihSumberU = (document.getElementById('utangSumber') || {}).value || 'auto';
            let sumberU = (pilihSumberU === 'PPOB' || pilihSumberU === 'Pribadi') ? pilihSumberU : sumberDompet(dId);
            let ex = db.utang.find(u => u.nama === nmUtang && u.jenis === j && u.status !== 'Lunas' && (j !== 'Piutang' || sumberUtang(u) === sumberU));
            // Sistem sekarang merekam keterangan yang kamu ketik, bukan lagi "Pinjaman/Manual"
            let r = { transId: null, tanggal: ambilTanggal(), hari: getNamaHari(ambilTanggal()), produk: ket, nominal: n };
            
            if(ex) { ex.nominal = (Number(ex.nominal) || 0) + n; if(!ex.rincianBarang) ex.rincianBarang=[]; ex.rincianBarang.push(r); } 
            else { db.utang.push({ id: Date.now(), transId: null, jenis: j, nama: nmUtang, namaProduk: "Manual", nominal: n, status: 'Belum Lunas', cicilan: [], rincianBarang: [r], dompetId: dId, sumber: (j === 'Piutang' ? sumberU : undefined) }); }
            
            if(dId && dId !== 'none') {
                let d = db.dompet.find(x => String(x.id) === String(dId));
                if(d) {
                    if(j === 'Piutang') d.saldo -= n; 
                    else if(j === 'Utang') d.saldo += n; 
                }
            }
            
            document.getElementById('nominalUtang').value=''; 
            document.getElementById('utangPelangganId').value=''; 
            document.getElementById('labelUtangPelanggan').innerHTML='<b>Umum / Pelanggan Baru</b>'; 
            simpanData(); alert("Catatan " + j + " berhasil disimpan & saldo disesuaikan!");
        } catch(e) { alert("Error Kasbon: " + e.message); }
    }

    function switchKasbonTab(tab) { kasbonTabAktif = tab; document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active')); document.getElementById('tab-btn-' + tab.toLowerCase()).classList.add('active'); renderKasbonList(); }
    function toggleAccordionUtang(id) { document.getElementById('acc-'+id).classList.toggle('active'); }

    function renderKasbonList() {
        try { renderTitipan(); } catch(e) { console.log('Titipan:', e); }
        // --- Hitung Ringkasan Kasbon & Tabungan Secara Real-Time ---
        let totPiutang = db.utang.filter(u => u.jenis === 'Piutang' && u.status !== 'Lunas' && lolosSumberUtang(u)).reduce((s, u) => s + ((Number(u.nominal)||0) - (Array.isArray(u.cicilan) ? u.cicilan.reduce((a,c) => a+(Number(c.nominal)||0), 0) : 0)), 0);
        let totTabungan = db.utang.filter(u => u.jenis === 'Utang' && u.status !== 'Lunas').reduce((s, u) => s + ((Number(u.nominal)||0) - (Array.isArray(u.cicilan) ? u.cicilan.reduce((a,c) => a+(Number(c.nominal)||0), 0) : 0)), 0);
        
        let elInfoPiutang = document.getElementById('infoTotalPiutangKasbon');
        let elInfoTabungan = document.getElementById('infoTotalTabunganKasbon');
        if (elInfoPiutang) elInfoPiutang.innerText = formatRupiah(totPiutang);
        if (elInfoTabungan) elInfoTabungan.innerText = formatRupiah(totTabungan);
        // -----------------------------------------------------------

        let kw = (document.getElementById('cariKasbonInput') || {}).value || ""; kw = kw.toLowerCase();
        let filterUtang = db.utang.filter(u => {
            // Tabungan (jenis Utang) = uang titipan pelanggan, tidak dipisah jalur.
            // Piutang (kasbon) dan riwayat lunas ikut filter jalur.
            let ikutJalur = (u.jenis === 'Utang') ? true : lolosSumberUtang(u);
            if (kasbonTabAktif === 'Lunas') return u.status === 'Lunas' && ikutJalur && u.nama.toLowerCase().includes(kw);
            return u.status !== 'Lunas' && u.jenis === kasbonTabAktif && ikutJalur && u.nama.toLowerCase().includes(kw);
        });

        // Tombol Tambah khusus Tabungan
        let tombolTambahTab = kasbonTabAktif === 'Utang' ? `<button type="button" class="btn-green" style="margin-bottom:10px;" onclick="bukaModalTambahTabungan()">➕ Buka Tabungan Baru</button> <button type="button" class="btn-blue" style="margin-bottom:10px; color:white;" onclick="bukaModalTransferTabungan()">🔄 Transfer Saldo</button>` : '';

        document.getElementById('listUtang').innerHTML = tombolTambahTab + filterUtang.map(u => {
            let tD = (Array.isArray(u.cicilan) ? u.cicilan : []).reduce((a,c) => a + (Number(c.nominal) || 0), 0);
            let sU = (Number(u.nominal) || 0) - tD;
            
            let tUtangModal = 0; let tUtangJual = 0; let tUtangUntung = 0;
            
            // Menggunakan .slice() terlebih dahulu agar tidak merusak urutan array asli di database
            let hc = u.cicilan&&u.cicilan.length ? u.cicilan.map((c, idx) => ({c, idx})).slice().reverse().map(item => `
                <div class="cicilan-item flex-between" style="border-bottom:1px dashed #eee; padding-bottom:3px; margin-bottom:3px;">
                    <div>
                        <span>${formatTanggalIndo(item.c.tanggal)}</span>
                        ${item.c.keterangan ? `<br><span style="font-size:10px; color:#888;">📝 ${item.c.keterangan}</span>` : ''}
                    </div>
                    <div style="display:flex; align-items:center;">
                        <span class="text-green">+ Rp ${formatRupiah(item.c.nominal)}</span>
                        <button type="button" class="btn-outline" style="padding:2px 6px; font-size:10px; width:auto; margin:0 0 0 5px;" onclick="bukaEditCicilan('${u.id}', ${item.idx})">✏️</button>
                        <button type="button" class="btn-red" style="padding:2px 6px; font-size:10px; width:auto; margin:0 0 0 2px;" onclick="hapusCicilan('${u.id}', ${item.idx})">❌</button>
                    </div>
                </div>`).join('') : '<div class="text-small" style="color:#aaa;">Belum ada cicilan.</div>';
                
            let hr = u.rincianBarang && u.rincianBarang.length ? u.rincianBarang.map((r, idx) => ({r, idx})).slice().reverse().map(item => {
                // Mesin Pencari Modal & Untung dari transaksi asli (jika berasal dari Kasir)
                let modalInfo = 0; let untungInfo = 0;
                if(item.r.transId) {
                    let tx = db.transaksi.find(t => String(t.id) === String(item.r.transId));
                    if(tx) { modalInfo = tx.modal; untungInfo = tx.untung; }
                }

                // Jika bukan dari kasir (manual), kita anggap omset adalah utuh dan tidak ada rekam modal
                let badgeKeuangan = item.r.transId ? `
                    <div class="grid-3" style="text-align:center; gap:5px; margin-top:5px; margin-bottom:5px;">
                        <div style="background:#ffebee; padding:4px; border-radius:4px;"><div style="font-size:9px; color:#666;">Modal</div><b class="text-red" style="font-size:10px;">Rp ${formatRupiah(modalInfo)}</b></div>
                        <div style="background:#eef2f5; padding:4px; border-radius:4px;"><div style="font-size:9px; color:#666;">Jual</div><b class="text-blue" style="font-size:10px;">Rp ${formatRupiah(item.r.nominal)}</b></div>
                        <div style="background:#e8f5e9; padding:4px; border-radius:4px;"><div style="font-size:9px; color:#666;">Untung</div><b class="text-green" style="font-size:10px;">Rp ${formatRupiah(untungInfo)}</b></div>
                    </div>` : `
                    <div style="margin-top:5px; margin-bottom:5px; font-size:10px; color:#666; font-style:italic;">*Catatan Manual (Tanpa rincian modal)</div>`;

                tUtangModal += Number(modalInfo);
                tUtangJual += Number(item.r.nominal);
                tUtangUntung += Number(untungInfo);

                return `
                <div style="font-size:11px; padding:8px 0; border-bottom:1px dashed #ddd;">
                    <div class="flex-between">
                        <div>📅 <b>${formatTanggalIndo(item.r.tanggal)}</b><br><span style="font-size:12px;">🛒 ${item.r.produk}</span></div>
                        <div style="text-align:right;">
                            <b class="text-blue" style="font-size:13px;">Rp ${formatRupiah(item.r.nominal)}</b>
                        </div>
                    </div>
                    ${badgeKeuangan}
                    <div style="display:flex; gap:5px; justify-content:flex-end;">
                        <button type="button" class="btn-outline" style="padding:4px 12px; font-size:10px; width:auto; margin:0;" onclick="bukaEditRincian('${u.id}', ${item.idx})">✏️ Edit</button>
                        <button type="button" class="btn-red" style="padding:4px 12px; font-size:10px; width:auto; margin:0;" onclick="hapusRincian('${u.id}', ${item.idx})">❌ Hapus</button>
                    </div>
                </div>`;
            }).join('') : `<div class="text-small" style="color:#aaa;">Tidak ada rincian tercatat.</div>`;
            
            // Logika UI Pintar: Beda wujud antara Lunas dan Belum Lunas
            let isLunas = u.status === 'Lunas';
            let bgCard = isLunas ? '#f0fdf4' : '#fcfcfc'; // Hijau muda kalau lunas
            let borderCard = isLunas ? '#c3e6cb' : '#ddd';
            let infoSisa = isLunas ? 
                `<span class="text-green" style="font-weight:bold;">🎉 Lunas Sepenuhnya!</span>` : 
                `<span class="${u.jenis==='Piutang'?'text-blue':'text-red'}" style="font-weight:bold;">Sisa Tagihan: Rp ${formatRupiah(sU)}</span>`;
                
            let tombolAksi = isLunas ? 
                `<button type="button" class="btn-outline" style="width:auto; padding:8px 10px; margin:0; font-size:11px; flex:1;" onclick="editPintarKasbon('${u.id}')">✏️ Edit Info</button>
                 <button type="button" class="btn-red" style="width:auto; padding:8px 10px; margin:0; flex:1;" onclick="hapusUtang('${u.id}')">🗑 Hapus Riwayat</button>` 
                : 
                `<button type="button" class="btn-outline" style="width:auto; padding:8px 10px; margin:0; font-size:11px; flex:1;" onclick="editPintarKasbon('${u.id}')">✏️ Edit Info</button>
                 <button type="button" class="btn-warning" style="width:auto; flex:1; padding:8px 10px; margin:0; font-size:11px;" onclick="bukaModalCicilan('${u.id}')">💳 Cicil</button>
                 <button type="button" class="btn-green" style="width:auto; flex:1; padding:8px 10px; margin:0; font-size:11px;" onclick="lunasSekaligus('${u.id}')">✅ Lunas Full</button>
                 <button type="button" class="btn-wa" style="width:auto; padding:8px 10px; margin:0; border-color:#25D366; color:#25D366;" onclick="kirimWATagihan('${u.id}')">📱 WA</button>
                 <button type="button" class="btn-red" style="width:auto; padding:8px 10px; margin:0;" onclick="hapusUtang('${u.id}')">🗑</button>`;

            return `<div class="list-item" style="background:${bgCard}; padding:10px; border-radius:8px; border:1px solid ${borderCard}; margin-bottom:10px;">
                <div class="accordion-header flex-between" style="align-items: flex-start;">
                    <div style="display:flex; gap:10px; align-items:flex-start;">
                        <input type="checkbox" class="check-kasbon" value="${u.id}" style="width:auto; margin-top:4px;" onchange="cekStatusPilihSemuaKasbon(); event.stopPropagation();">
                        <div onclick="toggleAccordionUtang('${u.id}')" style="cursor:pointer;">
                            <b style="font-size:15px;">${u.nama}</b>${(u.jenis==='Piutang' && sumberUtang(u)==='Pribadi') ? ' <span style="background:#fff3cd; color:#856404; font-size:10px; padding:2px 6px; border-radius:10px; font-weight:bold;">💼 Pribadi</span>' : ''}<br>
                            <span class="text-small">Total Tagihan: Rp ${formatRupiah(u.nominal)}</span><br>
                            ${infoSisa}
                        </div>
                    </div>
                    <div onclick="toggleAccordionUtang('${u.id}')" style="cursor:pointer;">
                        <span class="text-small" style="background:${isLunas?'#d4edda':'#eee'}; color:${isLunas?'#155724':'#333'}; padding:5px 10px; border-radius:15px; font-weight:bold;">${u.status} ⬇️</span>
                    </div>
                </div>
                <div id="acc-${u.id}" class="accordion-content">
                    <div class="grid-3" style="text-align:center; gap:5px; margin-bottom:10px;">
                        <div style="background:#ffebee; padding:5px; border-radius:5px;"><div style="font-size:9px; color:#666;">Total Modal</div><b class="text-red" style="font-size:11px;">Rp ${formatRupiah(tUtangModal)}</b></div>
                        <div style="background:#eef2f5; padding:5px; border-radius:5px;"><div style="font-size:9px; color:#666;">Total Belanja</div><b class="text-blue" style="font-size:11px;">Rp ${formatRupiah(tUtangJual)}</b></div>
                        <div style="background:#e8f5e9; padding:5px; border-radius:5px;"><div style="font-size:9px; color:#666;">Untung Bersih</div><b class="text-green" style="font-size:11px;">Rp ${formatRupiah(tUtangUntung)}</b></div>
                    </div>
                    <div style="margin-bottom: 10px;">
                        <b class="text-small text-blue">📝 Rincian Barang:</b>
                        <div style="background:#fff; padding:5px 8px; border-radius:5px; border:1px solid #ddd; margin-top:5px; max-height:150px; overflow-y:auto;">${hr}</div>
                    </div>
                    <div style="margin-bottom: 10px; max-height: 100px; overflow-y: auto;">
                        <b class="text-small">Riwayat Cicilan:</b><br>${hc}
                    </div>
                    <div class="flex-between" style="gap:5px; flex-wrap:wrap; margin-top:10px;">
                        ${tombolAksi}
                    </div>
                </div>
            </div>`;
        }).join('') || '<div class="text-small text-center" style="padding:15px; color: gray;">Kosong / Semua lunas! 🎉</div>';
    }

    function bukaEditRincian(idUtang, idx) {
        let u = db.utang.find(x => String(x.id) === String(idUtang)); if(!u) return;
        let r = u.rincianBarang[idx]; if(!r) return;
        
        if (r.transId) {
            // OTAK PINTAR: Kalau ini jualan dari Kasir, Buka Pop-up Kasir Komplit!
            bukaEditTransaksi(r.transId);
        } else {
            // Kalau ini pinjaman uang manual, buka Pop-up Rincian biasa
            document.getElementById('editRincianUtangId').value = idUtang;
            document.getElementById('editRincianIdx').value = idx;
            document.getElementById('editRincianTgl').value = r.tanggal;
            document.getElementById('editRincianProduk').value = r.produk;
            document.getElementById('editRincianNominal').value = formatRupiah(r.nominal);
            document.getElementById('modal-edit-rincian').classList.add('active');
        }
    }
    function tutupModalRincian() { document.getElementById('modal-edit-rincian').classList.remove('active'); }
    
    function eksekusiSimpanRincian(e) {
        e.preventDefault();
        let idUtang = document.getElementById('editRincianUtangId').value;
        let idx = parseInt(document.getElementById('editRincianIdx').value);
        let u = db.utang.find(x => String(x.id) === String(idUtang)); if(!u) return;
        
        let nomLama = Number(u.rincianBarang[idx].nominal) || 0;
        let nomBaru = getAngkaMurni(document.getElementById('editRincianNominal').value);
        
        u.rincianBarang[idx].tanggal = document.getElementById('editRincianTgl').value;
        u.rincianBarang[idx].hari = getNamaHari(document.getElementById('editRincianTgl').value);
        u.rincianBarang[idx].produk = document.getElementById('editRincianProduk').value;
        u.rincianBarang[idx].nominal = nomBaru;
        
        let selisih = nomBaru - nomLama;
        u.nominal = (Number(u.nominal) || 0) + selisih;
        
        if(u.dompetId && u.dompetId !== 'none') {
            let d = db.dompet.find(x => String(x.id) === String(u.dompetId));
            if(d) {
                if(u.jenis === 'Piutang') d.saldo -= selisih;
                else if(u.jenis === 'Utang') d.saldo += selisih;
            }
        }
        
        let tD = (Array.isArray(u.cicilan) ? u.cicilan : []).reduce((a,c) => a + (Number(c.nominal) || 0), 0);
        if(tD >= u.nominal) { selesaikanUtang(u); } else { u.status = 'Belum Lunas'; }
        
        let transId = u.rincianBarang[idx].transId;
        if(transId) { let t = db.transaksi.find(x => String(x.id) === String(transId)); if(t) { t.total = nomBaru; t.tanggal = u.rincianBarang[idx].tanggal; t.namaProduk = u.rincianBarang[idx].produk; } }
        simpanData(); tutupModalRincian();
    }

    function hapusRincian(idUtang, idx) {
        if(!confirm("Yakin hapus rincian ini? Total utang akan berkurang otomatis.")) return;
        let u = db.utang.find(x => String(x.id) === String(idUtang)); if(!u) return;
        let nomHapus = Number(u.rincianBarang[idx].nominal) || 0;
        let transId = u.rincianBarang[idx].transId;
        
        u.rincianBarang.splice(idx, 1);
        u.nominal = (Number(u.nominal) || 0) - nomHapus;
        
        if(transId) { kembalikanStokByTransId(transId); db.transaksi = db.transaksi.filter(t => String(t.id) !== String(transId)); }
        if(u.rincianBarang.length === 0 && u.nominal <= 0) { db.utang = db.utang.filter(x => String(x.id) !== String(idUtang)); }
        simpanData();
    }

    function selesaikanUtang(u) { 
        u.status = 'Lunas'; 
        
        // 🕒 MESIN WAKTU KASBON: Ganti tanggal ke Hari Pelunasan!
        let tglLunas = ambilTanggal();
        
        if(u.rincianBarang) { 
            u.rincianBarang.forEach(r => { 
                if(r.transId) { 
                    let td = db.transaksi.find(t => String(t.id) === String(r.transId)); 
                    // Kalau sudah 'Piutang (Lunas)', berarti sudah ada entri "Bayar Kasbon" tersendiri
                    // yang mewakili uang masuknya (dibikin pas cicilan). Jangan diubah lagi ke 'Lunas',
                    // supaya transaksi yang sama tidak kehitung 2x di omset/riwayat.
                    if(td && td.status !== 'Piutang (Lunas)') {
                        td.status = 'Lunas'; 
                        td.tanggal = tglLunas; // Ubah tanggal transaksi aslinya
                    }
                } else if(u.jenis === 'Piutang') { 
                    db.transaksi.push({ id: Date.now() + Math.random(), tanggal: tglLunas, namaProduk: r.produk || u.namaProduk || 'Pelunasan Kasbon', jumlah: 1, modal: 0, total: r.nominal, untung: r.nominal, status: 'Lunas', pembeli: u.nama, dompetMasuk: u.dompetId || 'none', sumber: sumberUtang(u) }); 
                } 
            }); 
        } 
    }
    
    function lunasSekaligus(id) { 
        if(confirm("Lunas Full & Masuk Riwayat? Uang akan masuk ke dompet otomatis.")) { 
            let u = db.utang.find(x => String(x.id) === String(id)); if(!u) return; 
            let tD = (Array.isArray(u.cicilan) ? u.cicilan : []).reduce((a,c) => a + (Number(c.nominal) || 0), 0);
            let s = (Number(u.nominal) || 0) - tD; 
            
            if(s > 0) { 
                if(!u.cicilan) u.cicilan=[]; 
                u.cicilan.push({id:Date.now(), tanggal:ambilTanggal(), hari:getNamaHari(ambilTanggal()), nominal:s}); 
                
                // MESIN PEMINDAH UANG OTOMATIS
                if(u.dompetId && u.dompetId !== 'none') {
                    let dk = db.dompet.find(x => String(x.id) === String(u.dompetId));
                    if(dk) {
                        if(u.jenis === 'Piutang') dk.saldo += s; // Uang masuk dr pelanggan
                        else if(u.jenis === 'Utang') dk.saldo -= s; // Kita bayar utang
                    }
                }
            } 
            selesaikanUtang(u); simpanData(); alert("Beres! Saldo dompet telah disesuaikan otomatis."); 
        } 
    }
    
    function hapusUtang(id) { 
        if(confirm("Hapus catatan kasbon ini? Tenang, Modal akan di-REFUND (dikembalikan) ke dompet asal secara otomatis!")) { 
            let u = db.utang.find(x => String(x.id) === String(id));
            if(!u) return;

            // Refund Kasbon Manual
            if(u.dompetId && u.dompetId !== 'none' && (!u.rincianBarang || !u.rincianBarang.some(r => r.transId))) {
                let d = db.dompet.find(x => String(x.id) === String(u.dompetId));
                if(d) {
                    let dibayar = (Array.isArray(u.cicilan) ? u.cicilan : []).reduce((a,c) => a + (Number(c.nominal) || 0), 0);
                    let sisa = (Number(u.nominal) || 0) - dibayar;
                    if(u.jenis === 'Piutang') d.saldo += sisa;
                    else if(u.jenis === 'Utang') d.saldo -= sisa;
                }
            }
            
            // Refund Kasbon yang berasal dari Kasir (Ada transId)
            if(u.rincianBarang) {
                u.rincianBarang.forEach(r => {
                    if(r.transId) {
                        let t = db.transaksi.find(tx => String(tx.id) === String(r.transId));
                        if(t) {
                            // Refund Modal ke Dompet Modal
                            if(t.dompetModal && t.dompetModal !== 'none') {
                                let dm = db.dompet.find(x => String(x.id) === String(t.dompetModal));
                                if(dm) dm.saldo += t.modal;
                            }
                            // Hapus transaksi aslinya dari Riwayat
                            kembalikanStokByTransId(r.transId);
                            db.transaksi = db.transaksi.filter(tx => String(tx.id) !== String(r.transId));
                        }
                    }
                });
            }

            db.utang = db.utang.filter(x => String(x.id) !== String(id)); 
            simpanData(); 
            alert("✅ Berhasil Dihapus & Di-Refund!");
        } 
    }

        let cicilanAlokasiDraft = [];

function bukaModalCicilan(id) {
    let u = db.utang.find(x => String(x.id) === String(id));
    if(!u) return;

    let tD = (Array.isArray(u.cicilan) ? u.cicilan : [])
        .reduce((a,c) => a + (Number(c.nominal) || 0), 0);

    let s = (Number(u.nominal) || 0) - tD;

    cicilanAlokasiDraft = [];

    document.getElementById('cicilanUtangId').value = id;
    document.getElementById('editCicilanId').value = "";

    document.getElementById('cicilanSisaTampil').innerHTML = `
        <div>
            Sisa Tagihan:
            <b class="text-red">Rp ${formatRupiah(s)}</b>
        </div>

        <div style="
            margin-top:5px;
            background:#fff3cd;
            padding:5px;
            border-radius:4px;
            font-size:10px;
        ">
            Diskon Potongan (Opsional):

            <input
                type="text"
                id="cicilanDiskonOtomatis"
                placeholder="0"
                oninput="formatInputRupiah(event)"
                style="
                    margin:0;
                    width:80px;
                    text-align:center;
                "
            >
        </div>
    `;

    document.getElementById('cicilanTgl').value = ambilTanggal();

    document.getElementById('cicilanNominal').value =
        formatRupiah(s);

    if(document.getElementById('cicilanKeterangan')) {
        document.getElementById('cicilanKeterangan').value = "";
    }

    if(document.getElementById('cicilanDompetMasuk')) {
        document.getElementById('cicilanDompetMasuk').value =
            u.dompetId || 'none';
    }

    renderSimulasiCicilan();

    document.getElementById('modal-cicilan').classList.add('active');
}


function renderSimulasiCicilan() {

    let box = document.getElementById('cicilanSimulasi');
    if(!box) return;

    let id = document.getElementById('cicilanUtangId').value;

    let u = db.utang.find(x => String(x.id) === String(id));

    if(!u) {
        box.innerHTML = "";
        return;
    }

    let nominalBayar =
        getAngkaMurni(
            document.getElementById('cicilanNominal').value
        );

    if(nominalBayar <= 0) {
        box.innerHTML = `
            <div class="text-small">
                Masukkan nominal pembayaran untuk melihat simulasi.
            </div>
        `;
        return;
    }

    let rincian = Array.isArray(u.rincianBarang)
        ? u.rincianBarang
        : [];

    if(rincian.length === 0) {
        box.innerHTML = `
            <div style="
                font-size:11px;
                color:#856404;
                background:#fff3cd;
                padding:8px;
                border-radius:6px;
            ">
                ℹ️ Kasbon ini tidak memiliki rincian produk.
                Uang akan dicatat sebagai Dana Cicilan Pelanggan.
            </div>
        `;
        return;
    }

    let totalDipilih = cicilanAlokasiDraft.reduce(
        (a, x) => a + (Number(x.nominal) || 0),
        0
    );

    let sisaUang = Math.max(
        0,
        nominalBayar - totalDipilih
    );

    let html = `
        <div style="
            font-size:11px;
            font-weight:bold;
            color:#334155;
            margin-bottom:6px;
        ">
            🎯 Simulasi Pelunasan Produk
        </div>

        <div style="
            font-size:10px;
            color:#718096;
            margin-bottom:8px;
        ">
            Pilih produk mana yang mau langsung dilunaskan.
            Sisa uang tetap menjadi Dana Cicilan Pelanggan.
        </div>
    `;

    rincian.forEach((r, idx) => {

        let harga = Number(r.nominal) || 0;
        let sudahDibayar = Number(r.dibayar) || 0;
        let sisaProduk = Math.max(
            0,
            harga - sudahDibayar
        );

        let dipilih = cicilanAlokasiDraft.find(
            x => Number(x.idx) === idx
        );

        let sudahLunas =
            sisaProduk <= 0;

        let bisaDipilih =
            !sudahLunas &&
            !dipilih &&
            sisaProduk <= sisaUang;

        let bg = sudahLunas
            ? '#e8f5e9'
            : dipilih
                ? '#dbeafe'
                : '#fff';

        let tombol = '';

        if(sudahLunas) {

            tombol = `
                <span style="
                    color:#15803d;
                    font-size:10px;
                    font-weight:bold;
                ">
                    ✅ LUNAS
                </span>
            `;

        } else if(dipilih) {

            tombol = `
                <button
                    type="button"
                    class="btn-outline"
                    style="
                        width:auto;
                        padding:4px 7px;
                        margin:0;
                        font-size:9px;
                    "
                    onclick="pilihProdukCicilan(${idx})"
                >
                    ↩ Batal
                </button>
            `;

        } else if(bisaDipilih) {

            tombol = `
                <button
                    type="button"
                    class="btn-green"
                    style="
                        width:auto;
                        padding:4px 7px;
                        margin:0;
                        font-size:9px;
                    "
                    onclick="pilihProdukCicilan(${idx})"
                >
                    Lunasi
                </button>
            `;

        } else {

            tombol = `
                <span style="
                    color:#94a3b8;
                    font-size:9px;
                ">
                    Uang kurang
                </span>
            `;
        }

        html += `
            <div style="
                display:flex;
                align-items:center;
                justify-content:space-between;
                gap:5px;
                padding:6px;
                margin-bottom:4px;
                background:${bg};
                border:1px solid #e2e8f0;
                border-radius:6px;
            ">

                <div style="
                    min-width:0;
                    flex:1;
                ">
                    <b style="
                        font-size:10px;
                        display:block;
                        white-space:nowrap;
                        overflow:hidden;
                        text-overflow:ellipsis;
                    ">
                        ${r.produk || 'Produk'}
                    </b>

                    <span style="
                        font-size:9px;
                        color:#64748b;
                    ">
                        Rp ${formatRupiah(sisaProduk)}
                    </span>
                </div>

                <div>
                    ${tombol}
                </div>

            </div>
        `;
    });

    html += `
        <div style="
            margin-top:7px;
            padding:7px;
            background:#f1f5f9;
            border-radius:6px;
            font-size:10px;
        ">
            <div class="flex-between">
                <span>💵 Pembayaran</span>
                <b>Rp ${formatRupiah(nominalBayar)}</b>
            </div>

            <div class="flex-between">
                <span>✅ Produk dilunasi</span>
                <b class="text-green">
                    Rp ${formatRupiah(totalDipilih)}
                </b>
            </div>

            <div class="flex-between" style="margin-top:3px;">
                <span>🟡 Dana Cicilan</span>
                <b style="color:#d68910;">
                    Rp ${formatRupiah(sisaUang)}
                </b>
            </div>
        </div>
    `;

    box.innerHTML = html;
}


function pilihProdukCicilan(idx) {

    let id =
        document.getElementById('cicilanUtangId').value;

    let u =
        db.utang.find(x => String(x.id) === String(id));

    if(!u) return;

    let r =
        Array.isArray(u.rincianBarang)
            ? u.rincianBarang[idx]
            : null;

    if(!r) return;

    let harga = Number(r.nominal) || 0;

    let sudahDibayar =
        Number(r.dibayar) || 0;

    let sisaProduk =
        Math.max(0, harga - sudahDibayar);

    if(sisaProduk <= 0) return;

    let nominalBayar =
        getAngkaMurni(
            document.getElementById('cicilanNominal').value
        );

    let totalDipilih =
        cicilanAlokasiDraft.reduce(
            (a, x) => a + (Number(x.nominal) || 0),
            0
        );

    let posisi =
        cicilanAlokasiDraft.findIndex(
            x => Number(x.idx) === Number(idx)
        );

    // Kalau sudah dipilih → batalkan
    if(posisi > -1) {

        cicilanAlokasiDraft.splice(posisi, 1);

        renderSimulasiCicilan();

        return;
    }

    let uangTersisa =
        nominalBayar - totalDipilih;

    if(sisaProduk > uangTersisa) {

        alert(
            "Uang cicilan belum cukup untuk melunasi produk ini."
        );

        return;
    }

    cicilanAlokasiDraft.push({
        idx: Number(idx),
        nominal: sisaProduk
    });

    renderSimulasiCicilan();
}


function bukaEditCicilan(idUtang, idx) {

    let u =
        db.utang.find(x => String(x.id) === String(idUtang));

    if(!u) return;

    let c = u.cicilan[idx];

    if(!c) return;

    /*
     * Cicilan yang sudah memiliki alokasi produk
     * jangan diedit langsung supaya riwayat produk
     * tidak rusak. Hapus cicilan lalu catat ulang.
     */
    if(Array.isArray(c.alokasi) && c.alokasi.length > 0) {

        alert(
            "Cicilan ini sudah dialokasikan ke produk. " +
            "Untuk mengubahnya, hapus cicilan ini lalu catat ulang."
        );

        return;
    }

    let tD =
        (Array.isArray(u.cicilan) ? u.cicilan : [])
        .reduce(
            (a,x) => a + (Number(x.nominal) || 0),
            0
        );

    let s =
        (Number(u.nominal) || 0)
        - tD
        + Number(c.nominal);

    document.getElementById('cicilanUtangId').value =
        idUtang;

    document.getElementById('editCicilanId').value =
        idx;

    document.getElementById('cicilanSisaTampil').innerHTML =
        "Edit (Max Rp " +
        formatRupiah(s) +
        ")";

    document.getElementById('cicilanTgl').value =
        c.tanggal;

    document.getElementById('cicilanNominal').value =
        formatRupiah(c.nominal);

    if(document.getElementById('cicilanKeterangan')) {
        document.getElementById('cicilanKeterangan').value =
            c.keterangan || "";
    }

    if(document.getElementById('cicilanDompetMasuk')) {
        document.getElementById('cicilanDompetMasuk').value =
            u.dompetId || 'none';
    }

    renderSimulasiCicilan();

    document.getElementById('modal-cicilan').classList.add('active');
}

    function tutupModalCicilan() {
        document.getElementById('modal-cicilan').classList.remove('active');
    }

    function hapusCicilan(idUtang, idx) {

    if(!confirm("Yakin ingin menghapus riwayat cicilan ini?")) {
        return;
    }

    let u =
        db.utang.find(
            x => String(x.id) === String(idUtang)
        );

    if(!u) return;

    let c = u.cicilan[idx];

    if(!c) return;

    /*
     * Kembalikan alokasi produk jika cicilan
     * yang dihapus sebelumnya sudah melunasi produk.
     */
    if(Array.isArray(c.alokasi) && Array.isArray(u.rincianBarang)) {

        c.alokasi.forEach(a => {

            let r = u.rincianBarang[
                Number(a.idx)
            ];

            if(!r) return;

            r.dibayar =
                Math.max(
                    0,
                    (Number(r.dibayar) || 0)
                    - (Number(a.nominal) || 0)
                );

            // Jika transaksi tadi dibuat otomatis
            // untuk riwayat manual, hapus kembali.
            if(a.riwayatId) {

                db.transaksi =
                    db.transaksi.filter(
                        t =>
                            String(t.id) !==
                            String(a.riwayatId)
                    );

            }

            // Kalau transaksi kasir sebelumnya
            // menjadi Lunas, kembalikan ke Piutang.
            if(r.transId && r.dibayar < r.nominal) {

                let td =
                    db.transaksi.find(
                        t =>
                            String(t.id) ===
                            String(r.transId)
                    );

                if(td) {

                    td.status = 'Piutang';

                    // Kembalikan tanggal transaksi asli
                    if(r.tanggal) {
                        td.tanggal = r.tanggal;
                    }
                }
            }
        });
    }

    // Kembalikan uang dari dompet
    if(c && u.dompetId && u.dompetId !== 'none') {

        let dk =
            db.dompet.find(
                x =>
                    String(x.id) ===
                    String(u.dompetId)
            );

        if(dk) {

            if(u.jenis === 'Piutang') {
                dk.saldo -= Number(c.nominal) || 0;
            }

            else if(u.jenis === 'Utang') {
                dk.saldo += Number(c.nominal) || 0;
            }
        }
    }

    u.cicilan.splice(idx, 1);

    let tD =
        u.cicilan.reduce(
            (a,x) =>
                a + (Number(x.nominal) || 0),
            0
        );

    if(tD < (Number(u.nominal) || 0)) {
        u.status = 'Belum Lunas';
    }

    simpanData();
}


function eksekusiSimpanCicilan(e) {

    e.preventDefault();

    try {

        let idUtang =
            document.getElementById(
                'cicilanUtangId'
            ).value;

        let idEdit =
            document.getElementById(
                'editCicilanId'
            ).value;

        let u =
            db.utang.find(
                x =>
                    String(x.id) ===
                    String(idUtang)
            );

        if(!u) return;

        let nom =
            getAngkaMurni(
                document.getElementById(
                    'cicilanNominal'
                ).value
            );

        let diskon =
            document.getElementById(
                'cicilanDiskonOtomatis'
            )
            ? getAngkaMurni(
                document.getElementById(
                    'cicilanDiskonOtomatis'
                ).value
            )
            : 0;

        let tgl =
            document.getElementById(
                'cicilanTgl'
            ).value;

        let dMasuk =
            document.getElementById(
                'cicilanDompetMasuk'
            ).value;

        let ket =
            document.getElementById(
                'cicilanKeterangan'
            )
            ? document.getElementById(
                'cicilanKeterangan'
            ).value.trim()
            : "";

        if(nom <= 0 && diskon <= 0) {
            return alert(
                "Isi nominal bayar atau diskon!"
            );
        }

        if(!Array.isArray(u.cicilan)) {
            u.cicilan = [];
        }

        /*
         * MODE EDIT LAMA
         * ----------------
         * Cicilan lama yang belum mempunyai
         * alokasi produk tetap bisa diedit.
         */
        if(idEdit !== "") {

            let idx =
                parseInt(idEdit);

            if(!u.cicilan[idx]) {
                return alert(
                    "Data cicilan tidak ditemukan."
                );
            }

            if(
                Array.isArray(
                    u.cicilan[idx].alokasi
                ) &&
                u.cicilan[idx].alokasi.length > 0
            ) {
                return alert(
                    "Cicilan yang sudah dialokasikan " +
                    "ke produk tidak bisa diedit langsung. " +
                    "Hapus lalu catat ulang."
                );
            }

            u.cicilan[idx].nominal = nom;
            u.cicilan[idx].tanggal = tgl;
            u.cicilan[idx].keterangan = ket;

        } else {

            /*
             * MODE CICILAN BARU
             */
            let alokasiBaru = [];

            if(
                nom > 0 &&
                Array.isArray(
                    cicilanAlokasiDraft
                ) &&
                cicilanAlokasiDraft.length > 0 &&
                Array.isArray(u.rincianBarang)
            ) {

                cicilanAlokasiDraft.forEach(a => {

                    let r =
                        u.rincianBarang[
                            Number(a.idx)
                        ];

                    if(!r) return;

                    let nominalAlokasi =
                        Number(a.nominal) || 0;

                    if(nominalAlokasi <= 0) {
                        return;
                    }

                    r.dibayar =
                        Math.min(
                            Number(r.nominal) || 0,
                            (Number(r.dibayar) || 0)
                            + nominalAlokasi
                        );

                    let riwayatId = null;

                    /*
                     * Produk dari Kasir:
                     * ubah transaksi asli menjadi Lunas.
                     */
                    if(r.transId) {
                        let td = db.transaksi.find(t => String(t.id) === String(r.transId));
                        if(td && r.dibayar >= (Number(r.nominal) || 0)) {
                            // Hitung modal asli secara proporsional supaya TIDAK hilang dari laporan Untung
                            let modalAsliTx = Number(td.modal) || 0;
                            let hargaItem = Number(r.nominal) || 0;
                            let modalBagian = hargaItem > 0 ? Math.round(modalAsliTx * (nominalAlokasi / hargaItem)) : 0;
                            let untungBagian = nominalAlokasi - modalBagian;
                            // Biarkan transaksi asli berstatus Piutang agar jadi histori, buat baris Lunas baru untuk masuk ke omset hari pembayaran
                            td.status = 'Piutang (Lunas)'; 
                            db.transaksi.push({
                                id: Date.now() + Math.random(),
                                tanggal: tgl,
                                namaProduk: "Bayar Kasbon: " + (r.produk || td.namaProduk),
                                jumlah: 1,
                                modal: modalBagian, 
                                total: nominalAlokasi,
                                untung: untungBagian, 
                                status: 'Lunas',
                                pembeli: u.nama,
                                dompetMasuk: dMasuk || 'none',
                                sumber: sumberTrans(td)
                            });
                        }
                    }

                    /*
                     * Kalau rincian manual tanpa transId,
                     * buat catatan Riwayat Lunas.
                     */
                    else if(
                        u.jenis === 'Piutang' &&
                        r.dibayar >=
                        (Number(r.nominal) || 0)
                    ) {

                        riwayatId =
                            Date.now() +
                            Math.random();

                        db.transaksi.push({
                            id: riwayatId,
                            tanggal: tgl,
                            namaProduk:
                                r.produk ||
                                u.namaProduk ||
                                'Pelunasan Kasbon',
                            jumlah: 1,
                            modal: 0,
                            total: r.nominal,
                            untung: r.nominal,
                            status: 'Lunas',
                            pembeli: u.nama,
                            dompetMasuk:
                                u.dompetId ||
                                'none',
                            sumber: sumberUtang(u)
                        });
                    }

                    alokasiBaru.push({
                        idx: Number(a.idx),
                        nominal: nominalAlokasi,
                        riwayatId: riwayatId
                    });
                });
            }

            /*
             * Simpan cicilan.
             *
             * alokasi = bagian uang yang benar-benar
             * dipakai untuk melunasi produk.
             *
             * Sisa nominal yang tidak ada di alokasi
             * otomatis menjadi Dana Cicilan Pelanggan.
             */
            if(nom > 0) {

                u.cicilan.push({
                    id: Date.now(),
                    tanggal: tgl,
                    hari: getNamaHari(tgl),
                    nominal: nom,
                    keterangan: ket,
                    alokasi: alokasiBaru
                });
            }

            /*
             * Diskon tetap bekerja seperti sistem lama.
             */
            if(diskon > 0) {

                u.cicilan.push({
                    id: Date.now() + 1,
                    tanggal: tgl,
                    hari: getNamaHari(tgl),
                    nominal: diskon,
                    keterangan:
                        "Diskon/Potongan: " +
                        ket,
                    alokasi: []
                });
            }
        }

        /*
         * Pisahkan dulu porsi Biaya Admin (kalau ada) ke dompet
         * admin yang sudah ditentukan saat transaksi dibuat,
         * supaya tidak ikut nyemplung ke dompet "Uang Masuk".
         */
        let totalAdminDipisah = 0;

        if(
            u.jenis === 'Piutang' &&
            Array.isArray(cicilanAlokasiDraft) &&
            Array.isArray(u.rincianBarang)
        ) {
            cicilanAlokasiDraft.forEach(a => {
                let r = u.rincianBarang[Number(a.idx)];
                if(!r || !r.transId) return;

                let td = db.transaksi.find(t => String(t.id) === String(r.transId));
                if(!td) return;

                let adminTx = Number(td.admin) || 0;
                let dompetAdminTx = td.dompetAdmin;

                if(adminTx > 0 && dompetAdminTx && dompetAdminTx !== 'none') {
                    let da = db.dompet.find(x => String(x.id) === String(dompetAdminTx));
                    if(da) {
                        da.saldo += adminTx;
                        totalAdminDipisah += adminTx;
                    }
                }
            });
        }

        /*
         * Uang benar-benar masuk/keluar dompet.
         */
        if(
            dMasuk !== 'none' &&
            nom > 0
        ) {

            let dk =
                db.dompet.find(
                    x =>
                        String(x.id) ===
                        String(dMasuk)
                );

            if(dk) {

                if(u.jenis === 'Piutang') {
                    dk.saldo += (nom - totalAdminDipisah);
                }

                else if(u.jenis === 'Utang') {
                    dk.saldo -= nom;
                }
            }
        }

        /*
         * Cek apakah seluruh tagihan kasbon
         * sudah benar-benar dibayar.
         */
        let tD =
            u.cicilan.reduce(
                (a,c) =>
                    a + (Number(c.nominal) || 0),
                0
            );

        if(
            tD >=
            (Number(u.nominal) || 0)
        ) {

            selesaikanUtang(u);

        } else {

            u.status = 'Belum Lunas';
        }

        cicilanAlokasiDraft = [];

        simpanData();

        document
            .getElementById(
                'modal-cicilan'
            )
            .classList.remove('active');

        alert(
            "✅ Cicilan berhasil dicatat!\n\n" +
            "Produk yang dipilih sudah diproses sebagai pelunasan.\n" +
            "Sisa pembayaran tetap menjadi Dana Cicilan Pelanggan."
        );

    } catch(err) {

        alert(
            "Error: " +
            err.message
        );
    }
}


    // --- FUNGSI TABUNGAN (Di luar agar tombol tidak mati) ---
    function bukaModalTambahTabungan() { 
        document.getElementById('modal-tambah-tabungan').classList.add('active'); 
    }
    
    function eksekusiBukaTabungan(e) {
        e.preventDefault();
        let idPel = document.getElementById('tabunganPelangganId').value;
        let nama = document.getElementById('labelTabunganPelanggan').innerText.trim();
        let nom = getAngkaMurni(document.getElementById('tabunganAwal').value);
        let dId = document.getElementById('tabunganDompetId').value;
        
        if(!nama || nama === "Pilih Pelanggan" || !dId || nom <= 0) return alert("Pilih nama pelanggan dan isi nominal dengan benar!");

        db.utang.push({ 
            id: Date.now(), 
            transId: null, 
            jenis: 'Utang', // Diperbaiki: Sinkronisasi tipe data agar muncul di tab dan dibaca oleh sistem saldo
            nama: nama, 
            nominal: nom, 
            status: 'Belum Lunas', 
            cicilan: [], 
            rincianBarang: [], 
            dompetId: dId 
        });
        
        let d = db.dompet.find(x => String(x.id) === String(dId));
        if(d) d.saldo += nom;
        
        simpanData();
        document.getElementById('modal-tambah-tabungan').classList.remove('active');
        mainkanSuara('ting');
        alert("Tabungan berhasil dibuka!");
    }

    function bukaModalTransferTabungan() {
        let opsi = db.utang.filter(u => u.jenis === 'Utang' && u.status !== 'Lunas').map(u => {
            let sisa = (Number(u.nominal)||0) - (Array.isArray(u.cicilan) ? u.cicilan.reduce((a,c)=>a+(Number(c.nominal)||0),0) : 0);
            return `<option value="${u.id}" data-sisa="${sisa}">${u.nama} (Rp ${formatRupiah(sisa)})</option>`;
        }).join('');

        if(!opsi) return alert("Belum ada data Tabungan yang aktif untuk ditransfer!");

        document.getElementById('transferTabunganDariId').innerHTML = opsi;
        document.getElementById('transferTabunganKeNama').value = '';
        document.getElementById('labelTransferTabunganKe').innerHTML = '<b>Pilih Pelanggan</b>';
        document.getElementById('transferTabunganNominal').value = '';
        document.getElementById('modal-transfer-tabungan').classList.add('active');
        updateInfoSaldoTransferTabungan();
    }

    function updateInfoSaldoTransferTabungan() {
        let el = document.getElementById('transferTabunganDariId');
        let sisa = el && el.selectedOptions[0] ? Number(el.selectedOptions[0].dataset.sisa) || 0 : 0;
        document.getElementById('infoSisaTransferTabungan').innerText = 'Rp ' + formatRupiah(sisa);
    }

    function isiNominalMaxTransferTabungan() {
        let el = document.getElementById('transferTabunganDariId');
        let sisa = el && el.selectedOptions[0] ? Number(el.selectedOptions[0].dataset.sisa) || 0 : 0;
        document.getElementById('transferTabunganNominal').value = formatRupiah(sisa);
    }

    function eksekusiTransferTabungan(e) {
        e.preventDefault();
        let idSumber = document.getElementById('transferTabunganDariId').value;
        let namaTujuan = document.getElementById('transferTabunganKeNama').value.trim();
        let nominal = getAngkaMurni(document.getElementById('transferTabunganNominal').value);

        let sumber = db.utang.find(x => String(x.id) === String(idSumber));
        if(!sumber) return alert("Tabungan sumber tidak ditemukan!");
        if(!namaTujuan) return alert("Pilih pelanggan tujuan dulu!");
        if(sumber.nama === namaTujuan) return alert("Tidak bisa transfer ke diri sendiri!");
        if(nominal <= 0) return alert("Nominal transfer tidak valid!");

        let sisaSumber = (Number(sumber.nominal)||0) - (Array.isArray(sumber.cicilan) ? sumber.cicilan.reduce((a,c)=>a+(Number(c.nominal)||0),0) : 0);
        if(nominal > sisaSumber) return alert(`Saldo ${sumber.nama} cuma Rp ${formatRupiah(sisaSumber)}, tidak cukup untuk transfer segitu!`);

        // Kurangi saldo sumber (TANPA menyentuh dompet fisik, cuma catatan internal)
        if(!Array.isArray(sumber.cicilan)) sumber.cicilan = [];
        sumber.cicilan.push({
            id: Date.now() + Math.random(),
            tanggal: ambilTanggal(),
            hari: getNamaHari(ambilTanggal()),
            nominal: nominal,
            keterangan: "🔄 Transfer Saldo ke " + namaTujuan,
            alokasi: []
        });

        if(sisaSumber - nominal <= 0) {
            selesaikanUtang(sumber);
        } else {
            sumber.status = 'Belum Lunas';
        }

        // Tambah saldo tujuan (buat baru kalau belum ada tabungan aktif)
        let tujuan = db.utang.find(u => u.nama === namaTujuan && u.jenis === 'Utang' && u.status !== 'Lunas');
        let rincianTujuan = { transId: null, tanggal: ambilTanggal(), hari: getNamaHari(ambilTanggal()), produk: "Transfer Saldo dari " + sumber.nama, nominal: nominal };

        if(tujuan) {
            tujuan.nominal = (Number(tujuan.nominal)||0) + nominal;
            if(!Array.isArray(tujuan.rincianBarang)) tujuan.rincianBarang = [];
            tujuan.rincianBarang.push(rincianTujuan);
        } else {
            db.utang.push({
                id: Date.now() + 1,
                transId: null,
                jenis: 'Utang',
                nama: namaTujuan,
                nominal: nominal,
                status: 'Belum Lunas',
                cicilan: [],
                rincianBarang: [rincianTujuan],
                dompetId: 'none'
            });
        }

        simpanData();
        document.getElementById('modal-transfer-tabungan').classList.remove('active');
        alert(`Berhasil transfer Rp ${formatRupiah(nominal)} dari ${sumber.nama} ke ${namaTujuan}!`);
    }

    function tambahUtangOtomatis(t) { 
        let sumT = sumberTrans(t); let existing = db.utang.find(u => u.nama === t.pembeli && u.jenis === 'Piutang' && u.status !== 'Lunas' && sumberUtang(u) === sumT); 
        let rincian = { transId: t.id, tanggal: t.tanggal, hari: getNamaHari(t.tanggal), produk: t.namaProduk, nominal: t.total }; 
        
        if(existing) { 
            existing.nominal += t.total; 
            if(!existing.rincianBarang) existing.rincianBarang=[]; 
            existing.rincianBarang.push(rincian); 
        } else { 
            // Tambahin "dompetId: t.dompetMasuk" biar sistem ingat uangnya harus masuk ke dompet mana saat lunas
            db.utang.push({ id: Date.now() + Math.random(), transId: null, jenis: 'Piutang', nama: t.pembeli, namaProduk: "Multiple", nominal: t.total, status: 'Belum Lunas', cicilan: [], rincianBarang: [rincian], dompetId: t.dompetMasuk || 'none', sumber: sumT }); 
        } 
    }
    function hapusDariUtangOtomatis(transId) { db.utang.forEach(u => { if(u.rincianBarang) { let idx = u.rincianBarang.findIndex(r => String(r.transId) === String(transId)); if(idx > -1) { u.nominal -= u.rincianBarang[idx].nominal; u.rincianBarang.splice(idx, 1); } } }); db.utang = db.utang.filter(u => (u.rincianBarang && u.rincianBarang.length > 0) || u.nominal > 0); }
    function updateUtangOtomatis(t) { db.utang.forEach(u => { if(u.rincianBarang) { let r = u.rincianBarang.find(x => String(x.transId) === String(t.id)); if(r) { u.nominal = (u.nominal - r.nominal) + t.total; r.produk = t.namaProduk; r.nominal = t.total; r.tanggal = t.tanggal; r.hari = getNamaHari(t.tanggal); } } }); }
// ==========================================
    // MESIN EDIT INFO KASBON & REFUND DOMPET
    // ==========================================
    function bukaEditInfoKasbon(id) {
        let u = db.utang.find(x => String(x.id) === String(id)); if(!u) return;
        document.getElementById('editKasbonId').value = id;
        document.getElementById('editKasbonNama').value = u.nama;
        if(document.getElementById('labelEditKasbonPelanggan')) document.getElementById('labelEditKasbonPelanggan').innerHTML = `<b>${u.nama}</b>`;
        
        let dLama = u.dompetId || 'none';
        document.getElementById('editKasbonDompetLama').value = dLama;
        document.getElementById('editKasbonDompet').value = dLama;
        
        document.getElementById('modal-edit-kasbon').classList.add('active');
    }

    function tutupModalEditKasbon() { 
        document.getElementById('modal-edit-kasbon').classList.remove('active'); 
    }

    function eksekusiSimpanInfoKasbon(e) {
        e.preventDefault();
        let id = document.getElementById('editKasbonId').value;
        let u = db.utang.find(x => String(x.id) === String(id)); if(!u) return;
        
        u.nama = document.getElementById('editKasbonNama').value.trim();
        let dompetBaru = document.getElementById('editKasbonDompet').value;
        let dompetLama = document.getElementById('editKasbonDompetLama').value;

        // MESIN REFUND OTOMATIS JIKA DOMPET DIGANTI
        if(dompetBaru !== dompetLama) {
            // 1. Refund (Kembalikan) uang ke dompet lama
            if(dompetLama !== 'none') {
                let dLama = db.dompet.find(x => String(x.id) === String(dompetLama));
                if(dLama) {
                    if(u.jenis === 'Piutang') dLama.saldo += Number(u.nominal); // Uang masuk balik ke dompet
                    else if(u.jenis === 'Utang') dLama.saldo -= Number(u.nominal); // Uang ditarik balik
                }
            }
            
            // 2. Potong ulang uang dari dompet baru
            if(dompetBaru !== 'none') {
                let dBaru = db.dompet.find(x => String(x.id) === String(dompetBaru));
                if(dBaru) {
                    if(u.jenis === 'Piutang') dBaru.saldo -= Number(u.nominal); // Uang keluar ke pelanggan
                    else if(u.jenis === 'Utang') dBaru.saldo += Number(u.nominal); // Uang masuk dr pelanggan
                }
            }
            // Simpan jejak dompet barunya
            u.dompetId = dompetBaru;
        }

        simpanData();
        tutupModalEditKasbon();
        alert("Sip! Info Kasbon dan aliran dompet berhasil diperbarui.");
    }
// ==========================================
    // OTAK PINTAR TOMBOL EDIT KASBON
    // ==========================================
    function editPintarKasbon(id) {
        let u = db.utang.find(x => String(x.id) === String(id));
        if(!u) return;

        // Cek apakah ini utang dari Kasir dan cuma 1 transaksi
        if(u.rincianBarang && u.rincianBarang.length === 1 && u.rincianBarang[0].transId != null) {
            // Langsung lempar buka modal Edit Transaksi Kasir yang super komplit
            bukaEditTransaksi(u.rincianBarang[0].transId);
        } else if (u.rincianBarang && u.rincianBarang.length > 1 && u.rincianBarang[0].transId != null) {
            // Kalau ngasbonnya numpuk beberapa kali transaksi
            alert("Kasbon ini gabungan dari beberapa transaksi Kasir.\n\nSilakan edit satu per satu lewat menu [Riwayat] di Beranda, atau klik icon ✏️ pensil kecil di samping nama barang di atas.");
        } else {
            // Kalau utang/piutang pinjaman uang manual biasa
            bukaEditInfoKasbon(id);
        }
    }
    
function togglePilihSemuaKasbon() { 
        let chk = document.getElementById('checkSemuaKasbon').checked; 
        document.querySelectorAll('.check-kasbon').forEach(cb => cb.checked = chk); 
    }
    
    function cekStatusPilihSemuaKasbon() { 
        let cb = document.querySelectorAll('.check-kasbon'); 
        let wadah = document.getElementById('wadahHapusKasbon');
        wadah.style.display = (cb.length > 0) ? 'flex' : 'none';
        if(document.getElementById('checkSemuaKasbon')) 
            document.getElementById('checkSemuaKasbon').checked = (cb.length > 0 && document.querySelectorAll('.check-kasbon:not(:checked)').length === 0); 
    }
    
   function hapusKasbonTerpilih() { 
        let arr = Array.from(document.querySelectorAll('.check-kasbon:checked')).map(cb => String(cb.value)); 
        if(arr.length === 0) return alert("Pilih minimal 1 data kasbon!"); 
        
        if(confirm(`Yakin ingin menghapus ${arr.length} data kasbon terpilih? (Modal akan otomatis di-refund ke dompet!)`)) { 
            // Kita proses satu per satu dengan memanggil fungsi hapusUtang yang sudah kita miliki
            // Fungsi hapusUtang sudah aman karena mengandung logika refund
            arr.forEach(id => {
                // Kita panggil logika hapus yang sudah ada (tanpa konfirmasi berulang)
                let u = db.utang.find(x => String(x.id) === String(id));
                if(u) {
                    // Logika Refund
                    if(u.dompetId && u.dompetId !== 'none' && (!u.rincianBarang || !u.rincianBarang.some(r => r.transId))) {
                        let d = db.dompet.find(x => String(x.id) === String(u.dompetId));
                        if(d) {
                            let dibayar = (Array.isArray(u.cicilan) ? u.cicilan : []).reduce((a,c) => a + (Number(c.nominal) || 0), 0);
                            let sisa = (Number(u.nominal) || 0) - dibayar;
                            if(u.jenis === 'Piutang') d.saldo += sisa;
                            else if(u.jenis === 'Utang') d.saldo -= sisa;
                        }
                    }
                    if(u.rincianBarang) {
                        u.rincianBarang.forEach(r => {
                            if(r.transId) {
                                let t = db.transaksi.find(tx => String(tx.id) === String(r.transId));
                                if(t) {
                                    if(t.dompetModal && t.dompetModal !== 'none') {
                                        let dm = db.dompet.find(x => String(x.id) === String(t.dompetModal));
                                        if(dm) dm.saldo += t.modal;
                                    }
                                    kembalikanStokByTransId(r.transId);
                                    db.transaksi = db.transaksi.filter(tx => String(tx.id) !== String(r.transId));
                                }
                            }
                        });
                    }
                }
            });

            // Setelah semua proses refund selesai, baru kita filter datanya sekali jalan
            db.utang = db.utang.filter(u => !arr.includes(String(u.id)));
            
            if(document.getElementById('checkSemuaKasbon')) document.getElementById('checkSemuaKasbon').checked = false;
            document.getElementById('wadahHapusKasbon').style.display = 'none';
            simpanData();
            alert("✅ Berhasil dihapus & saldo telah di-refund!");
        } 
    }

    // ==========================================
    // BARANG TITIPAN: utang setoran ke pemilik dihitung dari transaksi (modal) dikurangi setoran
    // ==========================================
    let titipanDaftarNama = [];
    function escTitipan(t) { return String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

    function hitungTitipan() {
        if(!db.setoranTitipan) db.setoranTitipan = [];
        let peta = {};
        let ambil = (nm) => { if(!peta[nm]) peta[nm] = { nama: nm, terjual: 0, wajib: 0, disetor: 0, stok: 0, produk: 0 }; return peta[nm]; };
        db.produk.forEach(p => { if(p.titipanPemilik) { let o = ambil(p.titipanPemilik); o.produk++; if(produkPakaiStok(p)) o.stok += Number(p.stok); } });
        db.transaksi.forEach(t => { if(t.titipanPemilik) { let o = ambil(t.titipanPemilik); o.terjual += Number(t.jumlah) || 0; o.wajib += Number(t.modal) || 0; } });
        db.setoranTitipan.forEach(s => { let o = ambil(s.pemilik); o.disetor += Number(s.nominal) || 0; });
        return Object.values(peta);
    }

    function renderTitipan() {
        let el = document.getElementById('kartuTitipan'); if(!el) return;
        let daftar = hitungTitipan();
        titipanDaftarNama = daftar.map(o => o.nama);
        if(daftar.length === 0) { el.innerHTML = ''; return; }
        let opsiDompet = db.dompet.map(d => `<option value="${d.id}">${escTitipan(d.nama)} (Rp ${formatRupiah(d.saldo)})</option>`).join('');
        let html = `<div class="card" style="margin-top:15px; border:2px solid #7dd3fc;"><h4 style="color:#075985; margin-bottom:8px;">🤝 Barang Titipan Orang Lain</h4>`;
        daftar.forEach((o, i) => {
            let sisa = o.wajib - o.disetor;
            let riwayat = db.setoranTitipan.filter(s => s.pemilik === o.nama).slice().reverse().map(s => `
                <div class="flex-between" style="font-size:11px; border-bottom:1px dashed #ddd; padding:3px 0;">
                    <span>${formatTanggalIndo(s.tanggal)}${s.ket ? ' - ' + escTitipan(s.ket) : ''}</span>
                    <span><b class="text-green">Rp ${formatRupiah(s.nominal)}</b> <button type="button" class="btn-red" style="padding:1px 6px; font-size:10px; width:auto; margin:0;" onclick="hapusSetoranTitipan('${s.id}')">❌</button></span>
                </div>`).join('') || '<div class="text-small" style="color:#aaa;">Belum ada setoran.</div>';
            html += `<div style="background:#f0f9ff; padding:10px; border-radius:8px; margin-bottom:10px;">
                <b style="font-size:15px;">${escTitipan(o.nama)}</b>
                <div class="grid-2" style="margin-top:6px; text-align:center; gap:5px;">
                    <div style="background:#fff; padding:5px; border-radius:5px;"><div style="font-size:9px; color:#666;">Terjual</div><b>${o.terjual} pcs</b></div>
                    <div style="background:#fff; padding:5px; border-radius:5px;"><div style="font-size:9px; color:#666;">Sisa stok titipan</div><b>${o.stok}</b></div>
                    <div style="background:#fff; padding:5px; border-radius:5px;"><div style="font-size:9px; color:#666;">Wajib disetor</div><b>Rp ${formatRupiah(o.wajib)}</b></div>
                    <div style="background:#fff; padding:5px; border-radius:5px;"><div style="font-size:9px; color:#666;">Sudah disetor</div><b class="text-green">Rp ${formatRupiah(o.disetor)}</b></div>
                </div>
                <div style="margin:8px 0; text-align:center;"><span class="${sisa > 0 ? 'text-red' : 'text-green'}" style="font-weight:bold; font-size:14px;">${sisa > 0 ? 'Utang setoran: Rp ' + formatRupiah(sisa) : (sisa < 0 ? 'Kelebihan setor: Rp ' + formatRupiah(-sisa) : '✅ Lunas, tidak ada utang setoran')}</span></div>
                <div style="margin-bottom:8px;">${riwayat}</div>
                <select id="setorDompet_${i}" style="margin-bottom:5px;">${opsiDompet}</select>
                <input type="text" inputmode="numeric" id="setorNominal_${i}" placeholder="Nominal setor (Rp)" value="${sisa > 0 ? formatRupiah(sisa) : ''}" oninput="formatInputRupiah(event)" style="margin-bottom:5px;">
                <button type="button" class="btn-blue" style="margin:0; color:white;" onclick="eksekusiSetorTitipan(${i})">💸 Setor ke ${escTitipan(o.nama)}</button>
            </div>`;
        });
        el.innerHTML = html + '</div>';
    }

    function eksekusiSetorTitipan(i) {
        let nama = titipanDaftarNama[i]; if(!nama) return;
        let dId = document.getElementById('setorDompet_' + i).value;
        let nom = getAngkaMurni(document.getElementById('setorNominal_' + i).value);
        if(nom <= 0) return alert("Isi nominal setoran dulu!");
        let d = db.dompet.find(x => String(x.id) === String(dId));
        if(!d) return alert("Pilih dompet sumber uang setoran!");
        let o = hitungTitipan().find(x => x.nama === nama);
        let sisa = o ? o.wajib - o.disetor : 0;
        if(nom > sisa && !confirm(`Nominal Rp ${formatRupiah(nom)} lebih besar dari utang setoran Rp ${formatRupiah(Math.max(0, sisa))}.\nTetap lanjut?`)) return;
        if((Number(d.saldo) || 0) < nom && !confirm(`Saldo ${d.nama} hanya Rp ${formatRupiah(d.saldo)}. Saldo akan jadi minus. Tetap lanjut?`)) return;
        if(!db.setoranTitipan) db.setoranTitipan = [];
        d.saldo = (Number(d.saldo) || 0) - nom;
        db.setoranTitipan.push({ id: 'stp_' + Date.now() + Math.floor(Math.random()*1000), tanggal: ambilTanggal(), pemilik: nama, nominal: nom, dompetId: d.id, ket: '' });
        simpanData();
        alert(`✅ Setoran Rp ${formatRupiah(nom)} ke ${nama} tercatat. Saldo ${d.nama} dikurangi.`);
    }

    function hapusSetoranTitipan(id) {
        if(!confirm("Hapus catatan setoran ini? Uangnya dikembalikan ke dompet asal.")) return;
        let s = (db.setoranTitipan || []).find(x => String(x.id) === String(id)); if(!s) return;
        let d = db.dompet.find(x => String(x.id) === String(s.dompetId));
        if(d) d.saldo = (Number(d.saldo) || 0) + (Number(s.nominal) || 0);
        db.setoranTitipan = db.setoranTitipan.filter(x => String(x.id) !== String(id));
        simpanData();
    }
