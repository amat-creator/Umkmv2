// ==========================================
// bagikan.js
// Terima screenshot dari menu Bagikan, baca dengan Gemini,
// lalu isi Struk Manual. Dimuat SETELAH struk.js.
// ==========================================
(function () {
    const KUNCI = 'amatGeminiKey'; // disimpan terpisah, tidak ikut data toko
    const MODEL = ['gemini-3.8-flash', 'gemini-3-flash-preview'];
    let gambarTerakhir = null;

    const el = id => document.getElementById(id);
    const bacaKunci = () => { try { return localStorage.getItem(KUNCI) || ''; } catch (e) { return ''; } };
    const status = teks => { el('bgStatus').textContent = teks; };

    function pasangKotak() {
        const wadah = el('sm-konten-isi');
        if (!wadah) return;
        const kotak = document.createElement('div');
        kotak.style.cssText = 'background:#eef6ff; border:1px solid #b8daff; border-radius:8px; padding:10px; margin-bottom:10px;';
        kotak.innerHTML = `
            <b class="text-small text-blue">📷 Isi Otomatis dari Screenshot</b>
            <input type="file" id="bgFile" accept="image/*" style="margin-top:6px;">
            <div id="bgStatus" class="text-small"></div>
            <img id="bgGambar" alt="Screenshot" style="display:none; width:100%; max-height:260px; object-fit:contain; margin:6px 0;">
            <button type="button" id="bgUlang" class="btn-outline" style="display:none;">🔄 Baca Ulang</button>
            <details><summary class="text-small">Gemini API Key</summary>
                <input type="password" id="bgKunci" placeholder="Tempel API Key di sini" style="margin-top:6px;">
            </details>`;
        wadah.prepend(kotak);
        el('bgKunci').value = bacaKunci();
        el('bgKunci').addEventListener('input', e => {
            try { localStorage.setItem(KUNCI, e.target.value.trim()); } catch (err) {}
        });
        el('bgFile').addEventListener('change', e => {
            const f = e.target.files[0];
            e.target.value = '';
            if (f) proses(f);
        });
        el('bgUlang').addEventListener('click', () => gambarTerakhir && proses(gambarTerakhir));
    }

    function kecilkan(blob) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
                const s = Math.min(1, 1280 / Math.max(img.width, img.height));
                const c = document.createElement('canvas');
                c.width = Math.round(img.width * s);
                c.height = Math.round(img.height * s);
                c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
                URL.revokeObjectURL(img.src);
                resolve(c.toDataURL('image/jpeg', 0.85).split(',')[1]);
            };
            img.onerror = () => reject(new Error('Gambar tidak bisa dibuka'));
            img.src = URL.createObjectURL(blob);
        });
    }

    async function tanyaGemini(blob, kunci) {
        const perintah = 'Baca struk atau bukti transaksi ini. Jawab HANYA JSON: ' +
            '{"jenis":"token|tagihan|belanja","judul":"nama layanan, misal Tagihan PLN","nama":"nama pelanggan",' +
            '"id":"IDPEL/no meter/no HP","periode":"","token":"20 digit token PLN","nominal":0,"admin":0,' +
            '"items":[{"n":"","q":1,"p":0}]}. "p" harga satuan. "nominal" tanpa admin dan bukan total bayar. ' +
            'Kosongkan jika tidak terlihat, jangan menebak.';
        const body = JSON.stringify({
            contents: [{ parts: [{ text: perintah }, { inline_data: { mime_type: 'image/jpeg', data: await kecilkan(blob) } }] }],
            generationConfig: { responseMimeType: 'application/json' }
        });
        let galat;
        for (const model of MODEL) {
            try {
                const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(kunci)}`,
                    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
                const json = await res.json();
                if (!res.ok) throw new Error(json.error?.message || 'HTTP ' + res.status);
                return JSON.parse(json.candidates[0].content.parts[0].text.replace(/^```json\s*|```\s*$/g, ''));
            } catch (e) { galat = e; }
        }
        throw galat;
    }

    // buang < > karena preview struk memakai innerHTML
    const bersih = v => String(v ?? '').replace(/[<>]/g, '').trim();
    const angka = v => parseInt(v, 10) || 0;

    function kosongkanForm() {
        el('strukManualPelanggan').value = '';
        el('strukManualAdmin').value = '';
        el('strukManualCatatan').value = '';
        el('wadahBarangManual').innerHTML = '';
        tambahBarisBarang();
    }

    function isiForm(r) {
        kosongkanForm();
        if (typeof ambilTanggal === 'function') el('strukManualTanggal').value = ambilTanggal();
        el('strukManualPelanggan').value = bersih(r.nama);

        const token = String(r.token || '').replace(/\D/g, '');
        if (r.jenis === 'token' && token) {
            el('strukManualCatatan').value = token.replace(/(.{4})/g, '$1 ').trim();
            ubahModeStrukManual('token');
            return token.length === 20 ? '' : ' ⚠️ Token terbaca ' + token.length + ' digit, harusnya 20!';
        }

        let items = Array.isArray(r.items) ? r.items : [];
        if (r.jenis !== 'belanja' || !items.length) {
            items = [{ n: r.judul || 'Tagihan', q: 1, p: r.nominal }];
        }
        el('wadahBarangManual').innerHTML = '';
        items.forEach(it => {
            tambahBarisBarang();
            const baris = el('wadahBarangManual').lastElementChild;
            baris.querySelector('.input-nama-barang').value = bersih(it.n);
            baris.querySelector('.input-qty-barang').value = angka(it.q) || 1;
            baris.querySelector('.input-harga-barang').value = angka(it.p);
        });
        el('strukManualAdmin').value = angka(r.admin) || '';
        el('strukManualCatatan').value = [
            r.id ? 'ID: ' + bersih(r.id) : '',
            r.periode ? 'Periode: ' + bersih(r.periode) : ''
        ].filter(Boolean).join('\n');
        ubahModeStrukManual('biasa');
        return '';
    }

    async function proses(blob) {
        gambarTerakhir = blob;
        const img = el('bgGambar');
        if (img.src) URL.revokeObjectURL(img.src);
        img.src = URL.createObjectURL(blob);
        img.style.display = 'block';
        el('bgUlang').style.display = 'block';
        kosongkanForm(); // jangan sampai data pembeli sebelumnya ikut tercetak
        updatePreviewStruk();

        if (!navigator.onLine) return status('Tidak ada internet. Isi manual sambil lihat gambar di bawah.');
        const kunci = bacaKunci();
        if (!kunci) return status('Isi Gemini API Key di bawah, lalu tekan Baca Ulang.');

        status('Sedang membaca gambar...');
        try {
            const hasil = await tanyaGemini(blob, kunci);
            if (gambarTerakhir !== blob) return;
            const peringatan = isiForm(hasil);
            status('Selesai. Cocokkan angka dengan gambar sebelum mencetak.' + peringatan);
        } catch (e) {
            status('Gagal membaca: ' + e.message + '. Tekan Baca Ulang atau isi manual.');
        }
    }

    function bukaStrukManual() {
        if (!el('page-menu').classList.contains('active')) {
            const nav = document.querySelector('.nav-item[onclick*="\'menu\'"]');
            if (nav) nav.click();
        }
        bukaSubHalaman('sub-struk-manual');
    }

    async function cekBagikan() {
        if (!new URLSearchParams(location.search).has('shared')) return;
        history.replaceState({}, '', location.pathname);
        const cache = await caches.open('amat-share');
        const res = await cache.match('./gambar-dibagikan');
        if (!res) return;
        const blob = await res.blob();
        await cache.delete('./gambar-dibagikan');
        bukaStrukManual();
        proses(blob);
    }

    pasangKotak();
    window.addEventListener('load', () => setTimeout(cekBagikan, 300));
})();
