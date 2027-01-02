// ===== laporan.js : Grafik, bagi hasil, laporan folder, PDF =====


    
    function downloadPDFRiwayat(tipe) {
        try {
            const { jsPDF } = window.jspdf; 
            const doc = new jsPDF();
            doc.setFontSize(14); 
            doc.text("Laporan Transaksi UMKM", 14, 15);
            
            let dataArr = [];
            let tglH = ambilTanggal(), blnI = tglH.substring(0, 7), thnI = tglH.substring(0, 4);
            let dt = new Date(); dt.setDate(dt.getDate()-7); let tglM = `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`;
            
            dataArr = db.transaksi.filter(t => {
                if(tipe === 'beranda' && t.status !== 'Lunas') return false; 
                if(!lolosSumber(t)) return false;
                
                if(filterSaatIni==='harian') return t.tanggal===tglH; 
                if(filterSaatIni==='mingguan') return t.tanggal>=tglM&&t.tanggal<=tglH; 
                if(filterSaatIni==='bulanan') return t.tanggal.startsWith(blnI); 
                if(filterSaatIni==='tahunan') return t.tanggal.startsWith(thnI);
                if(filterSaatIni==='custom') { 
                    let m=document.getElementById('tglMulaiCustom').value, a=document.getElementById('tglAkhirCustom').value; 
                    return (m&&a)?(t.tanggal>=m&&t.tanggal<=a):true; 
                }
                return true; 
            });

            dataArr.sort((a, b) => {
                if (a.tanggal < b.tanggal) return -1;
                if (a.tanggal > b.tanggal) return 1;
                return a.id - b.id; 
            });

            let cleanText = (str) => (str||'').toString().replace(/[^\x00-\x7F]/g, "");

            let body = dataArr.map(t => [ 
                formatTanggalIndo(t.tanggal), 
                cleanText(t.pembeli), 
                cleanText(t.namaProduk) + ' (x' + t.jumlah + ')', 
                'Rp ' + formatRupiah(t.total), 
                'Rp ' + formatRupiah(t.untung), 
                t.status 
            ]);
            
            doc.autoTable({ 
                startY: 20, 
                head: [['Tanggal', 'Pelanggan', 'Produk', 'Total Jual', 'Untung', 'Status']], 
                body: body, 
                theme: 'grid', 
                styles: { fontSize: 8 }, 
                headStyles: { fillColor: [0, 123, 255] } 
            });
            
            let blob = doc.output('blob');
            let url = URL.createObjectURL(blob);
            let a = document.createElement('a');
            a.href = url;
            a.download = `Laporan_Transaksi_${Date.now()}.pdf`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            
            alert("✅ PDF Berhasil Diunduh Sesuai Urutan Tanggal!");
        } catch(err) {
            alert("Gagal membuat PDF. Pesan Error: " + err.message);
        }
    }
    
    function renderAlokasiList() { 
        document.getElementById('listAlokasiDinamis').innerHTML = db.alokasi.map(a => `
        <div style="background:#fff; border:1px solid #ddd; padding:10px; border-radius:8px; margin-bottom:10px;">
            <div class="flex-between" style="margin-bottom:8px;">
                <b class="text-blue">${a.nama}</b>
                <button type="button" class="btn-red" style="width:auto; padding:6px 12px; margin:0; font-size:12px; border-radius:6px;" onclick="hapusItemAlokasi('${a.id}')">🗑️ Hapus</button>
            </div>
            <div class="flex-between" style="align-items:center;">
                <div style="display:flex; align-items:center;">
                    <input type="number" inputmode="numeric" value="${a.persen||0}" style="width:70px; margin:0 5px 0 0; padding:8px; text-align:center;" oninput="ubahPersenAlokasi('${a.id}', this.value)"> 
                    <span class="text-small">%</span>
                </div>
                <div class="text-green" style="font-weight:bold; font-size:16px;">Rp <span id="hasilAlokasi-${a.id}">0</span></div>
            </div>
        </div>`).join('') || '<div class="text-small text-center">Kosong</div>'; 
        hitungBagiHasil(); 
    }
    function tambahItemAlokasi() { let n = prompt("Nama pos:"); if(n&&n.trim()!=="") { db.alokasi.push({ id: Date.now(), nama: n.trim(), persen: 0 }); simpanData(); } }
    function hapusItemAlokasi(id) { if(confirm("Hapus pos ini?")) { db.alokasi = db.alokasi.filter(a => String(a.id) !== String(id)); simpanData(); } }
    function ubahPersenAlokasi(id, val) { 
    let a = db.alokasi.find(x => String(x.id) === String(id)); 
    if(a) { 
        let parsed = parseFloat(val); 
        a.persen = isNaN(parsed) ? 0 : parsed; 
        localStorage.setItem('sistemUMKMPro', JSON.stringify(db)); 
        hitungBagiHasil(); 
    } 
}

    function toggleFilterAlokasi() { db.filterAlokasi = document.getElementById('periodeAlokasi').value; simpanData(); document.getElementById('wadahFilterCustomAlokasi').style.display = (db.filterAlokasi === 'custom') ? 'block' : 'none'; updateLabaAlokasi(); }
    function updateLabaAlokasi() {
        let p = document.getElementById('periodeAlokasi').value;
        let kU = document.getElementById('cbKurangiUtang').checked;
        let kP = document.getElementById('cbKurangiPiutang').checked;
        let hU = document.getElementById('cbHanyaUntung').checked;
        let hK = document.getElementById('cbHanyaKasbon') ? document.getElementById('cbHanyaKasbon').checked : false; 
        
        let tH = ambilTanggal(), bI = tH.substring(0, 7);
        let dt = new Date(); dt.setDate(dt.getDate()-7); let tM = `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`;
        
        let dh = db.transaksi.reduce((s, t) => { 
            // Jika centang "Khusus Kasbon" NYALA, abaikan yang lunas
            if(!lolosSumber(t)) return s;
            if(hK && t.status === 'Lunas') return s;
            
            // JIKA centang "Khusus Kasbon" MATI (Default), ABAIKAN YANG NGASBON! (Hanya hitung Lunas)
            if(!hK && t.status !== 'Lunas') return s;
            
            let ok=false; 
            if(p==='semua') ok=true; 
            else if(p==='bulanIni') ok=t.tanggal.startsWith(bI); 
            else if(p==='hariIni') ok=t.tanggal===tH; 
            else if(p==='mingguan') ok=(t.tanggal>=tM&&t.tanggal<=tH); 
            else if(p==='custom') { 
                let m=document.getElementById('tglMulaiAlokasi').value, a=document.getElementById('tglAkhirAlokasi').value; 
                if(m&&a) ok=(t.tanggal>=m&&t.tanggal<=a); 
                db.filterAlokasiCustom = {mulai: m, akhir: a};
            } 
            
            return ok ? s+(hU ? t.untung : t.total) : s; 
        }, 0);
        
        if(kP) dh -= db.utang.filter(u=>u.jenis==='Piutang'&&u.status!=='Lunas'&&lolosSumberUtang(u)).reduce((s,u)=>s+((Number(u.nominal)||0)-(Array.isArray(u.cicilan)?u.cicilan.reduce((a,c)=>a+(Number(c.nominal)||0),0):0)),0);
        if(kU) dh -= db.utang.filter(u=>u.jenis==='Utang'&&u.status!=='Lunas').reduce((s,u)=>s+((Number(u.nominal)||0)-(Array.isArray(u.cicilan)?u.cicilan.reduce((a,c)=>a+(Number(c.nominal)||0),0):0)),0);
        dh = dh<0 ? 0 : dh; 
        
        let labelTeks = hU ? "Total Laba Tunai:" : "Total Omset Tunai:";
        if(hK) labelTeks = hU ? "Total Laba Kasbon (Ngutang):" : "Total Omset Kasbon (Ngutang):";

        document.getElementById('labelDasarHitung').innerText = labelTeks; 
        document.getElementById('labaBersihAlokasi').innerText = formatRupiah(dh); 
        document.getElementById('labaBersihAlokasi').dataset.laba = dh; 
        hitungBagiHasil();
    }
    function hitungBagiHasil() { 
        let t = parseInt(document.getElementById('labaBersihAlokasi').dataset.laba||0);
        if(isNaN(t)) t = 0;
        let pTot=0; 
        db.alokasi.forEach(a => { 
            let p=parseInt(a.persen);
            if(isNaN(p)) p = 0;
            pTot+=p; 
            let el=document.getElementById('hasilAlokasi-'+a.id); 
            if(el) el.innerText = formatRupiah((p/100)*t); 
        }); 
        document.getElementById('peringatanPersen').style.display = (pTot>0&&pTot!==100)?'block':'none'; 
    }

    let grafikBisnis = null;
    function renderGrafik() {
        let tglLabels = [];
        let dataOmset = [];
        let dataPengeluaran = [];
        let dataBersih = [];

        for (let i = 6; i >= 0; i--) {
            let d = new Date();
            d.setDate(d.getDate() - i);
            
            let yyyy = d.getFullYear();
            let mm = String(d.getMonth() + 1).padStart(2, '0');
            let dd = String(d.getDate()).padStart(2, '0');
            let tglStr = `${yyyy}-${mm}-${dd}`;
            
            tglLabels.push(`${dd}/${mm}`); 

            // [ FITUR 15 ] LOGIKA FILTER DOMPET PRIBADI
            let gabungPribadi = document.getElementById('cb-grafik-pribadi') ? document.getElementById('cb-grafik-pribadi').checked : true;
            let idDompetPribadi = db.dompet.filter(d => d.kategori === 'Pribadi' || d.kategori === 'Kebaikan').map(d => String(d.id));

            let txFilter = db.transaksi.filter(t => {
                if (t.tanggal !== tglStr) return false;
                if (!lolosSumber(t)) return false;
                if (!gabungPribadi && (idDompetPribadi.includes(String(t.dompetMasuk)) || idDompetPribadi.includes(String(t.dompetModal)))) return false;
                return true;
            });

            let pengeluaranFilter = db.pengeluaran.filter(p => {
                if (p.tanggal !== tglStr) return false;
                if (!lolosSumberDompet(p.dompetId)) return false;
                if (!gabungPribadi && idDompetPribadi.includes(String(p.dompetId))) return false;
                return true;
            });

            let omsetHarian = txFilter.reduce((sum, t) => sum + t.total, 0);
            let keluarHarian = pengeluaranFilter.reduce((sum, p) => sum + p.nominal, 0);
            let untungHarian = txFilter.reduce((sum, t) => sum + t.untung, 0);
            let bersihHarian = untungHarian - keluarHarian;

            dataOmset.push(omsetHarian);
            dataPengeluaran.push(keluarHarian);
            dataBersih.push(bersihHarian);
        }

        let canvasEl = document.getElementById('grafikCanvas');
        if(!canvasEl) return;
        let ctx = canvasEl.getContext('2d');

        if (grafikBisnis) {
            grafikBisnis.destroy(); 
        }

        grafikBisnis = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: tglLabels,
                datasets: [
                    { label: '💰 Omset', data: dataOmset, backgroundColor: '#007bff', borderRadius: 4 },
                    { label: '💸 Pengeluaran', data: dataPengeluaran, backgroundColor: '#dc3545', borderRadius: 4 },
                    { label: '✨ Hasil Bersih', data: dataBersih, backgroundColor: '#28a745', borderRadius: 4 }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: { 
                    y: { 
                        beginAtZero: true,
                        ticks: { callback: function(value) { return 'Rp ' + (value/1000) + 'k'; } }
                    } 
                },
                plugins: {
                    tooltip: {
                        callbacks: {
                            label: function(context) { return context.dataset.label + ': Rp ' + formatRupiah(context.raw); }
                        }
                    }
                }
            }
        });
    }

    function toggleFilterAnalisaKategori() {
        document.getElementById('wadahFilterCustomKategori').style.display = (document.getElementById('periodeKategori').value === 'custom') ? 'block' : 'none';
        renderAnalisaKategori();
    }

    function renderAnalisaKategori() {
        let p = document.getElementById('periodeKategori').value;
        let tH = ambilTanggal(), bI = tH.substring(0, 7);
        let dt = new Date(); dt.setDate(dt.getDate()-7); 
        let tM = `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`;
        
        let customMulai = document.getElementById('tglMulaiKategori').value;
        let customAkhir = document.getElementById('tglAkhirKategori').value;

        // Siapkan struktur untuk menampung hitungan per folder
        let rekap = {};
        db.kategoriProduk.forEach(k => {
            rekap[k.id] = { nama: k.nama, qty: 0, omset: 0, untung: 0 };
        });
        (db.kategoriBarang || []).forEach(k => { rekap[k.id] = { nama: '📦 ' + k.nama, qty: 0, omset: 0, untung: 0 }; });
        rekap['umum'] = rekap['umum'] || { nama: 'Tanpa Kategori (Umum)', qty: 0, omset: 0, untung: 0 };

        db.transaksi.forEach(t => {
            if(t.status === 'Lunas' && lolosSumber(t)) { 
                let ok = false;
                if(p === 'semua') ok = true;
                else if(p === 'bulanIni') ok = t.tanggal.startsWith(bI);
                else if(p === 'hariIni') ok = t.tanggal === tH;
                else if(p === 'mingguan') ok = (t.tanggal >= tM && t.tanggal <= tH);
                else if(p === 'custom') { if(customMulai && customAkhir) ok = (t.tanggal >= customMulai && t.tanggal <= customAkhir); }

                if(ok) {
                    let prod = db.produk.find(pr => pr.nama === t.namaProduk);
                    let katId = prod ? (prod.kategoriId || 'umum') : 'umum';
                    if(!rekap[katId]) katId = 'umum';
                    
                    rekap[katId].qty += (t.jumlah || 1);
                    rekap[katId].omset += t.total;
                    rekap[katId].untung += t.untung;
                }
            }
        });

        // Ubah objek ke array dan urutkan dari omset terbesar
        let arrRekap = Object.values(rekap).filter(r => r.qty > 0).sort((a, b) => b.omset - a.omset);

        if(arrRekap.length === 0) {
            document.getElementById('listAnalisaKategori').innerHTML = '<div class="text-small text-center" style="padding:15px; color:gray;">Belum ada penjualan di periode ini.</div>';
            return;
        }

        let htmlFinal = arrRekap.map((r, idx) => {
            let icon = "📁";
            if(idx === 0) icon = "🥇"; else if (idx === 1) icon = "🥈"; else if (idx === 2) icon = "🥉";
            
            return `
            <div class="list-item" style="border:1px solid #ddd; padding:12px; border-radius:8px; margin-bottom:10px; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,0.1); border-color:var(--primary);">
                <div class="flex-between" style="border-bottom:1px dashed #ccc; padding-bottom:8px; margin-bottom:8px;">
                    <div>
                        <b style="font-size:15px; color: var(--primary);">${icon} ${r.nama}</b>
                    </div>
                    <div style="text-align:right;">
                        <span class="badge-info" style="margin:0; background:#e8f4fd; color:#333;">🛒 ${r.qty}x Terjual</span>
                    </div>
                </div>
                <div class="grid-2" style="text-align:center; gap:5px;">
                    <div style="background:#eef2f5; padding:8px; border-radius:5px;">
                        <div style="font-size:11px; color:#666;">Total Omset</div>
                        <b class="text-blue" style="font-size:13px;">Rp ${formatRupiah(r.omset)}</b>
                    </div>
                    <div style="background:#e8f5e9; padding:8px; border-radius:5px;">
                        <div style="font-size:11px; color:#666;">Keuntungan</div>
                        <b class="text-green" style="font-size:13px;">Rp ${formatRupiah(r.untung)}</b>
                    </div>
                </div>
            </div>`;
        }).join('');

        document.getElementById('listAnalisaKategori').innerHTML = htmlFinal;
    }
