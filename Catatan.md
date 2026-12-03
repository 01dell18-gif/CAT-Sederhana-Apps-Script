# Catatan Teknis & Pedoman Pengembangan — Sistem Ujian Online Sumatif (CAT Sederhana)

Dokumen ini merupakan pedoman teknis lengkap hasil ekstraksi dan analisis kode sumber Google Apps Script (`Code.gs`, `Index.html`) serta struktur database Google Spreadsheet (`Coba CAT`) untuk menjadi acuan pemeliharaan dan pengembangan (*update*) selanjutnya.

---

## 1. Identitas & Metadata Proyek

### A. Proyek Google Apps Script
| Atribut | Nilai |
|---|---|
| **Nama Proyek** | `Soal Coba CAT2a` |
| **Script ID** | `1zaYj04J3JX23UJzpRUVSnl05-cJsYG_pJUmKITVwobTiqM-Dp8VAYzHO` |
| **URL Editor** | https://script.google.com/u/0/home/projects/1zaYj04J3JX23UJzpRUVSnl05-cJsYG_pJUmKITVwobTiqM-Dp8VAYzHO/edit |
| **Akun Pemilik** | `Kade Ferry Apriyana (ferryxz@smkn1klk.sch.id)` |
| **Tipe Binding** | Container-bound ke Google Spreadsheet `Coba CAT` (`SpreadsheetApp.getActiveSpreadsheet()`) |
| **File dalam Proyek** | `Code.gs` (318 baris, 11.537 karakter) dan `Index.html` (638 baris, 25.565 karakter) |
| **Runtime** | Chrome V8 aktif (`checked`) |
| **Zona Waktu** | `(GMT+08:00) Waktu Standar Singapura – Singapura` |
| **Logging & GCP** | Cloud logging exception aktif (`checked`), GCP Project: `Default` |
| **Manifes `appsscript.json`** | Tersembunyi di editor (*Show `appsscript.json` manifest file in editor* tidak dicentang) |
| **Library / Services / Script Properties** | Tidak ada (kosong) |

### B. Informasi Deployment Web App
- **Total Deployment Aktif:** 7 deployment (`v3.0`, `okcat`, `Tanpa judul` x4, `ca`), tanpa deployment yang diarsipkan.
- **Deployment Aktif Terbaru (`v3.0`):**
  - **Versi:** `Versi 7` (26 Agu 2026, pukul 21.27)
  - **Deskripsi:** `v3.0`
  - **Deployment ID:** `AKfycbzmcrccT64CmDy5hcSJB_vcCN4BhNQuHwEcwceNqDz5IoFSIh_UtaYzX27N8-qT3MBvQw`
  - **Web App URL:** https://script.google.com/macros/s/AKfycbzmcrccT64CmDy5hcSJB_vcCN4BhNQuHwEcwceNqDz5IoFSIh_UtaYzX27N8-qT3MBvQw/exec
  - **Library URL:** https://script.google.com/macros/library/d/1zaYj04J3JX23UJzpRUVSnl05-cJsYG_pJUmKITVwobTiqM-Dp8VAYzHO/7
  - **Jalankan sebagai (*Execute as*):** `Saya (ferryxz@smkn1klk.sch.id)`
  - **Yang memiliki akses (*Who has access*):** `Siapa saja` (*Anyone*)

### C. Database Google Spreadsheet & Salinan Lokal
| Atribut | Nilai |
|---|---|
| **Judul Spreadsheet** | `Coba CAT` |
| **Spreadsheet ID** | `1BR0IlRZ3vZVl5JeYQ6EAfjXfGGEVDUY8jByJr7yMqPk` |
| **URL Spreadsheet** | https://docs.google.com/spreadsheets/d/1BR0IlRZ3vZVl5JeYQ6EAfjXfGGEVDUY8jByJr7yMqPk/edit |
| **Status Akses** | Dibagikan (*Anyone with the link can access*) |
| **File Lokal Workspace** | `Code.gs` (salinan verbatim 318 baris), `Index.html` (salinan verbatim 638 baris), `Catatan.md` (pedoman ini) |

---

## 2. Arsitektur Sistem & Alur Aplikasi (*End-to-End Flow*)

Aplikasi dibangun menggunakan arsitektur **3 lapis (*3-tier serverless web app*)** di ekosistem Google Workspace:
1. **Frontend SPA (`Index.html`)**: Disajikan melalui `HtmlService.createTemplateFromFile('Index')`. Seluruh tampilan (*Loading*, *Login*, *Petunjuk*, *Ujian*, *Hasil*, dan *Modal Alert*) berada dalam satu halaman HTML dengan perpindahan layar berbasis DOM (`showScreen()`).
2. **Backend RPC (`Code.gs`)**: Berkomunikasi secara asinkron dengan frontend menggunakan `google.script.run`. Bertugas membaca pengaturan, daftar kelas/murid, merakit & mengacak soal, serta menilai dan menulis hasil ujian.
3. **Database (`Google Sheets — Coba CAT`)**: Menyimpan konfigurasi ujian (`Pengaturan`), daftar peserta (`Data-Murid`), bank soal (`Soal1`, `Soal2`, `Soal3`), rekap nilai (`Jawaban-Murid`), dan rincian jawaban per murid pada tab sheet dinamis bernama `<Nama Murid>`.

```mermaid
flowchart TD
    A["Buka Web App URL (/exec)"] --> B["doGet() -> Render Index.html"]
    B --> C["screen-loading: Panggil getInitialData()"]
    C --> D["screen-login: Tampilkan Sekolah, Mapel, Dropdown Kelas"]
    D --> E["Pilih Kelas -> Panggil getStudentsByClass(kelas)"]
    E --> F["Klik Login -> Validasi Input, Password & Jadwal di Client"]
    F -->|Tidak Valid| G["Popup Modal Peringatan"]
    F -->|Valid| H["Panggil getExamQuestions()"]
    H --> I{"checkExamAccessTime() di Server"}
    I -->|Ditolak| J["Throw Error -> Popup Gagal Memuat Soal -> Kembali ke Login"]
    I -->|Diizinkan| K["screen-instructions: Tampil Petunjuk & Aturan Anti-Curang"]
    K --> L["Klik Mulai Menjawab -> startExam()"]
    L --> M["screen-exam: Fullscreen, Anti-Cheat Guard & Timer Mundur"]
    M --> N{"Pemicu Selesai?"}
    N -->|Klik Selesai + Konfirmasi| O["autoSubmitExam('Selesai Normal')"]
    N -->|Timer Habis <= 0| P["autoSubmitExam('Waktu Habis')"]
    N -->|Pelanggaran >= 4x| Q["autoSubmitExam('Didiskualifikasi: Pelanggaran Ke-4...')"]
    O --> R["Panggil submitAnswers(payload)"]
    P --> R
    Q --> R
    R --> S["Simpan ke 'Jawaban-Murid' & Sheet '<studentName>'"]
    S --> T["screen-result: Tampilkan Nilai Akhir, Benar, Total, Status"]
```

---

## 3. Analisis Lengkap Backend (`Code.gs` — 318 baris)

Seluruh fungsi backend berada di `Code.gs` dan berjalan di Google Apps Script V8 runtime dengan hak akses akun pemilik (`ferryxz@smkn1klk.sch.id`).

| Fungsi | Baris | Parameter | Output / Return | Peran & Cara Kerja |
|---|---|---|---|---|
| `doGet()` | 7–13 | - | `HtmlOutput` | Entry point Web App. Merender `Index.html` dengan judul `Ujian Online Sumatif`, meta `viewport`, dan `XFrameOptionsMode.ALLOWALL` (dapat di-embed di `<iframe>`). |
| `formatDateToYMD(dateObj)` | 16–24 | `dateObj` | `string` (`YYYY-MM-DD`) | Mengonversi objek tanggal Sheets ke format ISO tanggal `YYYY-MM-DD`. Jika gagal parse, mengembalikan string asal yang di-trim. |
| `formatTimeToHM(timeObj)` | 27–39 | `timeObj` | `string` (`HH:mm`) | Mengonversi objek `Date` (jam dari Google Sheets) atau string `H:m` menjadi format 2 digit `HH:mm`. |
| `checkExamAccessTime(tanggalStr, waktuMulaiStr, waktuSelesaiStr)` | 42–75 | `tanggalStr`, `waktuMulaiStr`, `waktuSelesaiStr` | `{ allowed: boolean, message?: string }` | Memvalidasi tanggal hari ini dan rentang jam server terhadap jadwal di `Pengaturan`. Membandingkan string `HH:mm` secara leksikal. |
| `setupDatabaseSheets()` | 78–106 | - | `void` | Fungsi utilitas manual untuk inisialisasi 6 sheet wajib (`Pengaturan`, `Data-Murid`, `Jawaban-Murid`, `Soal1`, `Soal2`, `Soal3`) beserta header dan baris default `Pengaturan` jika masih kosong. |
| `getInitialData()` | 109–130 | - | `{ settings, listKelas }` | Mengambil `Pengaturan!A2:I2` dan daftar kelas unik terurut dari `Data-Murid!A2:B`. **Catatan:** ikut mengirim `settings.password` ke client. |
| `getStudentsByClass(kelas)` | 133–138 | `kelas` (`string`) | `string[]` | Mengambil semua nama murid pada kolom A `Data-Murid` yang kolom B-nya persis sama dengan `kelas`, lalu mengurutkan alfabetis (`.sort()`). |
| `shuffleArray(array)` | 140–147 | `array` | `Array` baru | Implementasi algoritma *Fisher-Yates shuffle* secara *immutable* (`[...array]`). |
| `shuffleOptionsAndRemapAnswer(rawOptions, rawAnswer, isPGK)` | 149–180 | `rawOptions`, `rawAnswer`, `isPGK` (`boolean`) | `{ options, answer }` | Mengacak posisi opsi non-kosong (`A`–`E`), melabeli ulang berurutan mulai `A`, lalu memetakan ulang huruf kunci jawaban (`answer`) ke label barunya. Untuk PGK, memecah string jawaban dengan koma (`,`), me-remap tiap huruf, mengurutkan, lalu menggabung kembali dengan `,`. |
| `getExamQuestions()` | 183–250 | - | `Question[]` | Memverifikasi jadwal via `checkExamAccessTime()`, membaca `Soal1` (PG), `Soal2` (PGK), dan `Soal3` (BS). Mengacak opsi PG & PGK, mengacak masing-masing pool soal, **menjamin minimal 1 soal dari setiap tipe yang tidak kosong** (`poolPG.pop()`, `poolPGK.pop()`, `poolBS.pop()`), mengisi sisa kuota hingga `targetTotal` (`Pengaturan!D2`), lalu mengacak urutan akhir seluruh soal terpilih. |
| `submitAnswers(payload)` | 253–318 | `payload` (`studentName`, `studentClass`, `userAnswers`, `questions`, `cheatStatus`) | `{ correctCount, totalQuestions, finalScore, cheatStatus }` | Menilai jawaban siswa terhadap `questions[i].answer` yang dikirim di payload, menghitung `finalScore = Math.round((correctCount / totalQuestions) * 100)`, menambah 1 baris rekap ke `Jawaban-Murid`, lalu membuat atau menimpa (*overwrite* dengan `clearContents()`) sheet bernama `studentName` berisi rincian nomor, soal, opsi A–E, jawaban murid, dan status `BENAR`/`SALAH`. |

### Poin Penting Logika Backend
1. **Seleksi Soal Campuran (`getExamQuestions`)**: Jika `Soal1`, `Soal2`, dan `Soal3` semuanya terisi, siswa dipastikan mendapat minimal 1 PG, 1 PGK, dan 1 BS asalkan `Jumlah Soal` $\ge 3$. Sisa kuota diambil acak dari gabungan sisa ketiga bank soal.
2. **Penilaian PGK (`submitAnswers`)**: Membandingkan jawaban sebagai string huruf terurut dipisah koma tanpa memedulikan huruf besar/kecil (mis. `A,D,E`). Tidak ada sistem nilai parsial (*all-or-nothing*).
3. **Sheet BS (`Soal3`)**: Opsi di `getExamQuestions()` selalu `{ 'Benar': 'Benar', 'Salah': 'Salah' }` (title-case), sedangkan saat pencatatan rincian di sheet murid ditulis `A = 'Benar'`, `B = 'Salah'`, `C/D/E = '-'`. Perbandingan jawaban memakai `.toUpperCase()`, sehingga kunci `BENAR`/`SALAH` di sheet maupun `Benar`/`Salah` dari UI sama-sama cocok.

---

## 4. Analisis Lengkap Frontend (`Index.html` — 638 baris)

### A. Dependensi & Tampilan (CSS)
- **Font & Ikon Eksternal:**
  - Google Fonts `Inter` (`400, 500, 600, 700`).
  - `https://unpkg.com/lucide@latest` (diinisialisasi ulang via `lucide.createIcons()` saat load, buka modal, dan halaman hasil).
- **Tema & Layout:**
  - CSS Variables (`--primary: #0284c7`, `--secondary: #10b981`, `--danger: #ef4444`, `--warning: #f59e0b`).
  - `user-select: none` pada `body` untuk menghambat penyalinan teks soal.
  - Header *sticky* menampilkan logo sekolah (`#school-logo`), nama sekolah (`#school-name`), mapel (`#subject-name`), dan badge timer (`#timer-box`).
  - Grid ujian `.exam-layout` menggunakan `grid-template-columns: 1fr 300px` pada desktop dan menjadi 1 kolom di layar `<= 768px`. Grid navigasi soal memakai 5 kolom (`repeat(5, 1fr)`).

### B. Manajemen State Global (JavaScript)
| Variabel | Tipe | Fungsi |
|---|---|---|
| `appSettings` | `Object` | Menyimpan objek `settings` dari `getInitialData()`. |
| `questionsData` | `Array` | Daftar soal beserta opsi dan kunci jawaban dari `getExamQuestions()`. |
| `userAnswers` | `Object` | Map `{ [index]: 'A' | ['A','B'] | 'Benar' }`. |
| `currentIndex` | `number` | Indeks soal yang sedang aktif ditampilkan (mulai `0`). |
| `selectedStudent` | `Object` | `{ class, name }` peserta yang login. |
| `timerInterval`, `totalTimeSeconds` | `number` | Referensi `setInterval` 1 detik dan sisa waktu ujian (detik). |
| `cheatCount`, `cheatLog` | `number`, `string[]` | Jumlah pelanggaran (maksimal 3 peringatan, ke-4 auto-submit) dan log waktu pelanggaran. |
| `isExamActive`, `isModalOpen` | `boolean` | Flag status aktif ujian dan lock modal agar event blur/visibility tidak memicu pelanggaran ganda saat modal terbuka. |

### C. Mekanisme Fitur Utama Frontend
1. **Layar & Alur UI (`showScreen`)**: Mengelola 5 container (`screen-loading`, `screen-login`, `screen-instructions`, `screen-exam`, `screen-result`).
2. **Validasi Login & Jadwal (`processLogin`)**:
   - Memeriksa kelengkapan `kelas`, `nama`, `password`.
   - Membandingkan `password === appSettings.password` di sisi client.
   - Memeriksa `tanggalUjian`, `waktuMulai`, `waktuSelesai` menggunakan jam perangkat pengguna (`getTodayYMD()`, `getTodayHM()`), lalu memanggil `getExamQuestions()` yang kembali memeriksa jadwal di server.
3. **Render Gambar Otomatis (`parseContentWithImages`)**:
   - Mendeteksi semua substring `https?://[^\s<]+` di teks soal maupun opsi jawaban dan menggantinya langsung menjadi `<br><img src="..." class="rendered-img" alt="Gambar Soal" onerror="this.style.display='none';"><br>`.
4. **Kunci Tombol Submit (`checkSubmitRequirement`)**:
   - Tombol `Selesai Ujian` (`#btn-submit`) berstatus `disabled` selama jumlah soal yang memiliki jawaban valid kurang dari `questionsData.length`. Namun saat timer habis atau pelanggaran ke-4 terjadi, `autoSubmitExam()` tetap mengirim jawaban yang sudah terisi meskipun belum lengkap.
5. **Sistem Anti-Curang (`setupAntiCheatGuard` & `triggerCheatViolation`)**:
   - Memaksa mode layar penuh (`requestFullScreenMode()`) saat ujian dimulai dan setiap kali menutup modal peringatan (`closePopupModal()`).
   - Memantau 3 event:
     1. `document` `visibilitychange` (`document.hidden === true`) -> pindah tab / minimize / ganti aplikasi.
     2. `window` `blur` -> fokus keluar dari window browser.
     3. `window` `resize` (`window.innerHeight / window.screen.height < 0.75`) -> deteksi *split-screen*.
   - Pelanggaran 1–3 memunculkan popup peringatan; pelanggaran ke-4 langsung mengeksekusi `autoSubmitExam('Didiskualifikasi: Pelanggaran Ke-4 (...)')`.
   - `closePopupModal()` memberi jeda `500ms` sebelum `isModalOpen = false` untuk mencegah event `blur`/`resize` susulan saat transisi fullscreen.

---

## 5. Skema & Analisis Database Google Spreadsheet (`Coba CAT`)

### A. Ringkasan Semua Tab Sheet (7 Tab)
| Urutan | Nama Tab | `gid` | Baris Non-Kosong | Dipakai `Code.gs`? | Fungsi |
|---|---|---|---|---|---|
| 1 | `Link` | `765988480` | 2 (tanpa header) | Tidak | Catatan link Web App & status prompt |
| 2 | `Jawaban-Murid` | `0` | 1 (header saja, 0 data) | Ya (tulis) | Rekap nilai & status kecurangan tiap peserta |
| 3 | `Data-Murid` | `758909189` | 21 (1 header + 20 murid) | Ya (baca) | Master daftar kelas dan nama murid |
| 4 | `Soal1` | `1919747444` | 3 (1 header + 2 soal) | Ya (baca) | Bank soal Pilihan Ganda (PG) |
| 5 | `Soal2` | `27829138` | 3 (1 header + 2 soal) | Ya (baca) | Bank soal Pilihan Ganda Kompleks (PGK) |
| 6 | `Soal3` | `1708539470` | 4 (1 header + 3 soal) | Ya (baca) | Bank soal Benar / Salah (BS) |
| 7 | `Pengaturan` | `688764203` | 2 (1 header + 1 baris config) | Ya (baca) | Konfigurasi identitas, password, timer, jadwal |
| *Dinamis* | `<Nama Murid>` | *(dibuat saat submit)* | 0 saat ini | Ya (tulis) | Rincian jawaban per soal milik masing-masing murid |

### B. Detail Skema & Data Aktual Per Sheet

#### 1. `Pengaturan` (`gid=688764203`)
Membaca baris ke-2 (`A2:I2`) berdasarkan **indeks posisi kolom** (`pData[0..8]`). Header baris 1 berwarna kuning tanpa *merged cells*.

| Kolom | Index | Header Aktual di Sheet | Header di `setupDatabaseSheets()` | Tipe `gviz` | Nilai Aktual Baris 2 |
|---|---|---|---|---|---|
| `A` | `0` | `Mapel` | `Mapel` | `string` | `Mapel Uji Coba Gambar+Sheet Jawaban Lengkap+Acak Opsi Soal` |
| `B` | `1` | `Password` | `Password` | `number` | `12345` (dikonversi ke `String`) |
| `C` | `2` | `Timer` | `Timer` | `number` | `2` (dalam satuan menit) |
| `D` | `3` | `Jumlah Soal` | `Jumlah Soal` | `number` | `7` |
| `E` | `4` | `Sekolah` | `Sekolah` | `string` | `SMK Negeri FYJ Channel` |
| `F` | `5` | `Logo` | `Logo` | `string` | `https://drive.google.com/thumbnail?id=1qv7_i35O13o43Q7wwQpeh4ed0j0ZFIR5` |
| `G` | `6` | `Tanggal Aktif` | `Tanggal Ujian` | `date` | `2026-10-06` (`Date(2026,9,6)`) |
| `H` | `7` | `Waktu Mulai format 24 jam` | `Waktu Mulai` | `datetime` | `07:30` (`Date(1899,11,30,7,30,0)`) |
| `I` | `8` | `Waktu Selesai format 24 jam` | `Waktu Selesai` | `datetime` | `13:30` (`Date(1899,11,30,13,30,0)`) |

> [!NOTE]
> Terdapat perbedaan nama header pada kolom `G`, `H`, dan `I` antara sheet live (`Tanggal Aktif`, `Waktu Mulai format 24 jam`, `Waktu Selesai format 24 jam`) dengan yang dibuat oleh fungsi `setupDatabaseSheets()` (`Tanggal Ujian`, `Waktu Mulai`, `Waktu Selesai`). Aplikasi tetap berjalan normal karena `Code.gs` membaca `Pengaturan!A2:I2` berdasarkan posisi kolom (`pData[0..8]`), bukan nama header.

#### 2. `Data-Murid` (`gid=758909189`)
- **Header (`A1:B1`):** `Nama Murid` | `Kelas`
- **Isi Saat Ini:** 20 baris data (`Murid 01` s.d. `Murid 20`), seluruhnya pada kelas `XI DKV 2` (1 kelas unik).

#### 3. `Jawaban-Murid` (`gid=0`)
- **Header (`A1:G1`):** `Timestamp` | `Nama Murid` | `Kelas` | `Skor Benar` | `Total Soal` | `Nilai Akhir` | `Status Kecurangan`
- **Isi Saat Ini:** 0 baris data (baru header). Setiap submit menambah 1 baris via `appendRow()`.

#### 4. `Soal1` (`gid=1919747444`) — Pilihan Ganda (PG)
- **Header (`A1:G1`):** `Soal` | `A` | `B` | `C` | `D` | `E` | `Jawaban`
- **Format Kunci:** 1 huruf (`A`/`B`/`C`/`D`/`E`).
- **Isi Saat Ini:** 2 soal tentang grafis vektor/bitmap dan pengaturan dokumen CorelDRAW (keduanya berkunci `B`).

#### 5. `Soal2` (`gid=27829138`) — Pilihan Ganda Kompleks (PGK)
- **Header (`A1:G1`):** `Soal` | `A` | `B` | `C` | `D` | `E` | `Jawaban`
- **Format Kunci:** Beberapa huruf dipisah koma, contoh aktual: `B, D, E` dan `A, D, E`.
- **Isi Saat Ini:** 2 soal tentang karakteristik vektor dan pengaturan cetak poster CorelDRAW.
- **Catatan Konten:** Baris 2 kolom `A` mengandung teks LaTeX `($10 \times 5$ meter)` yang saat ini masih tampil sebagai teks biasa di UI.

#### 6. `Soal3` (`gid=1708539470`) — Benar / Salah (BS)
- **Header (`A1:B1`):** `Soal` | `Jawaban`
- **Format Kunci:** `BENAR` atau `SALAH` (tidak peka huruf besar/kecil).
- **Isi Saat Ini:** 3 soal (2 soal pertama menyertakan URL gambar Google `encrypted-tbn0.gstatic.com` yang otomatis dirender menjadi `<img>`, berkunci `SALAH` dan `BENAR`; soal ke-3 berupa teks berkunci `SALAH`).

#### 7. `Link` (`gid=765988480`)
- **Struktur:** 3 kolom tanpa header (`A`: nomor, `B`: checkbox boolean, `C`: catatan teks/URL).
- **Isi:** Baris 1 berisi URL Web App deployment `v3.0`, baris 2 berisi `Promt Coba CAT OK`. Tidak diakses oleh `Code.gs`.

#### 8. Sheet Dinamis `<Nama Murid>`
- **Header (`A1:I1`):** `No` | `Soal` | `A` | `B` | `C` | `D` | `E` | `Jawaban Murid` | `Keterangan Jawaban Murid (Benar/Salah)`
- **Perilaku:** Dibuat otomatis saat `submitAnswers()` dipanggil jika sheet dengan nama murid tersebut belum ada, atau dikosongkan (`clearContents()`) lalu ditulis ulang jika sudah ada.

---

## 6. Hasil Audit Teknis: Keamanan, Bug, & Keterbatasan Saat Ini

### A. Keamanan (*Critical*)
1. **Password Ujian Terekspos ke Client (`Code.gs:115`, `Index.html:328`)**
   - `getInitialData()` mengirim `settings.password` dalam bentuk plaintext ke browser, dan `processLogin()` memeriksa `password !== appSettings.password` di JavaScript client. Pengguna yang membuka *DevTools > Network* atau *Console* dapat membaca password secara langsung.
2. **Kunci Jawaban Terekspos & Penilaian Berbasis Payload Client (`Code.gs:199-231, 260-285`)**
   - `getExamQuestions()` mengirimkan properti `answer` pada setiap objek soal ke browser (`questionsData`).
   - Saat submit, `submitAnswers(payload)` menghitung skor menggunakan `questions` (beserta `q.answer` dan `q.options`) yang dikirim kembali oleh browser, bukan memverifikasi ulang terhadap database server. Kondisi ini rentan terhadap inspeksi kunci jawaban maupun pemalsuan payload skor via browser console.

### B. Reliabilitas & *Concurrency*
3. **Tidak Ada `LockService` pada `submitAnswers()` (`Code.gs:253-317`)**
   - Jika puluhan murid menekan *Selesai Ujian* atau terkena *timer habis* pada detik yang sama, `appendRow()` dan operasi pembuatan/penulisan sheet dapat mengalami *race condition* atau kegagalan tulis.
4. **Ketidakhadiran `.withFailureHandler()` pada Pemanggilan RPC Krusial (`Index.html:271, 310, 581`)**
   - `getInitialData()`, `getStudentsByClass()`, dan terutama `submitAnswers()` tidak memiliki `.withFailureHandler(...)`. Jika koneksi internet putus atau kuota/lock server gagal saat `submitAnswers()`, siswa akan terjebak selamanya di `screen-loading` dengan timer sudah berhenti dan jawaban tidak tersimpan.
5. **Tidak Ada Proteksi Pengerjaan Ganda & Risiko Penimpaan Data (`Code.gs:307-314`)**
   - Murid dapat me-refresh halaman setelah selesai atau di tengah ujian dan login ulang. Jika login ulang dan submit lagi, baris baru ditambahkan di `Jawaban-Murid`, sementara sheet `<studentName>` langsung di-`clearContents()` sehingga detail jawaban sebelumnya tertimpa.
6. **Skalabilitas & Validasi Nama Sheet Per Murid (`Code.gs:307`)**
   - Jika ada 2 murid bernama sama di kelas berbeda, keduanya akan menimpa sheet yang sama (`ss.getSheetByName(studentName)`).
   - Jika nama murid mengandung karakter terlarang nama sheet Google Sheets (`: \ / ? * [ ]`) atau melebihi batas panjang, `ss.insertSheet(studentName)` akan melempar exception dan menggagalkan proses submit.
   - Ratusan tab sheet dalam satu file Spreadsheet juga memperlambat waktu buka dan performa Apps Script.
7. **Potensi Pembagian Nol (`NaN`) (`Code.gs:301`)**
   - Jika seluruh sheet soal kosong (`questions.length === 0`), `Math.round((correctCount / totalQuestions) * 100)` menghasilkan `NaN`.

### C. Bug UI/UX & *Edge Case*
8. **Markdown Mentah di HTML (`Index.html:174`)**
   - Tertulis `Pelanggaran **ke-4 kalinya** akan langsung...` sehingga tanda bintang `**` tampil literal di halaman petunjuk (seharusnya menggunakan tag `<strong>ke-4 kalinya</strong>`).
9. **Parsing URL Terlalu Agresif & Tanpa HTML Escaping (`Index.html:392-397`)**
   - `parseContentWithImages()` mencocokkan semua URL `https?://...` (bukan hanya ekstensi gambar atau domain gambar tertentu) menjadi tag `<img>` dan memasukkannya langsung ke `.innerHTML` tanpa sanitasi HTML. Teks soal yang mengandung `<` atau `>` (misalnya rumus perbandingan atau tag HTML) berisiko terpotong atau dirender sebagai elemen HTML.
10. **Rumus LaTeX Tidak Ter-render (`Soal2` baris 2)**
    - Teks `($10 \times 5$ meter)` di `Soal2` tampil mentah karena belum ada library *math renderer* seperti KaTeX/MathJax di `Index.html`.
11. **Re-render Penuh Saat Memilih Opsi (`Index.html:449-461`)**
    - `handleOptionSelect()` memanggil `renderQuestion(currentIndex)` secara penuh, sehingga konten soal dan gambar `<img class="rendered-img">` dimuat/di-render ulang setiap kali siswa mengklik pilihan jawaban.
12. **Ketergantungan Jam Perangkat Client & Label Zona Waktu (`Index.html:274-295, 336-369`)**
    - Validasi awal jadwal di `processLogin()` memakai `new Date()` dari perangkat siswa (bisa dimanipulasi atau berbeda zona waktu), meskipun untungnya `getExamQuestions()` di server tetap memvalidasi ulang berdasarkan zona waktu server (`GMT+08:00`). Selain itu, pesan jadwal di `Code.gs` dan `Index.html` menulis `WIB/WITA` secara *hardcoded*.
13. **Sensitivitas Anti-Cheat di Perangkat Mobile (`Index.html:521-540`)**
    - Event `resize` memeriksa `window.innerHeight / window.screen.height < 0.75`. Di smartphone, kemunculan *address bar* browser, keyboard virtual, atau rotasi layar berpotensi memicu false-positive split-screen. Selain itu, `requestFullscreen()` tidak didukung penuh pada browser iOS Safari.
14. **Ketergantungan CDN `lucide@latest` Tanpa Pin Versi (`Index.html:8`)**
    - Menggunakan `@latest` dari `unpkg.com` berisiko mengalami perubahan breaking di masa depan atau gagal menampilkan ikon jika jaringan sekolah memblokir/lambat mengakses `unpkg.com`.

---

## 7. Pedoman Operasional & Checklist Update (Untuk Pengembangan Selanjutnya)

### A. Aturan Wajib Saat Mengedit Google Spreadsheet (`Coba CAT`)
Agar aplikasi tidak error sebelum ada perubahan kode:
1. **Jangan ubah nama 6 tab utama**: `Pengaturan`, `Data-Murid`, `Jawaban-Murid`, `Soal1`, `Soal2`, `Soal3` (bersifat *case-sensitive* dan peka tanda hubung `-`).
2. **Jangan ubah urutan kolom `Pengaturan` (`A` s.d. `I`)**:
   - `A`: Nama Mapel
   - `B`: Password Ujian (angka/teks)
   - `C`: Timer dalam **menit** (angka bulat)
   - `D`: Jumlah Soal yang akan diambil (angka bulat)
   - `E`: Nama Sekolah
   - `F`: URL Logo (opsional)
   - `G`: Tanggal Aktif (format sel Date `YYYY-MM-DD`, mis. `2026-10-06`)
   - `H`: Waktu Mulai 24 jam (format Time `HH:mm`, mis. `07:30`)
   - `I`: Waktu Selesai 24 jam (format Time `HH:mm`, mis. `13:30`)
   *(Catatan: Jika ingin membiarkan ujian dibuka kapan saja untuk uji coba tanpa cek jadwal, kosongkan sel `G2`, `H2`, dan `I2`.)*
3. **Aturan penulisan Bank Soal (`Soal1`, `Soal2`, `Soal3`)**:
   - Kolom `A` tidak boleh kosong (baris dengan kolom `A` kosong akan dilewati).
   - `Soal1` (PG): Kolom `B`–`F` opsi `A`–`E` (opsi kosong tidak ditampilkan), Kolom `G` berisi 1 huruf (`A`–`E`).
   - `Soal2` (PGK): Kolom `B`–`F` opsi `A`–`E`, Kolom `G` berisi daftar huruf dipisah koma, mis. `A, D, E`.
   - `Soal3` (BS): Kolom `A` berisi soal, Kolom `B` berisi `BENAR` atau `SALAH`.
   - **Gambar dalam soal/opsi**: Tempelkan URL gambar langsung (`https://...`) dipisahkan spasi dari teks biasa agar `parseContentWithImages()` merendernya menjadi `<img>`.
4. **Aturan `Data-Murid`**: Hindari nama murid duplikat antar kelas dan hindari karakter `: \ / ? * [ ]` pada nama murid karena digunakan sebagai nama tab sheet hasil.

### B. Prosedur Deploy Saat Mengupdate Kode Apps Script
1. Lakukan perubahan pada `Code.gs` atau `Index.html` di editor Apps Script (`Soal Coba CAT2a`), lalu simpan (`Ctrl+S`).
2. **Jangan membuat deployment baru** setiap kali update (saat ini sudah terdapat 7 deployment aktif yang menumpuk). Gunakan alur update versi pada deployment utama (`v3.0`) agar **Web App URL (`/exec`) tetap sama**:
   - Klik **Deploy** > **Kelola deployment** (*Manage deployments*).
   - Pilih deployment aktif `v3.0` (`AKfycbzmcrccT64CmDy5hcSJB_vcCN4BhNQuHwEcwceNqDz5IoFSIh_UtaYzX27N8-qT3MBvQw`).
   - Klik ikon **Edit** (pensil) di kanan atas.
   - Pada dropdown **Versi**, pilih **Versi baru** (*New version*), isi deskripsi perubahan (mis. `v3.1 - Perbaikan keamanan & LockService`).
   - Pastikan **Jalankan sebagai** = `Saya` dan **Yang memiliki akses** = `Siapa saja`, lalu klik **Deploy**.
3. Jika suatu saat menambah fungsi baru yang mengubah cakupan izin Google (OAuth scope), jalankan fungsi tersebut sekali dari editor untuk memicu persetujuan otorisasi ulang.
4. Uji Web App URL di tab Incognito setelah deploy untuk memastikan tidak ada error cache atau izin.

### C. Prioritas Roadmap Pengembangan (*Update*)

#### Prioritas P0 — Wajib Segera (Keamanan & Stabilitas Data)
- [ ] **Pindahkan validasi password ke server**: Hapus `password` dari respons `getInitialData()`, buat fungsi verifikasi login di `Code.gs` (mis. `verifyLoginAndGetQuestions(kelas, nama, password)`).
- [ ] **Pindahkan kunci jawaban & penilaian ke server**: Jangan kirim `answer` ke client; simpan atau rekonstruksi pemetaan soal+opsi teracak (mis. menggunakan `CacheService` per sesi/token ujian atau seed terenkripsi) lalu hitung skor murni di `Code.gs`.
- [x] **Tambahkan `LockService.getScriptLock()` pada `submitAnswers()`** untuk mencegah bentrok penulisan Spreadsheet saat banyak murid submit bersamaan *(sudah diterapkan pada v3.1, sekaligus guard `totalQuestions > 0`)*.
- [ ] **Tambahkan `.withFailureHandler()`** pada semua `google.script.run` (khususnya `submitAnswers()` dengan tombol *Coba Kirim Ulang* agar jawaban murid tidak hilang saat koneksi terputus).
- [x] **Perbaiki typo HTML** `**ke-4 kalinya**` di `Index.html` menjadi `<strong>ke-4 kalinya</strong>` *(sudah diperbaiki pada v3.2)* serta guard `totalQuestions > 0` sebelum membagi di `Code.gs`.

#### Prioritas P1 — Penting (Integritas Ujian & UX)
- [x] **Proteksi ujian ganda**: Cek di `Jawaban-Murid` apakah kombinasi `Nama Murid + Kelas` sudah pernah submit sebelum mengizinkan masuk ujian *(diterapkan pada v3.4: murid yang sudah selesai disembunyikan dari dropdown `Nama Murid` & dicek ulang di `getExamQuestions`/`submitAnswers`)*.
- [ ] **Auto-save jawaban sementara di `localStorage`**: Simpan `userAnswers` dan sisa waktu lokal per sesi murid agar jika browser tidak sengaja tertutup/refresh sebelum submit, progres tidak hilang total.
- [ ] **Ubah struktur detail jawaban**: Pertimbangkan menyimpan detail jawaban ke satu sheet terpusat (`Detail-Jawaban`) dengan kolom `Timestamp | Nama Murid | Kelas | No | ...` daripada membuat 1 tab per murid (menghindari batas performa, bentrok nama kembar, dan error karakter ilegal `: \ / ? * [ ]`).
- [ ] **Optimasi render opsi jawaban**: Saat memilih opsi (`handleOptionSelect`), perbarui kelas `.selected` dan radio/checkbox saja tanpa merender ulang elemen gambar di `#question-content`.
- [ ] **Sinkronisasi waktu client-server**: Kirim `serverTimeMs` dari `getInitialData()` agar pengecekan jadwal di client tidak bergantung pada jam perangkat murid.

#### Prioritas P2 — Pengembangan Lanjutan (Fitur)
- [ ] **Dukungan rumus matematika (KaTeX)** di `Index.html` agar ekspresi seperti `($10 \times 5$ meter)` di `Soal2` tampil rapi.
- [ ] **Sanitasi HTML & deteksi URL gambar yang lebih aman** di `parseContentWithImages()` (escape karakter `< > &` sebelum menyisipkan tag `<img>`).
- [ ] **Pengaturan proporsi soal & bobot nilai** per jenis soal (`Soal1` PG, `Soal2` PGK, `Soal3` BS) di sheet `Pengaturan`, serta dukungan nilai parsial untuk PGK.
- [ ] **Pin versi Lucide Icons** (mis. `lucide@0.460.0`) atau gunakan inline SVG untuk ikon penting agar tidak bergantung penuh pada `@latest`.

---

## 8. Pembaruan Versi `v3.1` — Dashboard Admin (`?page=admin`) & Integrasi GitHub

### A. Ringkasan Fitur Baru
- **Routing Multi-Halaman via Query Parameter (`doGet(e)`)**:
  - Akses tanpa parameter (`.../exec`) tetap menampilkan halaman ujian murid (`Index.html`).
  - Akses dengan `?page=admin` (`.../exec?page=admin`) menampilkan **Dashboard Admin** dari file terpisah [`Admin.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/Admin.html).
- **Keamanan & Akses Admin**:
  - Seluruh fungsi backend admin (`admin*`) memverifikasi password di sisi server melalui `verifyAdminPassword_(adminPass)`.
  - Password disimpan pada `PropertiesService.getScriptProperties()` dengan key `ADMIN_PASSWORD` (default bawaan: `admin123`, dapat diganti langsung dari menu *Ganti Password Admin* di sidebar).
  - Seluruh operasi tulis/ubah/hapus menggunakan `LockService.getScriptLock()` dan `formatTimestamp_()` (tanpa mengembalikan objek `Date` mentah agar kompatibel penuh dengan `google.script.run`).
- **4 Menu Utama Dashboard Admin (`Admin.html`)**:
  1. **Monitoring Ujian**: Kartu statistik (total murid, sudah selesai, belum selesai, rata-rata nilai, terdeteksi pelanggaran), *progress bar*, filter kelas/status, pencarian, dan mode *Auto-Refresh* setiap 15 detik.
  2. **Tambah & Kelola Soal**: Pemilihan tipe soal sesuai bank soal (`Soal1` PG, `Soal2` PGK, `Soal3` Benar/Salah), form tambah & edit dinamis lengkap dengan pratinjau URL gambar langsung, serta hapus soal.
  3. **Data Murid**: Daftar murid dari `Data-Murid`, tambah satuan, tambah massal (*Bulk Import* per baris `Nama` atau `Nama, Kelas`), edit, hapus, serta validasi karakter terlarang nama sheet (`: \ / ? * [ ]`).
  4. **Cetak Hasil Jawaban Murid**: Filter per kelas, cetak rekap nilai dengan kop sekolah & blok tanda tangan (`window.print()`), export CSV, serta lihat & cetak lembar rincian jawaban per murid dari sheet `<Nama Murid>`.

### B. Daftar Fungsi Backend Admin Baru (`Code.gs`)
| Fungsi | Peran |
|---|---|
| `doGet(e)` | Routing `?page=admin` -> `Admin.html`, default -> `Index.html` |
| `getAdminPassword_()`, `verifyAdminPassword_()` | Mengambil & memvalidasi password admin dari `ScriptProperties` (`ADMIN_PASSWORD`, default `admin123`) |
| `formatTimestamp_()`, `validateStudentName_()`, `normalizeAnswer_()`, `getQuestionSheetConfig_()`, `readSettingsForAdmin_()` | Helper sanitasi timestamp JSON-safe, validasi nama sheet murid, dan normalisasi kunci PG/PGK/BS |
| `adminLogin(adminPass)` | Verifikasi login admin & ambil konfigurasi awal |
| `adminChangePassword(adminPass, newPass)` | Mengubah `ADMIN_PASSWORD` di `ScriptProperties` (minimal 4 karakter) |
| `adminGetDashboardData(adminPass)` | Mengambil `settings`, `questions` (`PG`/`PGK`/`BS`), `students`, `results`, dan `serverTime` |
| `adminAddQuestion`, `adminUpdateQuestion`, `adminDeleteQuestion` | CRUD bank soal `Soal1`, `Soal2`, `Soal3` dengan `LockService` |
| `adminAddStudent`, `adminBulkAddStudents`, `adminUpdateStudent`, `adminDeleteStudent` | CRUD master murid `Data-Murid` beserta pencegahan duplikat |
| `adminGetStudentAnswerDetail(adminPass, studentName)` | Membaca rincian jawaban per soal dari tab sheet `<Nama Murid>` |
| `adminDeleteResult(adminPass, rowIndex, studentName, deleteDetailSheet)` | Menghapus baris hasil di `Jawaban-Murid` (dan opsional menghapus sheet `<Nama Murid>`) untuk reset ujian murid |

### C. Repositori GitHub
- **URL Repositori:** `https://github.com/01dell18-gif/CAT-Sederhana-Apps-Script.git`
- **Branch Utama:** `main`
- **File yang Dikelola:** 14 file proyek Apps Script (`Code.gs`, `Index.html`, `IndexCss.html`, `IndexJs.html`, `AdminCss.html`, `AdminCommonJs.html`, `AdminMonitoring.html`, `AdminMonitoringJs.html`, `AdminSoal.html`, `AdminSoalJs.html`, `AdminMurid.html`, `AdminMuridJs.html`, `AdminCetak.html`, `AdminCetakJs.html`), `Catatan.md`, serta file eksisting repo (`README.md`, `Fitur & Petunjuk`).

---

## 9. Pembaruan Versi `v3.2` — Arsitektur Modular (CSS/JS Terpisah), Multi-File Admin & UI Minimalism

### A. Tujuan Pembaruan
1. **Pemisahan CSS & JavaScript** dari markup HTML melalui fungsi `include(filename)` di [`Code.gs`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/Code.gs) agar lebih mudah diperiksa dan di-debug per bagian.
2. **Pemecahan Menu Dashboard Admin ke File HTML Penuh Tersendiri** (`<!DOCTYPE html>...</html>`) yang tetap terhubung melalui tautan `<?= appUrl ?>?page=...` (`target="_top"`) serta berbagi sesi login aman (`sessionStorage` + `localStorage` TTL 4 jam).
3. **Desain UI/UX Minimalism**: Tampilan monokrom bersih (`#fafafa` / `#ffffff`), garis tipis `1px solid #e5e7eb`, tombol charcoal `#111827`, tipografi `Inter` dengan `tabular-nums`, dan badge pastel lembut hanya untuk status semantik.

### B. Peta 14 File Proyek Apps Script
| File | Jenis | Peran / Rute |
|---|---|---|
| [`Code.gs`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/Code.gs) | Backend `.gs` | `include(filename)`, router `doGet(e)` (`Index`, `AdminMonitoring`, `AdminSoal`, `AdminMurid`, `AdminCetak`), API siswa & API Admin |
| [`Index.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/Index.html) | Full HTML | Halaman ujian murid (`.../exec`) |
| [`IndexCss.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/IndexCss.html) | CSS (`<style>`) | Stylesheet halaman ujian murid |
| [`IndexJs.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/IndexJs.html) | JS (`<script>`) | Logika ujian murid & anti-curang |
| [`AdminCss.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminCss.html) | CSS (`<style>`) | Stylesheet Minimalism bersama untuk seluruh halaman Admin + `@media print` |
| [`AdminCommonJs.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminCommonJs.html) | JS (`<script>`) | Autentikasi, sesi lintas menu, `loadDashboardData`, modal detail/cetak lembar jawaban, ganti password, helper UI |
| [`AdminMonitoring.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminMonitoring.html) | Full HTML | Menu Monitoring Ujian (`?page=admin` & `?page=admin-monitoring`) |
| [`AdminMonitoringJs.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminMonitoringJs.html) | JS (`<script>`) | Statistik, progress bar, filter & tabel monitoring, auto-refresh 15 detik |
| [`AdminSoal.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminSoal.html) | Full HTML | Menu Tambah & Kelola Soal (`?page=admin-soal`) |
| [`AdminSoalJs.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminSoalJs.html) | JS (`<script>`) | CRUD soal PG (`Soal1`), PGK (`Soal2`), BS (`Soal3`) + pratinjau gambar |
| [`AdminMurid.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminMurid.html) | Full HTML | Menu Data Murid (`?page=admin-murid`) |
| [`AdminMuridJs.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminMuridJs.html) | JS (`<script>`) | Tambah satuan, bulk import, edit & hapus murid |
| [`AdminCetak.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminCetak.html) | Full HTML | Menu Cetak Hasil Jawaban (`?page=admin-cetak`) |
| [`AdminCetakJs.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminCetakJs.html) | JS (`<script>`) | Tabel hasil, cetak rekap nilai A4, export CSV |

---

## 10. Pembaruan Versi `v3.3` — Sheet Database `Admin` Terpisah & Alur Push via `clasp`

### A. Pemisahan Password Admin ke Sheet `Admin`
Agar Password Admin **benar-benar terpisah** dari Password Ujian Murid (`Pengaturan!B2`) dan dapat dilihat/dikelola langsung di Google Spreadsheet `Coba CAT`:
- Ditambahkan tab database khusus bernama **`Admin`** dengan struktur kolom:
  | Kolom | Header | Nilai Default Baris 2 | Keterangan |
  |---|---|---|---|
  | `A` | `Role` | `Admin Utama` | Label peran admin |
  | `B` | `Password Admin` | `admin123` | Format teks (`@`), dapat berisi lebih dari 1 baris admin (`B2:B`) |
  | `C` | `Keterangan` | `Password login dashboard ?page=admin (terpisah dari password ujian murid)` | Catatan fungsi |
- Sheet `Admin` dibuat otomatis oleh `ensureAdminSheet_(ss)` saat `?page=admin` pertama kali diakses atau saat `setupDatabaseSheets()` dijalankan.
- Fungsi `verifyAdminPassword_(adminPass)` mencocokkan password terhadap `Admin!B2:B`, dan menu **Ganti Password** (`adminChangePassword`) memperbarui sel pada baris admin yang sedang dipakai di sheet `Admin` (menggunakan `LockService.getScriptLock()`).
- Sheet `Admin` juga dilindungi pada daftar `systemSheets` di `adminDeleteResult()` agar tidak pernah terhapus sebagai sheet siswa.

### B. Alur Push & Deploy Cepat via `clasp`
Workspace kini dilengkapi konfigurasi `clasp`:
- [`.clasp.json`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/.clasp.json) — mengarah ke Script ID `1zaYj04J3JX23UJzpRUVSnl05-cJsYG_pJUmKITVwobTiqM-Dp8VAYzHO`
- [`appsscript.json`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/appsscript.json) — manifes runtime `V8`, timezone `Asia/Singapore`, Web App `USER_DEPLOYING` & `ANYONE_ANONYMOUS`
- [`.claspignore`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/.claspignore) — menyaring agar hanya 15 file proyek Apps Script yang terunggah (mengabaikan `.git`, `Catatan.md`, `README.md`, `Fitur & Petunjuk`)

Perintah standar update & deploy dari PowerShell:
```powershell
cmd.exe /c npx @google/clasp push -f
cmd.exe /c npx @google/clasp deploy -i AKfycbzmcrccT64CmDy5hcSJB_vcCN4BhNQuHwEcwceNqDz5IoFSIh_UtaYzX27N8-qT3MBvQw -d "Deskripsi versi baru"
```

---

## 11. Pembaruan Versi `v3.4` — Filter Nama Murid yang Sudah Ujian

- **Penyaringan Otomatis Dropdown `Nama Murid`:**
  - `getStudentsByClass(kelas)` di [`Code.gs`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/Code.gs) memeriksa sheet `Jawaban-Murid` melalui `getCompletedStudentKeys_(ss)`. Murid yang sudah tercatat menyelesaikan ujian otomatis tidak dimunculkan di dropdown `Nama Murid`.
  - Di [`IndexJs.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/IndexJs.html), `onClassChange()` menampilkan indikator `Memuat daftar murid...` saat proses pengecekan, serta menampilkan `-- Semua murid di kelas ini sudah selesai ujian --` bila tidak ada lagi murid yang tersisa.
- **Proteksi Ganda Server-Side:**
  - `getExamQuestions(studentName, studentClass)` dan `submitAnswers(payload)` memvalidasi ulang `hasStudentCompletedExam_(ss, studentName, studentClass)` di server agar murid tidak bisa mengerjakan ulang meskipun membuka tab sebelum submit.
  - Jika admin menghapus/mereset hasil murid melalui Dashboard Admin, nama murid otomatis muncul kembali di dropdown `Nama Murid`.

---

## 12. Pembaruan Versi `v3.5` — Navigasi Lintas Menu Admin Tanpa Layar Login Ulang

- **Penyebab Sebelumnya:** Elemen `#login-screen` tampil secara default di 4 halaman Admin dan verifikasi sesi menunggu `window.load` + memanggil `adminLogin` sebelum membuka `#app-shell`, sehingga muncul layar *Memverifikasi...* setiap kali berpindah menu.
- **Perbaikan:**
  - `#login-screen` disembunyikan secara default (`class="login-wrapper hidden"`) pada [`AdminMonitoring.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminMonitoring.html), [`AdminSoal.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminSoal.html), [`AdminMurid.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminMurid.html), dan [`AdminCetak.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminCetak.html).
  - [`AdminCommonJs.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminCommonJs.html) menjalankan `bootstrapAdminView()` secara sinkron: jika sesi admin tersimpan, langsung masuk ke `#app-shell` (beserta cache header `cat_admin_settings`) dan memuat data via 1x RPC `adminGetDashboardData(adminPass)`; hanya menampilkan `#login-screen` bila belum login atau sesi/password tidak lagi valid.

---

## 13. Pembaruan Versi `v3.6` — Form Soal Ringkas, Filter Per Jenis Soal, & Ekspor-Impor CSV

- **Form Input Soal Kompak ([AdminCss.html](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminCss.html), [AdminSoal.html](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminSoal.html)):**
  - Tata letak rapat (`.card-compact`, `.compact-form`), textarea ringkas, opsi `A*`–`E` menggunakan `.option-grid` 2 kolom ber-prefix tag, serta baris `.form-footer-bar` yang menyatukan pilihan **Kunci** dan tombol **Simpan Soal**.
- **Filter Bank Soal Per Jenis ([AdminSoalJs.html](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminSoalJs.html)):**
  - Pencarian kata kunci di pertanyaan dan seluruh opsi `A`–`E`, filter **Kunci Jawaban dinamis** (`A`–`E` untuk PG; mengandung `A`–`E` / `2 Jawaban` / `3+ Jawaban` untuk PGK; `BENAR`/`SALAH` untuk BS), serta filter **Media** (`Dengan Gambar` / `Teks Saja`).
- **Ekspor & Impor Soal Massal ([Code.gs](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/Code.gs), [AdminSoalJs.html](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminSoalJs.html)):**
  - Unduh **Template CSV** & **Export CSV** sesuai jenis dan filter aktif (UTF-8 BOM).
  - Modal **Import Soal** mendukung upload `.csv`/`.txt`/`.tsv` maupun *copy-paste* dari Excel/Sheets (otomatis mendeteksi `,`, `;`, dan Tab), validasi pratinjau per baris, opsi lewati duplikat, dan penulisan batch server-side via `adminBulkAddQuestions()` dengan `LockService`.

---

## 14. Pembaruan Versi `v3.7` — Ekspor/Impor Excel `.xls`, Spacing & Border Input, Navigasi Murid, & Popup Versi

- **Ekspor & Impor Format Excel `.xls` (SheetJS `0.20.3` `bookType: 'biff8'`):**
  - [`AdminSoal.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminSoal.html) & [`AdminSoalJs.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminSoalJs.html): Tombol **Template .xls**, **Export .xls**, dan **Import Excel** (mendukung unggah file `.xls`, `.xlsx`, `.csv`, `.txt`, `.tsv` maupun *paste* langsung dari Excel/Sheets dengan pratinjau 3 baris pertama). Tersedia pula *fallback* tabel HTML `.xls` jika CDN SheetJS tidak terjangkau.
  - [`AdminCetak.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminCetak.html) & [`AdminCetakJs.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminCetakJs.html): Tombol **Export Excel (.xls)** untuk mengunduh rekap nilai ke `.xls`.
- **Spacing Nyaman & Border Input Jelas ([AdminCss.html](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminCss.html)):**
  - Jarak `.content-body`, `.card`, `.two-col`, `.stats-grid`, `.form-group`, `.toolbar`, dan sel tabel dirapikan agar seimbang ("sedang dilihat di mata").
  - Setiap inputan (`.form-control`, `.option-field`, `.choice-chip`) diberi garis pinggir tegas `1.5px solid #94a3b8` (`--input-border`) dengan efek hover `#64748b` dan fokus `#0284c7`.
- **Menu Halaman Awal Murid & Popup Versi Aplikasi:**
  - Seluruh 4 halaman Admin memiliki tautan **Halaman Awal Murid** (`href="<?= appUrl ?>" target="_top"`) di sidebar footer serta tombol **Versi Aplikasi (`v3.7`)** tepat di bawah tombol **Keluar**.
  - [`AdminCommonJs.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminCommonJs.html) menyediakan `openVersionModal()` untuk menampilkan popup minimalis versi aktif dan riwayat pembaruan (`v3.0` s.d. `v3.7`).

---

## 15. Pembaruan Versi `v3.8` — Mode Mobile Responsif & Bottom Navigation Bar

- **Bottom Navigation Bar Dashboard Admin ([AdminCss.html](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminCss.html), [AdminMonitoring.html](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminMonitoring.html), [AdminSoal.html](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminSoal.html), [AdminMurid.html](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminMurid.html), [AdminCetak.html](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminCetak.html)):**
  - Pada layar `<= 900px`, tampil `.mobile-bottom-nav` tetap di bagian bawah dengan 5 menu utama: **Monitoring**, **Soal**, **Murid**, **Cetak**, dan **Menu** (membuka sidebar untuk akses **Halaman Awal Murid**, **Ganti Password**, **Keluar**, dan **Versi Aplikasi**).
  - Penyesuaian responsif: padding bawah konten agar tidak tertutup bottom bar, posisi toast di atas bottom bar, toolbar penuh lebar, tab jenis soal *scrollable* horizontal, tombol aksi soal 3 kolom, `.stats-grid` 2 kolom, input `16px` (`<= 640px`), serta penyembunyian bottom bar saat cetak (`@media print`).
- **Tampilan Mobile & Bottom Bar Halaman Murid ([Code.gs](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/Code.gs), [Index.html](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/Index.html), [IndexCss.html](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/IndexCss.html), [IndexJs.html](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/IndexJs.html)):**
  - `Code.gs` menyisipkan `template.appUrl` ke [`Index.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/Index.html).
  - Sebelum ujian (`<= 768px`), tampil `#mobile-home-nav` (3 menu: **Jadwal**, **Beranda**, **Admin**).
  - Saat ujian aktif (`<= 768px`), `#mobile-home-nav` otomatis disembunyikan dan digantikan `#mobile-exam-bar` (**Sebelumnya**, **Soal X/Y**, **Berikutnya**) beserta bottom sheet `#mobile-nav-sheet` untuk memilih nomor soal dan tombol **Selesai Ujian**.

---

## 16. Pembaruan Versi `v3.9` — Orientasi Cetak Portrait/Landscape & Mode Mobile Ujian Aman

- **Pengaturan Orientasi Cetak & Perbaikan Tabel Cetak ([AdminCss.html](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminCss.html), [AdminCommonJs.html](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminCommonJs.html), [AdminCetak.html](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminCetak.html), [AdminCetakJs.html](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminCetakJs.html), [AdminMonitoring.html](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminMonitoring.html)):**
  - Menambahkan dropdown `.print-orientation-select` (`#print-orientation` pada Rekap Nilai dan `#detail-print-orientation` pada modal Lembar Jawaban Murid) dengan pilihan **Pilih di Print (`auto`)**, **Portrait**, dan **Landscape** yang dikelola melalui `applyPrintOrientation(mode)`.
  - Saat mode `auto`, CSS cetak tidak mengunci `size` pada `@page` sehingga dialog Print browser tetap menampilkan pengaturan *Tata letak (Potret/Lanskap)* apabila printer mendukung, atau dapat dipaksa langsung menjadi `Portrait`/`Landscape` dari tombol halaman admin.
  - Menambahkan `border: 1px solid #374151 !important;` pada `.print-table th, .print-table td` agar garis baris terakhir tabel cetak tidak terpotong oleh aturan `tbody tr:last-child td { border-bottom: none; }`.
- **Mode Mobile Saat Mengerjakan Soal & Perlindungan Anti-Curang ([Index.html](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/Index.html), [IndexCss.html](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/IndexCss.html), [IndexJs.html](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/IndexJs.html)):**
  - `requestFullScreenMode()` otomatis dilewati ketika `isMobileDevice()` bernilai `true` sehingga tampilan ujian di ponsel tidak mengecil/zoom-out dan tidak memicu peringatan `blur` saat masuk mode full-screen di dalam iframe Google Apps Script.
  - Breakpoint responsif diperluas ke `@media (max-width: 900px)` agar mode mobile aktif konsisten di layar ponsel, lengkap dengan pill progres terjawab (`#m-nav-answered`), grid nomor 5 kolom (`#m-nav-grid-container`), keterangan warna, dan konfirmasi in-page `#confirm-modal` (menggantikan `window.confirm()`).
  - Menambahkan `isNavSheetOpen`, `suppressAntiCheatUntil`, `markInternalUiInteraction()`, `isAntiCheatSuppressed()`, serta debounce `blur` (`280ms`) dan guard sentuh internal pada `#mobile-exam-bar`, `#mobile-nav-sheet`, dan `#screen-exam` sehingga mengetuk navigasi bawah maupun memilih nomor soal tujuan **tidak dihitung sebagai pelanggaran**.

---

## 17. Pembaruan Versi `v3.10` — Perbaikan Lebar Navigasi Mobile & Tombol Selesai Ujian Otomatis

- **Navigasi Bawah Ujian Anti-Terpotong ([Index.html](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/Index.html), [IndexCss.html](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/IndexCss.html)):**
  - `.mobile-exam-bar` menggunakan `grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr)` dengan `width: 100%`, `max-width: 100vw`, label ringkas `X/Y` pada `#m-nav-label`, serta `@media (max-width: 360px)` yang menyembunyikan `.mobile-nav-pill` pada layar sangat sempit agar tombol **Sebelumnya** dan **Berikutnya** tidak terpotong di kanan layar.
- **Tombol Berikutnya Menjadi Selesai Ujian Saat Semua Soal Terjawab ([Index.html](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/Index.html), [IndexJs.html](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/IndexJs.html)):**
  - Menambahkan `isAllQuestionsAnswered()`, `updateNextOrSubmitButtons()`, dan `handleNextOrSubmit()` yang dipanggil oleh `#btn-next` (desktop) dan `#m-btn-next` (mobile).
  - Ketika jumlah soal terjawab sama dengan total soal, kedua tombol otomatis berubah menjadi tombol hijau (`btn-success`) berlabel **Selesai Ujian** dan langsung membuka konfirmasi `#confirm-modal` saat diklik.

---

## 18. Pembaruan Versi `v3.11` — Pemisahan File Login Admin (`AdminLogin.html`)

- **Komponen Login Terpisah ([AdminLogin.html](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminLogin.html)):**
  - Blok `#login-screen` yang sebelumnya duplikat di 4 file menu Admin kini dipisahkan menjadi file HTML tersendiri [`AdminLogin.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminLogin.html) dan dipanggil menggunakan `<?!= include('AdminLogin'); ?>` di [`AdminMonitoring.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminMonitoring.html), [`AdminSoal.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminSoal.html), [`AdminMurid.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminMurid.html), dan [`AdminCetak.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminCetak.html).
  - Menghilangkan baris keterangan *"Password diambil dari sheet Admin (terpisah dari password ujian murid)."* agar tampilan kartu login lebih ringkas dan bersih.

---

## 19. Pembaruan Versi `v3.12` — Navigasi Kembali ke Menu Utama di Halaman Login Admin

- **Parameter Template `include(filename, params)` ([Code.gs](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/Code.gs)):**
  - Fungsi `include` kini mendukung objek `params` untuk meneruskan `appUrl` secara dinamis ke [`AdminLogin.html`](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminLogin.html).
- **Menu Bawah & Tautan Kembali ke Beranda ([AdminLogin.html](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminLogin.html), [AdminCss.html](file:///d:/Downloads/Share-DKV%20F/COBA/3.%20CAT%20Sederhana/AdminCss.html)):**
  - Menambahkan `.login-back-link` (**Kembali ke Menu Utama**) di bawah tombol masuk Admin.
  - Pada tampilan mobile (`<= 900px`), `.login-bottom-nav` menampilkan bar navigasi tetap 2 kolom (**Beranda** | **Admin**) agar pengguna bisa langsung kembali ke halaman awal murid.
