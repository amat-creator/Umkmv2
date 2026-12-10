// ===== pelanggan.js : Kontak, rapor, jadwal isi ulang, WA =====


    function simpanTemplateWA() { db.templateWA.pelanggan = document.getElementById('tplPelanggan').value; db.templateWA.tagihan = document.getElementById('tplTagihan').value; db.templateWA.bos = document.getElementById('tplBos').value; if(document.getElementById('tplPengingat')) { db.templateWA.pengingat = document.getElementById('tplPengingat').value; } simpanData(); alert("Disimpan!"); }
    function resetTemplateWA() { if(confirm("Reset ke awal?")) { db.templateWA = { pelanggan: "Halo kak *[Nama]*,\nTerima kasih sudah order pada [Tgl].\n\n*Rincian Pesanan:*\n[Produk]\n\n*Total Tagihan: Rp [Total]*\nSemoga harinya menyenangkan! 🙏", tagihan: "Halo kak *[Nama]*,\nIzin mengingatkan untuk tagihan kasbonnya ya.\n\n*📝 Rincian Belanja:*\n[Produk]\n-----------------------------------\n*Total Tagihan Awal : Rp [Total]*\n\n*💳 Riwayat Pembayaran:*\n[RiwayatCicilan]\n*(Total Sudah Dibayar : Rp [TotalDibayar])*\n-----------------------------------\n🚨 *SISA TAGIHAN : Rp [Sisa]*\n\nMohon bantuannya untuk pelunasan ya kak, terima kasih! 🙏", bos: "Laporan Masuk Bos! 🚀\nTanggal: [Tgl]\nPelanggan: [Nama]\n\n*Rincian Terjual:*\n[Produk]\n\nModal: Rp [Modal]\nTotal Jual: Rp [Total]\n*Untung Bersih: Rp [Untung]*", pengingat: "Halo kak *[Nama]*, permisi 🙏\nMengingatkan aja nih, paket/produk *[Produk]* kakak perkiraan akan habis dalam waktu dekat (Jatuh tempo: [TglTempo]).\n\nMau sekalian diisi ulang kah kak biar nggak kehabisan? 😊" }; document.getElementById('tplPelanggan').value = db.templateWA.pelanggan; document.getElementById('tplTagihan').value = db.templateWA.tagihan; document.getElementById('tplBos').value = db.templateWA.bos; if(document.getElementById('tplPengingat')) document.getElementById('tplPengingat').value = db.templateWA.pengingat; simpanData(); } }
    function tampilkanPilihanWA(psn) { tempPesanWA = encodeURIComponent(psn); document.getElementById('modal-pilih-wa').classList.add('active'); }
    function tutupModalWA() { document.getElementById('modal-pilih-wa').classList.remove('active'); }
    function eksekusiKirimWA(tp) {
        tutupModalWA();
        // Beri jeda 300ms agar pop-up WA tertutup dulu sebelum browser membuka aplikasi WA (mencegah bug di HP)
        setTimeout(() => {
            let url = `https://api.whatsapp.com/send?text=${tempPesanWA}`;
            // Jika HP-nya Android, tetap gunakan fitur pisah WA Biasa/Bisnis
            if (/Android/i.test(navigator.userAgent)) {
                if (tp === 'biasa') url = `intent://send?text=${tempPesanWA}#Intent;scheme=whatsapp;package=com.whatsapp;end`;
                else if (tp === 'bisnis') url = `intent://send?text=${tempPesanWA}#Intent;scheme=whatsapp;package=com.whatsapp.w4b;end`;
            }
            // Eksekusi buka link
            window.location.href = url;
        }, 300);
    }
    function kirimWABorongan(js) { let arr = Array.from(document.querySelectorAll('.check-transaksi-beranda:checked')).map(cb => String(cb.value)); if (!arr.length) return alert("Centang dulu!"); prosesKirimWA(js, arr); }
    function kirimWABoronganRiwayat(js) { let arr = Array.from(document.querySelectorAll('.check-transaksi-riwayat:checked')).map(cb => String(cb.value)); if (!arr.length) return alert("Centang dulu!"); prosesKirimWA(js, arr); }
    function prosesKirimWA(js, arr) {
        let dt = db.transaksi.filter(t => arr.includes(String(t.id))); let nm = dt[0].pembeli || 'Pelanggan'; let prd = dt.map(t => `- [${formatTanggalIndo(t.tanggal)}] ${t.namaProduk} (Rp ${formatRupiah(t.total)})`).join('\n');
        let tj = dt.reduce((s, t) => s + t.total, 0), tm = dt.reduce((s, t) => s + t.modal, 0), tu = dt.reduce((s, t) => s + t.untung, 0);
        let psn = js==='pelanggan'?db.templateWA.pelanggan:db.templateWA.bos;
        psn = psn.replace(/\[Nama\]/gi, nm).replace(/\[Produk\]/gi, prd).replace(/\[Total\]/gi, formatRupiah(tj)).replace(/\[Modal\]/gi, formatRupiah(tm)).replace(/\[Untung\]/gi, formatRupiah(tu)).replace(/\[Tgl\]/gi, formatTanggalIndo(ambilTanggal()));
        tampilkanPilihanWA(psn);
    }
    
    function kirimWATagihan(id) {
        let u = db.utang.find(x => String(x.id) === String(id)); if(!u) return; 
        let dibayar = (Array.isArray(u.cicilan) ? u.cicilan : []).reduce((a,c) => a + (Number(c.nominal) || 0), 0);
        let sisa = (Number(u.nominal) || 0) - dibayar;
        let prd = u.rincianBarang && u.rincianBarang.length ? u.rincianBarang.map(r => `- [${formatTanggalIndo(r.tanggal)}] ${r.produk} (Rp ${formatRupiah(r.nominal)})`).join('\n') : `- ${u.namaProduk}`;
        let riwayatCicilan = u.cicilan && u.cicilan.length ? u.cicilan.map(c => `✅ ${formatTanggalIndo(c.tanggal)} : Rp ${formatRupiah(c.nominal)}`).join('\n') : `Belum ada pembayaran.`;
        let psn = db.templateWA.tagihan.replace(/\[Nama\]/gi, u.nama).replace(/\[Produk\]/gi, prd).replace(/\[Total\]/gi, formatRupiah(u.nominal)).replace(/\[TotalDibayar\]/gi, formatRupiah(dibayar)).replace(/\[RiwayatCicilan\]/gi, riwayatCicilan).replace(/\[Sisa\]/gi, formatRupiah(sisa)).replace(/\[Tgl\]/gi, formatTanggalIndo(ambilTanggal()));
        tampilkanPilihanWA(psn);
    }

    function tambahBarisInfo(label = '', value = '') { let idWadah = document.getElementById('wadahInfoPelanggan'); let div = document.createElement('div'); div.className = 'info-row grid-2'; div.style.gridTemplateColumns = "1fr 2fr 30px"; div.innerHTML = `<input type="text" class="info-label" placeholder="Cth: PLN/BCA" value="${label}"><input type="text" class="info-value" placeholder="Nomornya..." value="${value}"><button type="button" class="btn-red" style="padding:0; height:38px; width:100%; font-size:16px;" onclick="this.parentElement.remove()">×</button>`; idWadah.appendChild(div); }

    function eksekusiSimpanPelanggan(e) { 
        e.preventDefault();
        try { 
            let idEdit = document.getElementById('editFormPelId').value; 
            let nama = document.getElementById('formPelNama').value.trim(); 
            if(!nama) return alert("Nama pelanggan harus diisi!");
            let baris = document.querySelectorAll('#wadahInfoPelanggan .info-row'); 
            let infoArr = []; 
            baris.forEach(row => { 
                let l = row.querySelector('.info-label').value.trim(); 
                let v = row.querySelector('.info-value').value.trim(); 
                if(l || v) infoArr.push({ label: l || 'Info', value: v }); 
            }); 
            
            let tipePel = document.getElementById('formPelTipe') ? document.getElementById('formPelTipe').value : 'Biasa';
            if(idEdit !== "") { 
                let p = db.pelanggan.find(x => String(x.id) === String(idEdit)); 
                if(p) { 
                    let namaLama = p.nama; // Simpan nama lama sebelum ditimpa
                    p.nama = nama; 
                    p.info = infoArr; 
                    p.tipe = tipePel;
                    
                    // Sinkronisasi: Ubah nama di database transaksi agar Rapor Pelanggan tetap menyatu
                    if (namaLama !== nama) {
                        if (db.transaksi) {
                            db.transaksi.forEach(t => { 
                                if (t.pembeli === namaLama) t.pembeli = nama; 
                            });
                        }
                        if (db.utang) { // Jaga-jaga untuk sinkronisasi di menu Kasbon/Utang (jika ada)
                            db.utang.forEach(u => { 
                                if (u.pembeli === namaLama) u.pembeli = nama; 
                            });
                        }
                    }
                }
            } else { 
                db.pelanggan.push({ id: Date.now(), nama: nama, info: infoArr, tipe: tipePel }); 
            } 
            simpanData(); 
            batalEditPelanggan(); // Fungsi ini sempat gaib, sekarang aman!
        } catch(e) { alert("Error: " + e.message); } 
    }


    // FUNGSI INI SEMPAT HILANG (Buat narik data ke atas)
    function editPelangganList(id) {
        let p = db.pelanggan.find(x => String(x.id) === String(id));
        if(!p) return;
        document.getElementById('editFormPelId').value = p.id;
        document.getElementById('formPelNama').value = p.nama;
        document.getElementById('wadahInfoPelanggan').innerHTML = '';
        (p.info || []).forEach(inf => tambahBarisInfo(inf.label, inf.value));
        
        document.getElementById('judulFormPelanggan').innerText = "✏️ Edit Pelanggan";
        document.getElementById('btnSubmitPelanggan').innerText = "💾 Simpan Perubahan";
        document.getElementById('btnBatalEditPelanggan').style.display = "inline-block";
    }
    
    // FUNGSI INI JUGA SEMPAT HILANG (Buat bersihin form)
    function batalEditPelanggan() {
        document.getElementById('editFormPelId').value = '';
        document.getElementById('formPelNama').value = '';
        document.getElementById('wadahInfoPelanggan').innerHTML = '';
        document.getElementById('judulFormPelanggan').innerText = "Tambah Pelanggan Baru";
        document.getElementById('btnSubmitPelanggan').innerText = "💾 Simpan Kontak";
        document.getElementById('btnBatalEditPelanggan').style.display = "none";
    }

    // FUNGSI INI JUGA SEMPAT HILANG (Buat hapus kontak satuan)
    function hapusPelanggan(id) {
        if(confirm("Yakin ingin menghapus kontak pelanggan ini?")) {
            db.pelanggan = db.pelanggan.filter(p => String(p.id) !== String(id));
            simpanData();
            renderDaftarPelanggan();
        }
    }

   function renderDaftarPelanggan() { 
        let kw = (document.getElementById('cariPelangganInput')||{}).value || ""; kw = kw.toLowerCase(); 
        let pFiltered = db.pelanggan.filter(p => { 
            if(p.nama.toLowerCase().includes(kw)) return true; 
            let okInfo = false; 
            (p.info||[]).forEach(inf => { if(inf.label.toLowerCase().includes(kw) || inf.value.toLowerCase().includes(kw)) okInfo = true; }); 
            return okInfo; 
        }); 
        
        document.getElementById('listPelanggan').innerHTML = pFiltered.map(p => { 
            let infoHtml = (p.info||[]).map(inf => `<div style="display:flex; justify-content:space-between; margin-bottom:5px; border-bottom:1px dashed #eee; padding-bottom:5px;"><span class="badge-info"><b>${inf.label}</b> ${inf.value}</span> <button type="button" class="btn-outline" style="padding:2px 8px; font-size:10px; border-radius:4px; border-color:#28a745; color:#28a745; width:auto; margin:0;" onclick="salinTeks('${inf.value}')">Salin</button></div>`).join(''); 
            
            // [ FITUR 10 ] RINGKASAN HASIL PELANGGAN
            let txPelanggan = db.transaksi.filter(t => t.pembeli === p.nama && t.status === 'Lunas');
            let tJual = txPelanggan.reduce((s,t) => s + t.total, 0);
            let tModal = txPelanggan.reduce((s,t) => s + t.modal, 0);
            let tUntung = txPelanggan.reduce((s,t) => s + t.untung, 0);
            
            let infoKeuangan = `<div class="grid-3" style="text-align:center; gap:5px; margin-top:10px; padding-top:10px; border-top:1px dashed #eee;">
                <div style="background:#ffebee; padding:5px; border-radius:5px;"><div style="font-size:9px; color:#666;">Total Modal</div><b class="text-red" style="font-size:11px;">Rp ${formatRupiah(tModal)}</b></div>
                <div style="background:#eef2f5; padding:5px; border-radius:5px;"><div style="font-size:9px; color:#666;">Total Belanja</div><b class="text-blue" style="font-size:11px;">Rp ${formatRupiah(tJual)}</b></div>
                <div style="background:#e8f5e9; padding:5px; border-radius:5px;"><div style="font-size:9px; color:#666;">Untung Bersih</div><b class="text-green" style="font-size:11px;">Rp ${formatRupiah(tUntung)}</b></div>
            </div>`;

            return `<div class="card" style="padding:10px; margin-bottom:10px; box-shadow:0 1px 3px rgba(0,0,0,0.1);">
                <div class="flex-between" style="margin-bottom:8px; border-bottom:2px solid var(--primary); padding-bottom:5px;">
                    <div style="display:flex; align-items:center;">
                        <input type="checkbox" class="check-pelanggan" value="${p.id}" style="width:auto; margin:0 8px 0 0;" onchange="cekStatusPilihSemuaPelanggan()">
                        <b style="font-size:15px;">${p.tipe === 'Reseller' ? '🤝' : '👤'} ${p.nama}</b>
                    </div>
                    <div style="display:flex; gap:5px;">
                        <button type="button" class="btn-outline" style="padding:2px 8px; font-size:10px; width:auto; margin:0;" onclick="editPelangganList('${p.id}')">Edit</button>
                        <button type="button" class="btn-red" style="padding:2px 8px; font-size:10px; width:auto; margin:0;" onclick="hapusPelanggan('${p.id}')">Hapus</button>
                    </div>
                </div>
                ${infoHtml}
                ${infoKeuangan}
            </div>`; 
        }).join('') || '<div class="text-small text-center" style="padding:10px;">Data tidak ditemukan</div>'; 
 
    }

    function togglePilihSemuaPelanggan() { let chk = document.getElementById('checkSemuaPelanggan').checked; document.querySelectorAll('.check-pelanggan').forEach(cb => cb.checked = chk); }
    function cekStatusPilihSemuaPelanggan() { let cb = document.querySelectorAll('.check-pelanggan'); if(document.getElementById('checkSemuaPelanggan')) document.getElementById('checkSemuaPelanggan').checked = (cb.length > 0 && document.querySelectorAll('.check-pelanggan:not(:checked)').length === 0); }
    function hapusPelangganTerpilih() { 
        let arr = Array.from(document.querySelectorAll('.check-pelanggan:checked')).map(cb => String(cb.value)); 
        if(arr.length === 0) return alert("Pilih minimal 1 kontak untuk dihapus!"); 
        if(confirm(`Yakin ingin menghapus ${arr.length} kontak terpilih?`)) { 
            db.pelanggan = db.pelanggan.filter(p => !arr.includes(String(p.id))); 
            if(document.getElementById('checkSemuaPelanggan')) document.getElementById('checkSemuaPelanggan').checked = false; 
            simpanData(); 
            renderDaftarPelanggan();
        } 
    }
// ==========================================
    // MESIN STRUK MANUAL
    // ==========================================
    // (Fungsi cetak struk manual, preview, config, printer Bluetooth, dsb dipindah ke struk.js)

    
// ==========================================
    // MESIN RAPOR SULTAN PELANGGAN
    // ==========================================
    function toggleFilterRapor() {
        document.getElementById('wadahFilterCustomRapor').style.display = (document.getElementById('periodeRapor').value === 'custom') ? 'block' : 'none';
        renderRaporPelanggan();
    }

    function renderRaporPelanggan() {
        let p = document.getElementById('periodeRapor').value;
        let tH = ambilTanggal(), bI = tH.substring(0, 7);
        let dt = new Date(); dt.setDate(dt.getDate()-7); 
        let tM = `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`;
        
        let customMulai = document.getElementById('tglMulaiRapor').value;
        let customAkhir = document.getElementById('tglAkhirRapor').value;

        // Ambil input Pencarian & mode Urutan
        let kw = (document.getElementById('cariRaporInput') || {}).value || ""; 
        kw = kw.toLowerCase();
        let sortMode = (document.getElementById('sortRaporSelect') || {}).value || "jual_desc";

        let rekap = [];
        
        // Ambil daftar unik pelanggan
        let listNama = [...new Set(db.pelanggan.map(plg => plg.nama))];
        if(!listNama.includes("Umum")) listNama.push("Umum");

        listNama.forEach(namaPlg => {
            // Filter Nama
            if(kw !== "" && !namaPlg.toLowerCase().includes(kw)) return; 

            let jmlTrans = 0; let totModal = 0; let totJual = 0; let totUntung = 0;

            db.transaksi.forEach(t => {
                if(t.pembeli === namaPlg) {
                    let ok = false;
                    if(p === 'semua') ok = true;
                    else if(p === 'bulanIni') ok = t.tanggal.startsWith(bI);
                    else if(p === 'hariIni') ok = t.tanggal === tH;
                    else if(p === 'mingguan') ok = (t.tanggal >= tM && t.tanggal <= tH);
                    else if(p === 'custom') { if(customMulai && customAkhir) ok = (t.tanggal >= customMulai && t.tanggal <= customAkhir); }

                    if(ok) {
                        jmlTrans++;
                        if(t.status === 'Lunas') {
                            totModal += t.modal;
                            totJual += t.total;
                            totUntung += t.untung;
                        }
                    }
                }
            });

            // Cek apakah punya utang/piutang yang belum lunas
            let adaUtang = db.utang.some(u => u.nama === namaPlg && u.status !== 'Lunas');

            // --- SARINGAN GAIB ---
            // Hanya masukkan ke rekap jika ada transaksi ATAU ada utang aktif
            if (jmlTrans > 0 || adaUtang) {
                let listTransDetail = db.transaksi.filter(t => t.pembeli === namaPlg).slice().reverse();
                rekap.push({ nama: namaPlg, qty: jmlTrans, modal: totModal, jual: totJual, untung: totUntung, adaUtang: adaUtang, rincian: listTransDetail });
            }
        });

        // MESIN SORTING PINTAR
        rekap.sort((a, b) => {
            if(sortMode === 'jual_desc') return b.jual - a.jual;
            if(sortMode === 'jual_asc') return a.jual - b.jual;
            if(sortMode === 'untung_desc') return b.untung - a.untung;
            if(sortMode === 'untung_asc') return a.untung - b.untung;
            if(sortMode === 'trans_desc') return b.qty - a.qty;
            if(sortMode === 'trans_asc') return a.qty - b.qty;
            if(sortMode === 'modal_desc') return b.modal - a.modal;
            if(sortMode === 'modal_asc') return a.modal - b.modal;
            return b.jual - a.jual;
        });

        // Fungsi Penarik Data Rapor HTML
        let renderList = (arr, indexOffset) => arr.map((r, idx) => {
            let actualIndex = indexOffset + idx;
            let dataPel = db.pelanggan.find(p => p.nama === r.nama);
            let icon = (dataPel && dataPel.tipe === 'Reseller') ? "🤝" : "👤";
            
            if(sortMode === 'jual_desc' && r.jual > 0) {
                if(idx === 0) icon = "🥇"; else if(idx === 1) icon = "🥈"; else if(idx === 2) icon = "🥉";
            }
            
            let styleBg = r.qty === 0 ? "background: #fffafa; border-color:#ffcdd2;" : "background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,0.1); border-color:var(--primary);";
            let teksUtang = (r.adaUtang && r.qty === 0) ? `<span style="font-size:10px; color:#dc3545; font-weight:bold;">⚠️ Punya Kasbon</span>` : '';

            let rincianHtml = r.rincian && r.rincian.length > 0 ? r.rincian.map(rt => `
                <div style="display:flex; justify-content:space-between; font-size:11px; padding:5px 0; border-bottom:1px dashed #eee;">
                    <div>📅 ${formatTanggalIndo(rt.tanggal)}<br><b>${rt.namaProduk}</b> (x${rt.jumlah})</div>
                    <div style="text-align:right;"><span class="${rt.status==='Lunas'?'text-green':'text-red'}">${rt.status}</span><br><b>Rp ${formatRupiah(rt.total)}</b></div>
                </div>
            `).join('') : '<div class="text-small" style="padding:5px;">Tidak ada histori transaksi.</div>';

            return `
            <div class="list-item" style="border:1px solid #ddd; padding:12px; border-radius:8px; margin-bottom:10px; ${styleBg}">
                <div class="flex-between" style="border-bottom:1px dashed #ccc; padding-bottom:8px; margin-bottom:8px; cursor:pointer;" onclick="document.getElementById('histori-rapor-${actualIndex}').classList.toggle('active')">
                    <div>
                        <b style="font-size:15px; color: ${r.qty > 0 ? 'var(--primary)' : '#555'};">${icon} ${r.nama}</b><br>
                        ${teksUtang}
                    </div>
                    <div style="text-align:right;">
                        <span class="badge-info" style="margin:0; background:${r.qty > 0 ? '#e8f4fd' : '#f8d7da'}; color:${r.qty > 0 ? '#333' : '#721c24'};">🛒 ${r.qty}x Transaksi ⬇️</span>
                    </div>
                </div>
                <div id="histori-rapor-${actualIndex}" class="accordion-content" style="margin-bottom:10px; max-height:150px; overflow-y:auto;">
                    ${rincianHtml}
                </div>
                <div class="grid-3" style="text-align:center; gap:5px;">
                    <div style="background:#ffebee; padding:5px; border-radius:5px;">
                        <div style="font-size:10px; color:#666;">Modal</div>
                        <b class="text-red" style="font-size:12px;">Rp ${formatRupiah(r.modal)}</b>
                    </div>
                    <div style="background:#eef2f5; padding:5px; border-radius:5px;">
                        <div style="font-size:10px; color:#666;">Omset (Jual)</div>
                        <b class="text-blue" style="font-size:12px;">Rp ${formatRupiah(r.jual)}</b>
                    </div>
                    <div style="background:#e8f5e9; padding:5px; border-radius:5px;">
                        <div style="font-size:10px; color:#666;">Untung</div>
                        <b class="text-green" style="font-size:12px;">Rp ${formatRupiah(r.untung)}</b>
                    </div>
                </div>
            </div>`;
        }).join('');

        // Pemisahan Klasemen
        let rekapBiasa = rekap.filter(r => { let p = db.pelanggan.find(x => x.nama === r.nama); return !p || (p.tipe !== 'Reseller' && p.tipe !== 'Keluarga'); });
        let rekapReseller = rekap.filter(r => { let p = db.pelanggan.find(x => x.nama === r.nama); return p && p.tipe === 'Reseller'; });
        let rekapKeluarga = rekap.filter(r => { let p = db.pelanggan.find(x => x.nama === r.nama); return p && p.tipe === 'Keluarga'; });
        
        let finalHtml = "";
        if(rekapBiasa.length > 0) {
            finalHtml += `<h5 style="margin: 10px 0 10px 0; padding-bottom: 5px; border-bottom: 2px solid #ddd; color:var(--primary);">🏆 Top Pelanggan Perorangan</h5>`;
            finalHtml += renderList(rekapBiasa, 0);
        }
        if(rekapKeluarga.length > 0) {
            finalHtml += `<h5 style="margin: 20px 0 10px 0; padding-bottom: 5px; border-bottom: 2px solid #28a745; color: #155724;">👨‍👩‍👧‍👦 Pengeluaran Anggota Keluarga</h5>`;
            finalHtml += renderList(rekapKeluarga, 1000); 
        }
        if(rekapReseller.length > 0) {
            finalHtml += `<h5 style="margin: 20px 0 10px 0; padding-bottom: 5px; border-bottom: 2px solid #ffc107; color: #856404;">🤝 Top Mitra Reseller</h5>`;
            finalHtml += renderList(rekapReseller, 2000); 
        }

        document.getElementById('listRaporPelanggan').innerHTML = finalHtml || '<div class="text-small text-center" style="padding:15px; color:gray;">Tidak ada pelanggan dengan transaksi atau kasbon.</div>';
    }

    // ==========================================
    // MESIN JADWAL ISI ULANG (LANGGANAN)
    // ==========================================
    let tabJadwalAktif = 'semua';
    function switchJadwalTab(tab) {
        tabJadwalAktif = tab;
        document.querySelectorAll('#sub-jadwal .tab-btn').forEach(btn => btn.classList.remove('active'));
        document.getElementById('tab-jadwal-' + tab).classList.add('active');
        renderJadwalList();
    }

    function renderJadwalList() {
        let wadah = document.getElementById('listJadwal');
        if(!wadah) return;
        if(!db.jadwal || db.jadwal.length === 0) {
            wadah.innerHTML = '<div class="text-small text-center" style="padding:20px; color:gray;">Belum ada jadwal tersimpan. Atur di menu Kasir saat mencatat transaksi.</div>';
            return;
        }

        let hariIniStr = ambilTanggal();
        let hariIniDate = new Date(hariIniStr);
        let h3Date = new Date(hariIniDate);
        h3Date.setDate(h3Date.getDate() + 3);

        let dataTampil = db.jadwal.filter(j => {
            let tempoDate = new Date(j.tglJatuhTempo);
            if (tabJadwalAktif === 'semua') return true;
            if (tabJadwalAktif === 'h3') return tempoDate >= hariIniDate && tempoDate <= h3Date;
            if (tabJadwalAktif === 'lewat') return tempoDate < hariIniDate;
            return true;
        }).sort((a, b) => new Date(a.tglJatuhTempo) - new Date(b.tglJatuhTempo));

        if (dataTampil.length === 0) {
            wadah.innerHTML = '<div class="text-small text-center" style="padding:20px; color:gray;">Tidak ada jadwal di kategori ini.</div>';
            return;
        }

        wadah.innerHTML = dataTampil.map(j => {
            let tglT = new Date(j.tglJatuhTempo);
            let selisihHari = Math.ceil((tglT - hariIniDate) / (1000 * 60 * 60 * 24));
            
            let statusWarna = '#333';
            let statusTeks = '';
            let persentase = 100;
            
            if(j.siklus > 0) {
                persentase = Math.max(0, Math.min(100, (selisihHari / j.siklus) * 100));
            }
            
            if(selisihHari < 0) { statusWarna = '#dc3545'; statusTeks = `Terlewat ${Math.abs(selisihHari)} hari`; persentase = 0; }
            else if(selisihHari === 0) { statusWarna = '#ffc107'; statusTeks = 'Hari ini habis!'; persentase = 5; }
            else if(selisihHari <= 3) { statusWarna = '#17a2b8'; statusTeks = `Sisa ${selisihHari} hari lagi`; }
            else { statusWarna = '#28a745'; statusTeks = `${selisihHari} Hari lagi`; }

            let infoId = j.targetId ? `<div style="font-size:11px; margin-top:3px; color:#555;">📱 ID/No: <b>${j.targetId}</b> <i class="fas fa-copy" style="cursor:pointer; color:var(--primary); padding-left:5px;" onclick="salinTeks('${j.targetId}')"></i></div>` : '';
            let infoLastWA = j.lastWA ? `<div style="font-size:9px; color:#888; margin-top:2px;">Terakhir di-WA: ${formatTanggalIndo(j.lastWA)}</div>` : `<div style="font-size:9px; color:#888; margin-top:2px;">Belum pernah di-WA</div>`;

            return `
            <div class="list-item" style="border-left: 4px solid ${statusWarna}; background: #fff; padding: 12px; margin-bottom: 12px; border-radius: 6px; box-shadow: 0 2px 5px rgba(0,0,0,0.08);">
                <div class="flex-between" style="margin-bottom:5px;">
                    <div>
                        <b style="font-size:14px;">${j.pembeli}</b>
                    </div>
                    <div style="text-align:right;">
                        <span style="font-size:10px; background:#f8f9fa; padding:2px 6px; border-radius:4px; border:1px solid #ddd;">Siklus: ${j.siklus} Hari</span>
                    </div>
                </div>
                
                <div style="margin-bottom:8px; border-bottom:1px dashed #eee; padding-bottom:8px;">
                    <span class="text-small" style="color:var(--primary); font-weight:bold;">${j.produk}</span>
                    ${infoId}
                </div>

                <!-- PROGRESS BAR HITUNG MUNDUR -->
                <div style="width:100%; background:#eef2f5; height:6px; border-radius:3px; margin-bottom:8px; overflow:hidden;">
                    <div style="width:${persentase}%; background:${statusWarna}; height:100%; transition: width 0.5s ease;"></div>
                </div>
                
                <div class="flex-between" style="align-items:flex-end;">
                    <div>
                        <div style="font-size:11px; font-weight:bold; color:${statusWarna};">Tempo: ${formatTanggalIndo(j.tglJatuhTempo)} (${statusTeks})</div>
                        ${infoLastWA}
                    </div>
                    <div style="display:flex; gap:5px; flex-wrap:wrap; justify-content:flex-end; max-width: 150px;">
                        <button type="button" class="btn-green" style="width:auto; padding:5px 8px; margin:0; font-size:10px;" onclick="perpanjangJadwal('${j.id}')" title="Perpanjang Cepat">🔄 Renew</button>
                        <button type="button" class="btn-wa" style="width:auto; padding:5px 8px; margin:0; font-size:10px; border-color:#25D366; color:#25D366;" onclick="kirimWAPengingat('${j.id}')">📱 WA</button>
                        <button type="button" class="btn-red" style="width:auto; padding:5px 8px; margin:0; font-size:10px;" onclick="hapusJadwal('${j.id}')">🗑</button>
                    </div>
                </div>
            </div>`;
        }).join('');
    }

    function hapusJadwal(id) {
        if(confirm("Hapus jadwal pengingat ini?")) {
            db.jadwal = db.jadwal.filter(j => String(j.id) !== String(id));
            simpanData();
            renderJadwalList();
        }
    }

    function perpanjangJadwal(id) {
        let j = db.jadwal.find(x => String(x.id) === String(id));
        if(!j) return;
        
        let tambahHari = j.siklus > 0 ? j.siklus : 30; 
        if(confirm(`Perpanjang cepat jadwal ini (+${tambahHari} Hari)?\n(Aksi ini tidak membuat struk kasir, hanya memajukan tanggal jatuh tempo)`)) {
            j.tglBeli = ambilTanggal(); 
            
            let tglTempoBaru = new Date();
            tglTempoBaru.setDate(tglTempoBaru.getDate() + tambahHari);
            j.tglJatuhTempo = `${tglTempoBaru.getFullYear()}-${String(tglTempoBaru.getMonth()+1).padStart(2,'0')}-${String(tglTempoBaru.getDate()).padStart(2,'0')}`;
            
            simpanData();
            renderJadwalList();
            alert(`✅ Jadwal diperpanjang hingga ${formatTanggalIndo(j.tglJatuhTempo)}`);
        }
    }

    function kirimWAPengingat(id) {
        let j = db.jadwal.find(x => String(x.id) === String(id));
        if(!j) return;
        
        // Catat tanggal terakhir WA agar tidak dobel tagih
        j.lastWA = ambilTanggal();
        simpanData();
        renderJadwalList();

        let tpl = db.templateWA.pengingat || "Halo kak *[Nama]*, permisi 🙏\nMengingatkan aja nih, paket/produk *[Produk]* kakak perkiraan akan habis dalam waktu dekat (Jatuh tempo: [TglTempo]).\n\nMau sekalian diisi ulang kah kak biar nggak kehabisan? 😊";
        let psn = tpl.replace(/\[Nama\]/gi, j.pembeli).replace(/\[Produk\]/gi, j.produk).replace(/\[TglTempo\]/gi, formatTanggalIndo(j.tglJatuhTempo));
        tampilkanPilihanWA(psn);
    }

    function bukaFormJadwalManual() {
        document.getElementById('formJadwalManual').style.display = 'block';
        document.getElementById('jadwalTglBeli').value = ambilTanggal();
        
        let tglTempo = new Date();
        tglTempo.setDate(tglTempo.getDate() + 30); // Default saran: 30 hari
        let tglTempoStr = `${tglTempo.getFullYear()}-${String(tglTempo.getMonth()+1).padStart(2,'0')}-${String(tglTempo.getDate()).padStart(2,'0')}`;
        document.getElementById('jadwalTglTempo').value = tglTempoStr;
    }

    function tutupFormJadwalManual() {
        document.getElementById('formJadwalManual').style.display = 'none';
        document.getElementById('jadwalPelangganNama').value = '';
        document.getElementById('labelJadwalPelanggan').innerHTML = '<b>Pilih Pelanggan</b>';
        document.getElementById('jadwalProduk').value = '';
        document.getElementById('jadwalTargetId').value = '';
    }

    function eksekusiSimpanJadwalManual(e) {
        e.preventDefault();
        let pelNama = document.getElementById('jadwalPelangganNama').value.trim();
        let produk = document.getElementById('jadwalProduk').value.trim();
        let tglBeli = document.getElementById('jadwalTglBeli').value;
        let tglTempo = document.getElementById('jadwalTglTempo').value;
        let targetId = document.getElementById('jadwalTargetId').value.trim();

        if(!pelNama || pelNama === "Umum / Pelanggan Baru") return alert("Pilih pelanggan yang spesifik dari kontak Anda!");
        if(!produk) return alert("Nama produk tidak boleh kosong!");
        if(tglTempo <= tglBeli) return alert("Tanggal Jatuh Tempo harus lebih besar dari Tanggal Pembelian!");

        // Otomatis menghitung jarak hari (siklus) berdasarkan 2 tanggal yang dipilih
        let dateBeli = new Date(tglBeli);
        let dateTempo = new Date(tglTempo);
        let siklusHari = Math.ceil((dateTempo - dateBeli) / (1000 * 60 * 60 * 24));

        let existJadwal = db.jadwal.find(j => j.pembeli === pelNama && j.produk === produk);
        if(existJadwal) {
            existJadwal.tglBeli = tglBeli; 
            existJadwal.tglJatuhTempo = tglTempo; 
            existJadwal.siklus = siklusHari;
            if(targetId) existJadwal.targetId = targetId;
        } else {
            db.jadwal.push({ 
                id: 'jdwl_man_' + Date.now(), 
                pembeli: pelNama, 
                produk: produk, 
                tglBeli: tglBeli, 
                siklus: siklusHari, 
                tglJatuhTempo: tglTempo,
                targetId: targetId
            });
        }

        simpanData();
        tutupFormJadwalManual();
        renderJadwalList();
        alert("✅ Jadwal pengingat manual berhasil disimpan!");
    }
