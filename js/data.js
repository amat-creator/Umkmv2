// ===== data.js : Backup, restore, Excel, catatan =====


    function salinDataExcelPintar() {
        let text = "";
        
        if(document.getElementById('exTrans').checked) {
            text += "### DATA TRANSAKSI ###\nTanggal\tHari\tPelanggan\tProduk\tModal\tJual\tUntung\tStatus\tJalur\n";
            db.transaksi.forEach(t => { 
                let pel = (t.pembeli||'Umum').toString().replace(/\t|\n/g,' '); 
                let prod = (t.namaProduk||'').toString().replace(/\t|\n/g,' '); 
                text += `${t.tanggal||''}\t${t.tanggal?getNamaHari(t.tanggal):''}\t${pel}\t${prod}\t${t.modal||0}\t${t.total||0}\t${t.untung||0}\t${t.status||'Lunas'}\t${sumberTrans(t)}\n`; 
            });
            text += "\n";
        }
        
        if(document.getElementById('exProd').checked) {
            text += "### DATA PRODUK ###\nNama Produk\tKategori\tHarga Modal\tHarga Jual\tDompet Modal\tDompet Masuk\tDompet Modal Reseller\tDompet Masuk Reseller\n";
            db.produk.forEach(p => { 
                let n = (p.nama||'').toString().replace(/\t|\n/g,' '); 
                let katObj = db.kategoriProduk.find(k => k.id === p.kategoriId) || (db.kategoriBarang || []).find(k => k.id === p.kategoriId);
                let namaKat = katObj ? katObj.nama : 'Umum';
                text += `${n}\t${namaKat}\t${p.modal||0}\t${p.harga||0}\t${p.dompetModal||'none'}\t${p.dompetMasuk||'none'}\t${p.dompetModalReseller||'none'}\t${p.dompetMasukReseller||'none'}\n`; 
            });
            text += "\n";
        }
        
        if(document.getElementById('exPel').checked) {
            text += "### DATA PELANGGAN ###\nNama Pelanggan\tData Kontak Pintar\n";
            db.pelanggan.forEach(p => { 
                let n = (p.nama||'').toString().replace(/\t|\n/g,' '); 
                let infoStr = (p.info||[]).map(i => `${i.label}:${i.value}`).join(', '); 
                text += `${n}\t${infoStr}\n`; 
            });
            text += "\n";
        }
        
        if(document.getElementById('exDom').checked) {
            text += "### DATA DOMPET ###\nNama Dompet\tKategori\tSaldo\n";
            db.dompet.forEach(d => { 
                let n = (d.nama||'').toString().replace(/\t|\n/g,' '); 
                text += `${n}\t${d.kategori||'Kas Fisik'}\t${d.saldo||0}\n`; 
            });
            text += "\n";
        }

        if(document.getElementById('exKasbon') && document.getElementById('exKasbon').checked) {
            text += "### DATA KASBON ###\nID\tJenis\tPelanggan\tProduk\tNominal\tStatus\tDompet ID\tJalur\n";
            db.utang.forEach(u => { 
                let n = (u.nama||'').toString().replace(/\t|\n/g,' '); 
                let p = (u.namaProduk||'').toString().replace(/\t|\n/g,' '); 
                text += `${u.id}\t${u.jenis}\t${n}\t${p}\t${u.nominal||0}\t${u.status}\t${u.dompetId||'none'}\t${sumberUtang(u)}\n`; 
            });
            text += "\n";
        }
        
        if(text.trim() === "") return alert("Pilih minimal satu data untuk diekspor!");
        salinTeks(text, "Semua data terpilih berhasil disalin! Silakan Paste (Tempel) di Excel."); 
    }

    function imporDataExcelPintar() {
        let text = document.getElementById('pasteExcelText').value.trim();
        if(!text) return alert("Silakan Paste data Excel di kotak!");
        
        let baris = text.split('\n'); 
        let suksesTrans = 0, suksesProd = 0, suksesPel = 0, suksesDom = 0;
        let mode = ""; 
        
        baris.forEach(line => {
            let txt = line.trim();
            if(txt === "" || txt.startsWith("Tanggal\tHari\tPelanggan\tProduk\tModal\tJual\tUntung\tStatus") || txt === "Nama Produk\tKategori\tHarga Modal\tHarga Jual" || txt === "Nama Pelanggan\tData Kontak Pintar" || txt === "Nama Dompet\tKategori\tSaldo" || txt.startsWith("ID\tJenis\tPelanggan\tProduk\tNominal\tStatus\tDompet ID")) return;
            
            if(txt.includes("### DATA TRANSAKSI ###")) { mode = "trans"; return; }
            if(txt.includes("### DATA PRODUK ###")) { mode = "prod"; return; }
            if(txt.includes("### DATA PELANGGAN ###")) { mode = "pel"; return; }
            if(txt.includes("### DATA DOMPET ###")) { mode = "dom"; return; }
            if(txt.includes("### DATA KASBON ###")) { mode = "kasbon"; return; }
            
            let col = line.split('\t'); 
            if(col.length < 2) return;
            
            if(mode === "trans") {
                let tgl = col[0], pel = col[2], prod = col[3], m = getAngkaMurni(col[4]), j = getAngkaMurni(col[5]), u = getAngkaMurni(col[6]), statExcel = col[7], jalurX = (col[8]||'').trim();
                if(j > 0) {
                    let statusFinal = (statExcel && statExcel.trim() !== '') ? statExcel.trim() : 'Lunas';
                    let tBaru = { id: Date.now()+Math.random(), tanggal: tgl, namaProduk: prod||'Import', jumlah: 1, modal: m, total: j, untung: u||(j-m), status: statusFinal, pembeli: pel||'Umum', dompetId: 'none', sumber: (jalurX === 'Pribadi' ? 'Pribadi' : 'PPOB') };
                    db.transaksi.push(tBaru); 
                    if(statusFinal !== 'Lunas') tambahUtangOtomatis(tBaru);
                    suksesTrans++;
                }
            } else if(mode === "prod") {
                let nama = col[0], katName = col[1], m = getAngkaMurni(col[2]), j = getAngkaMurni(col[3]);
                let dmModal = (col[4] && col[4].trim() !== '') ? col[4].trim() : 'none';
                let dmMasuk = (col[5] && col[5].trim() !== '') ? col[5].trim() : 'none';
                let dmModalRes = (col[6] && col[6].trim() !== '') ? col[6].trim() : 'none';
                let dmMasukRes = (col[7] && col[7].trim() !== '') ? col[7].trim() : 'none';

                if(nama.trim() !== '') {
                    let finalKatId = 'umum';
                    if(katName && katName.trim() !== '' && katName.toLowerCase() !== 'umum') {
                        let cariKat = db.kategoriProduk.find(k => k.nama.toLowerCase() === katName.trim().toLowerCase());
                        if(cariKat) { finalKatId = cariKat.id; } 
                        else {
                            finalKatId = 'kat_' + Date.now() + Math.floor(Math.random() * 1000);
                            db.kategoriProduk.push({ id: finalKatId, nama: katName.trim() });
                            renderKategoriSelect();
                        }
                    }
                    db.produk.push({ id: Date.now()+Math.random(), nama, kategoriId: finalKatId, modal: m, harga: j, dompetModal: dmModal, dompetMasuk: dmMasuk, dompetModalReseller: dmModalRes, dompetMasukReseller: dmMasukRes, jenis: 'Digital' }); 
                    suksesProd++;
                }
            } else if(mode === "pel") {
                let nama = col[0], infoStr = col[1] || "";
                if(nama.trim() !== '') {
                    let infoArr = [];
                    if(infoStr) {
                        infoStr.split(',').forEach(pt => {
                            let kv = pt.split(':');
                            if(kv.length >= 2) infoArr.push({ label: kv[0].trim(), value: kv[1].trim() });
                            else if(kv[0].trim()) infoArr.push({ label: 'Info', value: kv[0].trim() });
                        });
                    }
                    db.pelanggan.push({ id: Date.now()+Math.random(), nama, info: infoArr }); 
                    suksesPel++;
                }
            } else if(mode === "dom") {
                let nama = col[0], kat = col[1], saldo = getAngkaMurni(col[2]);
                if(nama.trim() !== '') {
                    db.dompet.push({ id: Date.now()+Math.random(), nama: nama.trim(), kategori: kat||'Kas Fisik', saldo: saldo, pecahan: [] });
                    suksesDom++;
                }
            } else if(mode === "kasbon") {
                let id = col[0], jenis = col[1], nama = col[2], prod = col[3], nominal = getAngkaMurni(col[4]), status = col[5], dId = col[6];
                if(nama && nama.trim() !== '') {
                    db.utang.push({ id: id || (Date.now()+Math.random()), transId: null, jenis: jenis, nama: nama.trim(), namaProduk: prod, nominal: nominal, status: status, cicilan: [], rincianBarang: [], dompetId: dId, sumber: ((col[7]||'').trim() === 'Pribadi' ? 'Pribadi' : undefined) });
                }
            }
        });
        
        document.getElementById('pasteExcelText').value = ''; 
        simpanData(); 
        alert(`Impor Sukses!\n✅ Transaksi: ${suksesTrans}\n✅ Produk: ${suksesProd}\n✅ Pelanggan: ${suksesPel}\n✅ Dompet: ${suksesDom}\n✅ Kasbon masuk ke sistem.`);
    }
    
    // ==========================================
    // MESIN BACKUP & RESTORE JSON
    // ==========================================
function salinBackupJSON() {
        let dataLokal = localStorage.getItem('sistemUMKMPro');
        if(!dataLokal) {
            return alert("Data masih kosong, tidak ada yang bisa disalin!");
        }
        
        // Kita manfaatkan fungsi salinTeks bawaan yang sudah ada di aplikasimu
        salinTeks(dataLokal, "✅ Seluruh data database (JSON) berhasil disalin!\nSilakan Paste (Tempel) di catatan HP atau kirim ke WA/Telegram kamu sebagai cadangan aman.");
    }
    
    function bukaModalFilterBackup() { document.getElementById('modal-filter-backup').classList.add('active'); }

    function eksekusiDownloadFilter() {
        let fullData = JSON.parse(localStorage.getItem('sistemUMKMPro'));
        let dataFiltered = {};

        if(document.getElementById('f-trans').checked) dataFiltered.transaksi = fullData.transaksi;
        if(document.getElementById('f-dompet').checked) dataFiltered.dompet = fullData.dompet;
        if(document.getElementById('f-kasbon').checked) dataFiltered.utang = fullData.utang;
        if(document.getElementById('f-produk').checked) {
            dataFiltered.produk = fullData.produk;
            dataFiltered.pelanggan = fullData.pelanggan;
            dataFiltered.kategoriProduk = fullData.kategoriProduk;
        }
        if(document.getElementById('f-lainnya') && document.getElementById('f-lainnya').checked) {
            dataFiltered.catatan = fullData.catatan;
            dataFiltered.alokasi = fullData.alokasi;
            dataFiltered.pengeluaran = fullData.pengeluaran;
            dataFiltered.jadwal = fullData.jadwal;
        }

        let blob = new Blob([JSON.stringify(dataFiltered)], {type: "application/json"});
        let url = URL.createObjectURL(blob);
        let a = document.createElement('a');
        a.href = url;
        let d = new Date();
        a.download = `Backup_Filtered_${d.toISOString().slice(0,10)}.json`;
        a.click();
        document.getElementById('modal-filter-backup').classList.remove('active');
        alert("✅ Data terpilih berhasil didownload!");
    }
    // ==========================================
    // MESIN CATATAN BEBAS (NOTES)
    // ==========================================
    var tabCatatan = 'bebas';
    function setTabCatatan(t) { tabCatatan = t; renderCatatanList(); }

    function kartuCatatan(c) {
        return `
        <div class="list-item" style="background:#fff; border:1px solid #ddd; padding:12px; border-radius:8px; margin-bottom:10px; box-shadow: 0 1px 3px rgba(0,0,0,0.05);">
            <div class="flex-between" style="margin-bottom:8px; border-bottom:1px dashed #eee; padding-bottom:5px; gap:8px;">
                <b style="color:var(--primary); font-size:14px; word-break:break-word;">${c.otomatis ? '' : '📌 '}${c.judul}</b>
                <span class="text-small" style="color:#888; white-space:nowrap;">${formatTanggalIndo(c.tanggal)}</span>
            </div>
            <div style="font-size:13px; color:#333; margin-bottom:10px; white-space:pre-wrap;">${c.isi}</div>
            <div style="text-align:right;">
                ${c.otomatis ? '' : `<button type="button" class="btn-outline" style="padding:4px 10px; font-size:11px; width:auto; margin:0 5px 0 0;" onclick="editCatatan('${c.id}')">✏️ Edit</button>`}
                <button type="button" class="btn-red" style="padding:4px 10px; font-size:11px; width:auto; margin:0;" onclick="hapusCatatan('${c.id}')">🗑️ Hapus</button>
            </div>
        </div>`;
    }

    function renderCatatanList() {
        if(!db.catatan) db.catatan = [];
        let bebas = db.catatan.filter(c => !c.otomatis);
        let ringkasan = db.catatan.filter(c => c.otomatis);

        // tampilan tab
        let tb = document.getElementById('tabCatBebas'), tr = document.getElementById('tabCatRingkasan');
        if(tb && tr) {
            tb.className = tabCatatan === 'bebas' ? 'btn-blue' : 'btn-outline';
            tr.className = tabCatatan === 'ringkasan' ? 'btn-blue' : 'btn-outline';
            tb.style.color = tabCatatan === 'bebas' ? 'white' : ''; tr.style.color = tabCatatan === 'ringkasan' ? 'white' : '';
            tb.innerText = `✍️ Catatan Bebas (${bebas.length})`;
            tr.innerText = `📊 Ringkasan Harian (${ringkasan.length})`;
        }
        let form = document.getElementById('formCatatan');
        if(form) form.style.display = tabCatatan === 'bebas' ? 'block' : 'none';

        let cari = ((document.getElementById('cariCatatan') || {}).value || '').toLowerCase().trim();
        let sumber = tabCatatan === 'bebas' ? bebas : ringkasan;
        if(cari) sumber = sumber.filter(c => String(c.judul).toLowerCase().includes(cari) || String(c.isi).toLowerCase().includes(cari));

        let html = '';
        if(tabCatatan === 'bebas') {
            html = sumber.slice().reverse().map(kartuCatatan).join('');
        } else {
            // kelompokkan per bulan, bulan terbaru terbuka
            let urut = sumber.slice().sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)));
            let grup = {};
            urut.forEach(c => { let k = String(c.tanggal).slice(0, 7); (grup[k] = grup[k] || []).push(c); });
            let kunci = Object.keys(grup);
            html = kunci.map((k, i) => {
                let namaBulan = new Date(k + '-01T00:00:00').toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
                return `<details ${(i === 0 || cari) ? 'open' : ''} style="margin-bottom:10px;"><summary style="cursor:pointer; font-weight:bold; padding:8px 10px; background:#eef3ff; border-radius:8px; margin-bottom:8px;">📅 ${namaBulan} <span class="text-small">(${grup[k].length} hari)</span></summary>${grup[k].map(kartuCatatan).join('')}</details>`;
            }).join('');
        }
        let kosong = tabCatatan === 'bebas' ? (cari ? 'Catatan tidak ditemukan.' : 'Belum ada catatan bebas. Tulis ide, pengingat, atau nomor penting di atas.') : (cari ? 'Ringkasan tidak ditemukan.' : 'Belum ada ringkasan harian. Ringkasan muncul otomatis setelah ada transaksi.');
        document.getElementById('listCatatanDinamis').innerHTML = html || `<div class="text-center text-small" style="padding:20px;">${kosong}</div>`;
    }

    function eksekusiSimpanCatatan(e) {
        e.preventDefault();
        let idEdit = document.getElementById('editCatatanId').value;
        let judul = document.getElementById('catatanJudul').value.trim();
        let isi = document.getElementById('catatanIsi').value.trim();
        
        if(!judul || !isi) return alert("Judul dan isi catatan wajib diisi!");
        
        if(!db.catatan) db.catatan = [];
        
        if(idEdit !== "") {
            let c = db.catatan.find(x => String(x.id) === String(idEdit));
            if(c) { c.judul = judul; c.isi = isi; }
        } else {
            db.catatan.push({ id: Date.now(), tanggal: ambilTanggal(), judul: judul, isi: isi });
        }
        
        simpanData();
        batalEditCatatan();
        renderCatatanList();
    }

    function editCatatan(id) {
        let c = db.catatan.find(x => String(x.id) === String(id));
        if(!c) return;
        document.getElementById('editCatatanId').value = c.id;
        document.getElementById('catatanJudul').value = c.judul;
        let ta = document.getElementById('catatanIsi');
        ta.value = c.isi;
        ta.style.height = ''; 
        ta.style.height = ta.scrollHeight + 'px';
        document.getElementById('btnSimpanCatatan').innerText = "💾 Simpan Perubahan";
        document.getElementById('btnBatalCatatan').style.display = "inline-block";
    }

    function batalEditCatatan() {
        document.getElementById('editCatatanId').value = "";
        document.getElementById('catatanJudul').value = "";
        let ta = document.getElementById('catatanIsi');
        ta.value = "";
        ta.style.height = '';
        document.getElementById('btnSimpanCatatan').innerText = "💾 Simpan Catatan";
        document.getElementById('btnBatalCatatan').style.display = "none";
    }

    function hapusCatatan(id) {
        if(confirm("Yakin ingin menghapus catatan ini?")) {
            db.catatan = db.catatan.filter(c => String(c.id) !== String(id));
            simpanData();
            renderCatatanList();
        }
    }

    function hapusSemuaCatatan() {
        let bebas = tabCatatan === 'bebas';
        let sasaran = db.catatan.filter(c => bebas ? !c.otomatis : !!c.otomatis);
        if(sasaran.length === 0) return alert(bebas ? "Belum ada catatan bebas untuk dihapus!" : "Belum ada ringkasan harian untuk dihapus!");
        let nama = bebas ? `${sasaran.length} CATATAN BEBAS (yang kamu tulis sendiri)` : `${sasaran.length} RINGKASAN HARIAN (otomatis)`;
        if(confirm(`⚠️ PERINGATAN!\n\nYang akan dihapus: ${nama}.\n${bebas ? 'Ringkasan harian tidak ikut terhapus.' : 'Catatan bebasmu tidak ikut terhapus.'}\n\nData yang dihapus tidak bisa dikembalikan. Lanjut?`)) {
            db.catatan = db.catatan.filter(c => bebas ? !!c.otomatis : !c.otomatis);
            simpanData();
            renderCatatanList();
        }
    }

    // Point 3: Buku Catatan Bebas otomatis.
    // Dibikin/di-update ulang berdasarkan TANGGAL kejadian (transaksi/pengeluaran/pemasukan),
    // bukan tanggal hari ini -- jadi transaksi yang diinput mundur (backdate) tetap
    // nyatet ke catatan tanggal aslinya, sama seperti di Riwayat Transaksi.
    // Hanya mencatat aktivitas dari dompet kategori Kas Fisik & Bank Digital;
    // Dompet Pribadi & Dompet Kebaikan sengaja TIDAK ikut dicatat di sini.
    function updateCatatanOtomatis(tgl) {
        if(!db.catatan) db.catatan = [];
        if(!tgl) return;

        let idDompetUsaha = db.dompet.filter(d => d.kategori === 'Kas Fisik' || d.kategori === 'Bank Digital').map(d => String(d.id));
        let adaUsaha = (id) => idDompetUsaha.includes(String(id));

        let transaksiHariIni = db.transaksi.filter(t => t.status === 'Lunas' && t.tanggal === tgl && (adaUsaha(t.dompetMasuk) || adaUsaha(t.dompetModal)));
        let pengeluaranHariIni = (db.pengeluaran || []).filter(p => p.tanggal === tgl && adaUsaha(p.dompetId));
        let pemasukanHariIni = (db.pemasukan || []).filter(p => p.tanggal === tgl && adaUsaha(p.dompetId));

        if(!transaksiHariIni.length && !pengeluaranHariIni.length && !pemasukanHariIni.length) {
            db.catatan = db.catatan.filter(c => !(c.otomatis && c.tanggalRef === tgl));
            return;
        }

        let totalOmset = transaksiHariIni.reduce((s,t) => s + (t.total || 0), 0);
        let totalUntung = transaksiHariIni.reduce((s,t) => s + (t.untung || 0), 0);
        let totalPengeluaran = pengeluaranHariIni.reduce((s,p) => s + (p.nominal || 0), 0);
        let totalPemasukan = pemasukanHariIni.reduce((s,p) => s + (p.nominal || 0), 0);

        let isi = `🧾 Transaksi: ${transaksiHariIni.length} struk, Omset Rp ${formatRupiah(totalOmset)}, Untung Rp ${formatRupiah(totalUntung)}`;
        if(pengeluaranHariIni.length) isi += `\n💸 Pengeluaran: ${pengeluaranHariIni.length} item, Rp ${formatRupiah(totalPengeluaran)}`;
        if(pemasukanHariIni.length) isi += `\n💰 Pemasukan Lain: ${pemasukanHariIni.length} item, Rp ${formatRupiah(totalPemasukan)}`;

        let existing = db.catatan.find(c => c.otomatis && c.tanggalRef === tgl);
        if(existing) {
            existing.isi = isi;
        } else {
            db.catatan.push({ id: Date.now() + Math.random(), tanggal: tgl, tanggalRef: tgl, judul: `📊 Ringkasan Otomatis - ${formatTanggalIndo(tgl)}`, isi: isi, otomatis: true });
        }
    }

    function cekKapasitasMemori() {
        try {
            let dataStr = localStorage.getItem('sistemUMKMPro') || "";
            let sizeInBytes = new Blob([dataStr]).size;
            let sizeInMB = (sizeInBytes / (1024 * 1024)).toFixed(2);
            let maxLimit = 5.0; // Rata-rata kapasitas localstorage HP adalah 5MB
            let percent = Math.min(((sizeInMB / maxLimit) * 100).toFixed(1), 100);
            
            let elInfo = document.getElementById('infoKapasitasMemori');
            let elBadge = document.getElementById('badgeKapasitasMemori');
            
            if (elInfo && elBadge) {
                elInfo.innerText = `${sizeInMB} MB terpakai dari ~5 MB (${percent}%)`;
                if (percent < 50) {
                    elBadge.innerText = "🟢 Aman";
                } else if (percent < 80) {
                    elBadge.innerText = "🟡 Waspada";
                    elInfo.style.color = "#856404";
                } else {
                    elBadge.innerText = "🔴 Penuh!";
                    elInfo.style.color = "#dc3545";
                }
            }
        } catch (e) {
            console.log("Gagal cek memori:", e);
        }
    }

    function restoreBackupJSON() {
        let fileInput = document.getElementById('fileRestoreJSON');
        let file = fileInput.files[0];
        
        if(!file) {
            return alert("Pilih file backup .json nya dulu ya!");
        }
        
        let reader = new FileReader();
        reader.onload = function(e) {
            try {
                let isiData = e.target.result;
                let tesParse = JSON.parse(isiData); 
                
                if(tesParse.dompet === undefined && tesParse.produk === undefined) {
                    return alert("❌ Format file tidak dikenali! Pastikan ini file backup dari aplikasi Sistem UMKM Pro.");
                }
                
                if(confirm("⚠️ PERINGATAN!\n\nSeluruh data saat ini akan TERTEMPA (dihapus dan diganti) dengan data dari file backup ini.\n\nYakin ingin melanjutkan?")) {
                    localStorage.setItem('sistemUMKMPro', isiData);
                    alert("✅ Data berhasil dipulihkan! Aplikasi akan dimuat ulang untuk menyegarkan sistem.");
                    location.reload(); 
                }
            } catch(err) {
                alert("❌ Gagal membaca file! Pastikan kamu memilih file berakhiran .json yang benar.");
            }
        };
        reader.readAsText(file);
    }

    // ==========================================
    // RESET SEMUA DATA (dengan cadangan otomatis)
    // Dompet tetap ada tapi saldo 0. Tema, struk, template WA, dll tidak ikut terhapus.
    // ==========================================
    function resetSemuaData() {
        let el = document.getElementById('inputKonfirmasiReset');
        if(!el || el.value.trim() !== 'RESET') return alert("Ketik kata RESET dulu untuk melanjutkan.");

        // 1. Cadangan WAJIB: kalau gagal dibuat, reset dibatalkan
        try {
            let dataLokal = localStorage.getItem('sistemUMKMPro');
            if(!dataLokal) return alert("Belum ada data tersimpan, tidak ada yang perlu direset.");
            let blob = new Blob([dataLokal], {type: "application/json"});
            let url = URL.createObjectURL(blob);
            let a = document.createElement('a');
            a.href = url;
            let n = new Date();
            a.download = `Backup_SebelumReset_${n.toISOString().slice(0,10)}_${String(n.getHours()).padStart(2,'0')}${String(n.getMinutes()).padStart(2,'0')}.json`;
            document.body.appendChild(a); a.click(); document.body.removeChild(a);
        } catch(err) {
            return alert("❌ Cadangan gagal dibuat, reset DIBATALKAN. Data kamu aman. (" + err.message + ")");
        }

        if(!confirm("File cadangan sudah diunduh.\n\nCek dulu file Backup_SebelumReset di HP-mu.\nLanjut hapus SEMUA data sekarang?")) return;

        // 2. Hapus data
        db.transaksi = []; db.utang = []; db.pengeluaran = []; db.pemasukan = [];
        db.catatan = []; db.produk = []; db.pelanggan = [];
        db.mutasiManual = []; db.voucher = []; db.beliVoucher = []; db.logMutasiDompet = []; db.jadwal = []; db.setoranTitipan = []; db.logKecocokan = []; db.riwayatSaldo = [];
        db.kategoriProduk = [{ id: 'umum', nama: 'Tanpa Kategori (Umum)' }];
        db.dompet.forEach(d => { d.saldo = 0; d.pecahan = []; });
        _saldoSnapshotDompet = {};
        try { setSnapRiwayat(); } catch(e) {}
        db.dompet.forEach(d => { _saldoSnapshotDompet[String(d.id)] = 0; });

        simpanData();
        el.value = '';
        alert("✅ Semua data sudah direset. Aplikasi akan dimuat ulang.\nUntuk memulihkan, pakai file Backup_SebelumReset tadi lewat 'Pulihkan Data dari File'.");
        location.reload();
    }
