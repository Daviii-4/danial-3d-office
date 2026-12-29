# DANIAL 3D AI Office

Ruang kerja riset akademik **multi-agen 3D interaktif** yang berjalan 100% di browser — **gratis (Rp 0)**, **tanpa backend wajib**, dan siap dipublikasikan ke **GitHub Pages**.

Empat agen AI (Manager, Researcher, Analyst, Fact Checker) bekerja di kantor 3D bergaya isometrik: berjalan ke meja rapat, berdiskusi bergiliran dengan gelembung percakapan, menulis papan tulis 3D secara langsung, sementara Anda memimpin rapat, mencatat, mengelola tugas Kanban, dan memverifikasi rujukan jurnal.

> Semua grafik dibuat **prosedural** di dalam browser (Canvas 2D → `THREE.CanvasTexture`). Tidak ada file `.glb`, gambar eksternal, atau audio `.mp3`. Data tersimpan di `localStorage` perangkat Anda.

---

## Fitur Utama

### Kantor 3D premium
- **Platform lantai tebal** dengan tekstur batu tulis + kayu prosedural, dua dinding belakang dengan jendela kaca gelap besar dan cahaya luar lembut, rak buku berwarna, tanaman hias geometris, lampu gantung, dan area rapat dengan meja bundar + cincin cahaya holografis yang berdenyut saat rapat aktif.
- **Papan Tulis / Layar Presentasi 3D** di dinding belakang yang menampilkan topik riset, status rapat, agen yang sedang bicara, dan persentase progres secara real-time.
- **4 meja agen** dengan warna aksen masing-masing: Manager `#f59e0b`, Researcher `#38bdf8`, Analyst `#a855f7`, Fact Checker `#10b981`. Tiap meja punya monitor miring dengan layar dinamis, keyboard, lampu, cangkir, dan kursi.
- **Karakter low-poly berartikulasi**: berjalan dengan ayunan tangan/kaki, mengetik saat bekerja, duduk saat rapat, dan memiliki **cincin halo di atas kepala** sebagai indikator status (siaga abu-abu, berjalan biru langit, bekerja/berbicara berdenyut warna agen, selesai hijau).
- **Klik agen di kanvas 3D** untuk menyorot kamera dan membuka detail peran + pengaturan agen.
- **Preset kamera halus**: Isometrik, Meja Rapat, Papan Tulis, Reset.
- Pencahayaan Hemisphere + Directional (bayangan lembut `PCFSoftShadowMap`), tone mapping `ACESFilmic`, kabut halus.
- **Mode Hemat Performa**: mematikan bayangan, DPR 1, dan mengurangi animasi dekorasi.
- **Fallback ramah**: bila WebGL atau CDN Three.js tidak tersedia, aplikasi tetap berjalan dalam Mode 2D (panel riset, log, Kanban, Cek Fakta, Riwayat tetap berfungsi).

### 3 mode operasi nyata
| Mode | Keterangan |
| --- | --- |
| **Demo Otomatis** | Simulasi cepat tanpa AI: agen berjalan ke meja rapat dan berbicara bergiliran memakai skrip demo bawaan. |
| **Manual Rp 0** (utama) | Salin prompt terstruktur (gabungan 4 agen atau per agen), jalankan di AI chat gratis pilihan Anda, tempel hasilnya, lalu putar ulang di kantor 3D. Parser mengenali `Manager:`, `**Manager:**`, `[Manager]:`, variasi nama agen, dan fallback paragraf. |
| **Ollama Lokal** (opsional) | Hubungkan ke Ollama di komputer sendiri (`http://localhost:11434`, model default `llama3.2:1b`). Cek koneksi, lalu jalankan rapat live: 4 agen dipanggil berurutan sambil beranimasi. Bila gagal (CORS/offline), aplikasi menjelaskan penyebabnya dan beralih ke Mode Manual. |

Kontrol pemutaran: kecepatan `0.5x`, `1x`, `2x`, `Instan`; Jeda/Lanjutkan; Reset Kantor.

### Panel kanan (4 tab)
1. **Rapat** — topik riset (tersimpan otomatis), pemilih mode, salin prompt, tempel hasil AI + pratinjau parser, kontrol pemutaran, pengaturan Ollama, **Live Meeting Log** berwarna per peran, tombol **Interupsi/Catatan User**, **Salin Log**, dan **Unduh Laporan (.md)**.
2. **Kanban** — 3 kolom (Rencana / Berjalan / Selesai), tambah tugas (judul, agen, prioritas), pindah dengan tombol panah, hapus. Tugas di kolom **Berjalan** membuat agen terkait berstatus *bekerja* di kantor 3D dan tersinkron ke HUD.
3. **Cek Fakta** — ekstraksi otomatis baris bertanda `[perlu cari rujukan asli]` dan daftar di bawah judul "Daftar Cek ke Jurnal Asli"; bisa tambah/centang/hapus manual; bilah progres verifikasi; **Salin Checklist**.
4. **Riwayat** — riwayat sesi di `localStorage` (muat kembali ke Log + 3D, atau hapus), **Export Backup (.json)**, **Import Backup (.json)**, dan **Reset Semua Data** (dengan modal konfirmasi kustom).

### Lain-lain
- **HUD real-time**: Agen Aktif (X/4), Mode (Standby / Rapat / Demo / Ollama), Tugas Selesai, Item Cek Fakta.
- **Modal Pengaturan Agen**: ubah nama tampilan, fokus peran, instruksi prompt khusus, dan warna aksen per agen. Perubahan langsung diterapkan ke label, prompt, dan kantor 3D, lalu disimpan.
- **Utilitas**: toast kustom (tanpa `alert()`), modal konfirmasi kustom (tanpa `confirm()`), suara halus Web Audio (default mati), sanitasi XSS pada seluruh input dan hasil tempelan AI, `deltaTime` dibatasi `Math.min(dt, 0.05)`.
- **Responsif**: panel kiri/kanan berubah menjadi laci geser di layar ≤ 1024px.
- **Bahasa**: antarmuka ringkas dalam Bahasa Indonesia.

---

## Struktur Folder

```
.
├── index.html          # Kerangka DOM, importmap Three.js r160, Tailwind CDN
├── css/
│   └── style.css       # Gaya utama gelap glassmorphism + responsif
├── js/
│   ├── config.js       # Konstanta, default agen, builder prompt, skrip demo
│   ├── store.js        # State global, localStorage, backup/import, laporan MD
│   ├── textures.js     # Tekstur prosedural Canvas → CanvasTexture (papan, monitor)
│   ├── scene3d.js      # Scene Three.js: kantor, lampu, kamera, raycast, label
│   ├── agents.js       # Karakter low-poly, animasi jalan/ketik/bicara, halo
│   ├── parser.js       # Parser percakapan 4 agen + ekstraksi cek fakta
│   ├── ollama.js       # Klien API Ollama lokal (cek koneksi, chat)
│   ├── audio.js        # Efek suara Web Audio (default mati)
│   ├── ui.js           # HUD, tab, toast, modal, render daftar (aman XSS)
│   └── app.js          # Orkestrator: event, sesi rapat, Kanban, riwayat
├── .gitignore
├── .nojekyll           # Agar GitHub Pages tidak memproses Jekyll
└── README.md
```

Semua path aset **relatif** (`./css/style.css`, `./js/app.js`) sehingga aman berada di subpath GitHub Pages (`/<nama-repo>/`). Tidak ada bundler dan tidak ada dependensi yang perlu diinstal.

Teknologi: HTML5, CSS3, Tailwind CSS Play CDN (opsional — tampilan utama tetap berfungsi tanpanya), Vanilla JavaScript ES Modules, Three.js `0.160.0` via `<script type="importmap">` (CDN jsDelivr) + `OrbitControls`.

---

## Menjalankan Secara Lokal

Aplikasi memakai **ES Modules**, sehingga **tidak bisa dibuka langsung lewat `file://`** (klik ganda `index.html` akan gagal memuat modul karena kebijakan CORS browser). Gunakan server statis lokal:

### Opsi A — VS Code Live Server (paling mudah)
1. Pasang ekstensi **Live Server** (Ritwick Dey) di VS Code.
2. Buka folder proyek ini (root workspace).
3. Klik kanan `index.html` → **Open with Live Server**.
4. Browser terbuka di `http://127.0.0.1:5500/index.html`.

### Opsi B — Python
```bash
python -m http.server 8000
```
Lalu buka `http://localhost:8000`.

### Opsi C — Node.js (bila tersedia)
```bash
npx serve .
```

> Koneksi internet diperlukan saat pertama kali memuat untuk mengambil Three.js dari CDN jsDelivr dan (opsional) Tailwind CDN. Bila CDN gagal, aplikasi otomatis masuk Mode 2D.

---

## Cara Memakai

### 1. Mode Manual Rp 0 (tanpa API, tanpa biaya)
1. Buka tab **Rapat**, isi **Topik Riset**.
2. Pilih mode **Manual**.
3. Klik **Salin Prompt Rapat (4 Agen)** (atau salin prompt per agen lewat chip di bawahnya).
4. Tempel prompt ke layanan AI chat gratis pilihan Anda, lalu salin jawabannya.
5. Tempel jawaban ke kotak **Tempel Hasil AI** — pratinjau parser akan menampilkan jumlah giliran dan agen yang terdeteksi.
6. Atur kecepatan, klik **Putar Ulang di Kantor 3D**. Agen berjalan ke meja rapat, berbicara bergiliran, gelembung mengikuti karakter, dan papan tulis 3D diperbarui. Baris bertanda `[perlu cari rujukan asli]` otomatis masuk ke tab **Cek Fakta**.
7. Tambahkan catatan Anda lewat **＋ Interupsi**, lalu **Salin Log** atau **Unduh Laporan (.md)**.

Prompt bawaan mewajibkan AI menandai klaim yang butuh verifikasi dengan `[perlu cari rujukan asli]` dan melarang mengarang judul jurnal, penulis, tahun, atau DOI.

### 2. Demo Otomatis
Pilih mode **Demo**, klik **Mulai Demo Otomatis**. Cocok untuk melihat animasi kantor tanpa menempel teks apa pun. Bisa dihentikan dengan **Hentikan Demo**.

### 3. Ollama Lokal (opsional)
1. Pasang [Ollama](https://ollama.com/download) di komputer Anda.
2. Unduh model ringan (contoh):
   ```bash
   ollama pull llama3.2:1b
   ```
3. Pastikan server berjalan:
   ```bash
   ollama serve
   ```
   (Biasanya sudah otomatis berjalan di latar belakang setelah instalasi di Windows/macOS.)
4. Bila browser menolak koneksi karena CORS, set izin origin lalu jalankan ulang Ollama:
   - **Windows (PowerShell):**
     ```powershell
     $env:OLLAMA_ORIGINS="*"; ollama serve
     ```
   - **macOS/Linux:**
     ```bash
     OLLAMA_ORIGINS="*" ollama serve
     ```
   - Atau lebih aman, ganti `*` dengan origin Anda, misalnya `http://localhost:8000,http://127.0.0.1:5500`.
5. Di aplikasi, buka tab **Rapat** → mode **Ollama**, isi Base URL (`http://localhost:11434`) dan Model (`llama3.2:1b`), klik **Cek Koneksi**, lalu **Jalankan Rapat Live**.
6. Bila gagal, aplikasi menampilkan penyebab (server mati, CORS, model belum diunduh, atau halaman HTTPS memanggil HTTP lokal) dan menawarkan fallback ke Mode Manual.

> **Catatan mixed content**: bila aplikasi dibuka via `https://` (mis. GitHub Pages), browser dapat memblokir panggilan ke `http://localhost`. Mode Ollama paling andal saat aplikasi dijalankan lokal (`http://localhost:8000`). Di GitHub Pages, gunakan Mode Manual Rp 0 atau Demo.

---

## Kanban, Cek Fakta, Riwayat & Pengaturan Agen

- **Kanban**: tugas di kolom *Berjalan* membuat agen terkait mengetik di mejanya (status *Bekerja*) dan memperbarui metrik HUD *Tugas Selesai* saat dipindah ke *Selesai*.
- **Cek Fakta**: klik **Ekstrak dari Log** untuk memindai ulang semua pesan, atau tambah item manual. Progres verifikasi tampil di bilah progres dan HUD.
- **Riwayat**: setiap sesi yang selesai tersimpan otomatis (maks. 30 sesi). **Muat** menampilkan kembali log dan memanggil agen ke meja rapat. **Export Backup** mengunduh seluruh data sebagai `.json`; **Import Backup** memulihkannya. **Reset Semua Data** menghapus semuanya setelah konfirmasi.
- **Pengaturan Agen**: klik tombol **⚙ Agen** di topbar atau klik karakter di kanvas 3D. Ubah nama, fokus peran, instruksi khusus (masuk ke prompt), dan warna aksen — langsung diterapkan ke chip prompt, log, meja, karakter, dan papan tulis. Tombol **Reset Agen Ini** mengembalikan default.

---

## Privasi & Data

- Tidak ada server, akun, atau telemetry. Seluruh data (topik, agen, pengaturan, Kanban, cek fakta, riwayat) tersimpan di `localStorage` browser Anda.
- Hasil tempelan AI dan seluruh input di-escape sebelum dirender (anti-XSS).
- Saat memakai Ollama, permintaan dikirim hanya ke alamat lokal yang Anda tentukan.

---

## Deploy ke GitHub Pages

1. Buat repositori public `danial-3d-office` di GitHub, **tanpa** README atau `.gitignore`.
2. Di terminal, dari root proyek:
   ```bash
   git init
   git add .
   git branch -M main
   git commit -m "Initial commit: DANIAL 3D AI Office"
   git remote add origin https://github.com/<username>/danial-3d-office.git
   git push -u origin main
   ```
3. Di GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` → folder `/ (root)` → Save**.
4. Tunggu ±1 menit, lalu buka:
   ```
   https://<username>.github.io/danial-3d-office/
   ```
   File `.nojekyll` sudah disertakan agar folder dan aset statis dilayani apa adanya. Semua path relatif sehingga situs tetap berfungsi di subpath `/<nama-repo>/`.

---

## Pemecahan Masalah

| Gejala | Penyebab & solusi |
| --- | --- |
| Halaman kosong saat dibuka via `file://` | ES Modules diblokir. Jalankan lewat Live Server / `python -m http.server 8000`. |
| Muncul "Mode 2D" di area kantor | WebGL tidak tersedia atau CDN Three.js gagal dimuat. Periksa koneksi/GPU; panel riset tetap berfungsi. |
| Cek Koneksi Ollama gagal | Pastikan `ollama serve` berjalan, model sudah di-`pull`, dan izin CORS diatur via `OLLAMA_ORIGINS`. |
| Rapat live gagal di tengah jalan | Aplikasi otomatis beralih ke Mode Manual dan menyimpan sebagian log ke Riwayat. |
| Respons parse tidak sesuai | Pastikan tiap bagian diawali `Manager:`, `Researcher:`, `Analyst:`, `Fact Checker:`. Variasi `**Nama:**` dan `[Nama]:` juga dikenali; teks tanpa penanda dibagi bergiliran per paragraf. |
| Data hilang | Data hanya tersimpan di browser ini. Gunakan **Export Backup** rutin dan hindari mode privat/penghapusan data situs. |

---

## Lisensi

Bebas dipakai dan dimodifikasi untuk keperluan belajar dan riset. Three.js berlisensi MIT.
