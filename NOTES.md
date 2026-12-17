# Jhâr-Ajhârân — NOTES.md

> PWA latihan CAT CPNS & BUMN offline-first dengan hint taktik bertingkat.
> Repo publik: https://github.com/DavidTimoteus/jhar-ajharan (branch `master`).

## Ringkas Sistem
- **Stack:** Preact 10 + Vite 6 + TypeScript strict + vite-plugin-pwa (generateSW). Tanpa router eksternal (state-based di `src/lib/store.ts`), tanpa UI framework — CSS variable achromatic ledger.
- **Skoring:** `binary` 5/0 (TWK, TIU, TKD, BHS) & `weighted` 1-5 (TKP, AKHLAK). Ambang CPNS: TWK 65, TIU 80, TKP 166 (KepmenPANRB 321/2024). Ambang BUMN: TKD 40, AKHLAK 30, BHS 30 (skala proporsional).
- **Bank soal:** 241 soal — `cpns-skd-2024` (119: TWK 32/TIU 40/TKP 47), `rbb-bumn-2024` (40: TKD 20/AKHLAK 10/BHS 10), `taktis-kilat` (30 HOTS), plus `contoh-soal-cpns` (12) & `rbb-bumn-2025` (40) yang berisi **soal ASLI dari publikasi bimbel/tryout** (KitaLulus, tryout.id, SkillAcademy, Dealls) dengan atribusi per soal (field `source`, badge "Sumber:" di pembahasan). Semua soal punya 4 lensa hint (kilat/eliminasi/logika/jebakan) yang DILARANG membocorkan huruf kunci sebelum menjawab.
- **Penyimpanan:** IndexedDB (`jhar-ajharan` DB; stores `attempts`, `packs`, `kv`). Snapshot ekspor/impor `.json` untuk pindah perangkat tanpa akun.
- **Tema:** default ikut sistem (`prefers-color-scheme`), override manual via localStorage `ja-theme` (system/light/dark).

## Jalur Data Science (family `data`, 2026-12-17)
- 8 paket original @60 soal (total 480): `ds-fondasi-python-statistika` (python/stats), `ds-ml-klasik-strategi` (ml/strategi), `ds-deep-learning-cv` (dl/cv), `ds-big-data-spark-cloud` (spark/cloud/sql), `ds-spesialisasi-causal-mlops` (causal/mlops/bi/health), `ds-llm-genai` (llm/genai), `ds-ml-engineering` (pytorch/dataeng/mlops), `ds-eksperimentasi-analitik` (eksperimen/metrik). Tiga paket terakhir berbasis sumber primer terverifikasi (paper landmark, dokumentasi resmi, buku Kohavi dkk.) dengan atribusi `source` per soal. Semua binary 5/0, kunci seimbang 12/12/12/12/12 per paket, soal hitung terverifikasi programatik.
- Sumber kebenaran: JSON di `public/packs/ds-*.json`; `scripts/bank_data_science.py` memuatnya kembali ke `assemble_packs.py` agar katalog tidak kehilangan paket saat regenerasi. Ubah soal = sunting JSON + naikkan `version` + validator skill + `npm run verify`.
- Validator skill menerima family track terdaftar (cpns, bumn, toefl, toeic, programming, data). Label subtes jalur data hidup di `src/lib/tracks.ts`.

## Alur Operasional
1. **Generate/update soal:** sunting `scripts/bank_*.py` → naikkan `version` di `scripts/assemble_packs.py` → `python scripts/assemble_packs.py` → `npm run verify` → commit.
2. **Update online:** app tarik dari `https://raw.githubusercontent.com/DavidTimoteus/jhar-ajharan/master/public/packs/index.json` (branch **master**, bukan main — pernah 404, sudah difix di commit 691d7a0).
3. **Build:** `npm run build` (tsc --noEmit + vite build). **Verifikasi:** `npm run verify`.

## Aturan Keras
- Hint 1 & 2 DILARANG menyebut huruf kunci (A-E) — cek `scripts/verify-packs.mjs` memberi warning bila melanggar.
- Opsi TKP/AKHLAK wajib `weights[5]` dengan nilai terbaik = 5; pembahasan menampilkan bobot 5 opsi.
- Perubahan soal wajib menaikkan `version` pack agar `checkUpdates()` di aplikasi mendeteksi pembaruan.
- Jangan commit `dist/`, `node_modules/`, `logs/`, `snapshots/` (sudah di `.gitignore`).
- Commit wajib Conventional Commits bahasa Indonesia kaya konteks (contoh: `feat(app):`, `fix(packs):`).

## Catatan Uji (smoke test 2026-11-07)
- Build: 25 modul, JS 41.77 kB (gzip 14.92 kB), PWA precache 22 entri (~334 KiB).
- Headless browser: beranda render 3 kartu paket → workbench soal+hint+nav+timer jalan → jawab salah menampilkan feedback benar/salah → hasil menampilkan rincian subtes + verdict + 30 pembahasan.
- Remote check `raw/master/public/packs/index.json`: HTTP 200 (3 paket terdeteksi).

## Mode Belajar (upgrade menu "Kisi & Materi", 2026-12-17)
- Menu sidebar **Belajar** (`#/belajar`, `#/belajar/<subject>`, `#/belajar/<subject>/<lesson>`); hash lama `#/materi` & `#/kisi` diarahkan ke Belajar. Tampilan kisi lama tetap bisa dibuka dari halaman Kisi CPNS/BUMN ("Lihat kisi lengkap").
- Mata pelajaran (11, berkelompok di katalog `public/belajar/index.json`, nama baku bidangnya): **Tes CAT** — Kisi CPNS (21 submateri) & Kisi BUMN (8 submateri) disintesis dari `SUBMATERI_LIST` + `submateri-index.json`; **Sains Data** — paket DS dipecah per subtes jadi mata pelajaran sendiri (Fondasi Python & Statistika, Pembelajaran Mesin Klasik dan Strategi Model, Pembelajaran Mendalam dan Visi Komputer, Big Data dan Komputasi Awan, Inferensi Kausal/MLOps/Analitik Terapan, Rekayasa Pembelajaran Mesin dan Rekayasa Data, Eksperimentasi & Analitik Produk), materi dari catatan studi + video YouTube kredibel yang dipelajari transkripnya (tercatat di `videoSources` tiap pelajaran), bank soal dirujuk dari paketnya via `bankRefs {packId, qIds}`; **Kecerdasan Buatan** — satu mata pelajaran gabungan bekas "LLM & Generative AI" + "AI hingga AI Agent" yang tumpang tindih (15 pelajaran, 4 unit berurutan: Fondasi Kecerdasan Buatan → Pembelajaran Mesin dan Pembelajaran Mendalam → Model Bahasa Besar dan AI Generatif → Agen Cerdas; pelajaran Transformer/Pretraining/RAG digabung dedup blok+bank, Alignment dipecah SFT-RLHF-LoRA dan DPO-Constitutional AI; bank 288 soal bersumber paper/buku/jurnal + kuliah terbuka Harvard CS50 AI, MIT 6.S191/Missing Semester, Stanford CS224N/CS25, Berkeley CS188; peta sumber di workspace studi `sumber-ai-agent.md`; rute lama `#/belajar/llm-genai` & `#/belajar/ai-agent` diarahkan ke gabungannya di `src/lib/store.ts`); **Umum** — Bahasa Indonesia (bank sendiri). Bank soal tidak diduplikasi ke file Belajar. `assemble_packs.py` tidak menyentuh `public/belajar/`.
- Alur pelajaran: pre-test 5 soal tanpa pembahasan (bisa dilewati via tombol "Lewati pre-test" -> langsung materi; hasil hanya skor post + catatan dilewati, progres `preScore: null` + `preSkipped: true`, delay review dari post saja, bonus 7 hari khusus pre+post sempurna) -> materi (blok konsep + micro-check + diagram kisi) -> post-test 5 soal lain dengan banner pembahasan -> hasil (delta pre/post, konsep lemah, review 1/3/7 hari).
- Soal dirombak tiap hari: benih tanggal lokal + id pelajaran (`src/lib/belajar-core.ts`, teruji di `tests/belajar-shuffle.test.mjs`); pre/post tidak tumpang tindih, posisi opsi ikut teracak.
- Progres per sesi peserta di IndexedDB `kv` kunci `belajar-progress:<sessionId>` (ikut snapshot ekspor/impor). Review jatuh tempo tampil di Beranda + halaman Belajar.
- Tambah mata pelajaran: tulis `public/belajar/<id>.json` (units -> lessons, lihat skema blok di bawah), daftarkan di `index.json` dengan lessonCount/bankCount yang cocok (bankCount = total soal gabungan dedup per pelajaran), jalankan `npm run verify` (termasuk `scripts/validate_belajar.mjs`).

## Mode Belajar — blok materi bertipe (2026-12-17)
- Materi pelajaran adalah daftar `blocks` berurutan apa adanya; tiap blok berlabel jenis di UI (Konsep/Contoh/Visual/Latihan). Skema blok (kontrak konten, tipe di `src/lib/belajar-blocks-core.ts`, renderer `src/components/BelajarBlocks.tsx`):
  - `{type:'teks', heading, body, example?}` — konsep; body markdown-lite (**tebal**, ==sorot==), kalimat pertama analogi awam, body maksimal 700 karakter. Blok lama tanpa `type` diperlakukan `teks`.
  - `{type:'contoh', heading, intro?, steps:[{label, body, code?}], coba?:{prompt, options, answerIndex, feedback}}` — worked example: langkah dibuka satu-satu (tombol "Langkah berikutnya"), `code` monospace apa adanya, `coba` (fading) tampil sesudah semua langkah terbuka dengan umpan balik langsung.
  - `{type:'visual', heading, caption?, visual:{kind, ...}}` — `flow` {steps:[{label, desc?}]} alur klik-per-tahap dengan penanda berjalan (mati saat prefers-reduced-motion); `compare` {left:{title, points}, right:{title, points}} dua kartu; `bars` {data:[{label, value}], unit?} diagram batang SVG; `slider` {model, param:{label, min, max, step, initial, unit?}, note?} geser parameter, grafik + bacaan hasil berubah langsung. Model slider yang didukung persis: `normal-sd`, `normal-mean`, `binomial-p` (n=20), `gradient-lr` (f(x)=x²), `threshold` (precision/recall dari skor tetap di kode), `bayes-prior` (sensitivitas 0,9, spesifisitas 0,95), `sample-mean` (σ populasi 10, SE=σ/√n), `regularisasi` (bias²/varians/total vs λ). Hitungan murni + teruji di `belajar-blocks-core.ts` / `tests/belajar-blocks.test.mjs`.
  - `{type:'latihan', kind, prompt, feedback, code?, options?, answerIndex?, items?}` — kind `prediksi`/`rumpang`/`benarsalah` memakai options+answerIndex dengan umpan balik langsung; kind `urut` memakai `items` = urutan BENAR, UI mengacak deterministik dari prompt, klik berurutan, salah klik ditandai, selesai tampil feedback.
- `microChecks` lama tetap dirender sesudah blok `afterBlock`-nya. Pelajaran kisi disintesis jadi blok bertipe di `kisiLesson` (teks analogi/aturan inti, contoh dari fastSteps, teks alarm jebakan, latihan dari microCheck, diagramId tetap) dan dikecualikan dari minimal visual/contoh validator.
- Bank soal: pelajaran boleh punya `bank[]` DAN `bankRefs {packId, qIds}` sekaligus; `loadKisiBank` menggabung keduanya dedup by id. Normalisasi di batas data (`bank`/`blocks`/`microChecks`/`units`/`lessons` absen -> array kosong) jangan dihapus — pernah menyebabkan aplikasi blank.
- Validator `scripts/validate_belajar.mjs` per pelajaran JSON: skema tiap tipe blok (field wajib, options>=2, answerIndex valid, items urut>=3 unik, visual kind & slider model dikenal, param min<max, step>0, initial dalam rentang), minimal 1 visual, minimal 2 contoh, latihan+microChecks>=3, body teks<=700 karakter, bank gabungan>=10 (qIds wajib eksis di paket), source wajib per soal bank, kunci bank besar (>=20) tersebar kasar merata, lessonCount/bankCount katalog cocok.
- Tambah pelajaran: susun blocks sesuai skema + minimum di atas, bank gabungan >=10 soal bersumber (5 opsi), daftarkan/perbarui hitungan di `index.json`, jalankan `npm run verify` + `npm test`.
