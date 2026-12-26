# Server ruangan TEI

Server otoritatif untuk versi baru: memegang ruangan, pemain, tim, dan state engine. Layar host dan HP hanya menampilkan dan mengirim input (GDD, "Arsitektur teknis").

## Menjalankan

```bash
npm run room       # server ruangan di :8787 (restart otomatis saat kode berubah)
npm run room:web   # klien Vite di :5173, terbuka untuk HP di Wi-Fi yang sama
```

Buka `http://<alamat-jaringan-laptop>:5173/host` di laptop fasilitator. Jangan lewat `localhost`, karena QR akan menunjuk ke alamat yang tidak bisa dijangkau HP.

Produksi: `npm run room:build` lalu `npm run room:start` (satu proses melayani klien dan WebSocket).

Uji browser satu permainan penuh (1 host, 4 HP, 1 tim lewat konsol) saat kedua server di atas berjalan:

```bash
TEI_BASE=http://<alamat-jaringan>:5173 npm run room:e2e -- <folder-tangkapan-layar>
```

| Variabel | Bawaan | Kegunaan |
| --- | --- | --- |
| `PORT` | 8787 | Port HTTP dan WebSocket |
| `ROOM_DATA_DIR` | `data/rooms` | Folder snapshot ruangan |
| `CORS_ORIGIN` | kosong | Origin tambahan yang boleh membuka socket, dipisah koma |
| `TRUST_PROXY` | 0 | Jumlah reverse proxy di depan server, untuk membaca IP klien |
| `TELEMETRY_DIR` | `data/telemetry` | Folder laporan sesi anonim |
| `TELEMETRY_WEBHOOK_URL` | kosong | Jika diisi, setiap laporan sesi juga dikirim (POST JSON) ke alamat ini. Berguna di hosting yang disknya terhapus saat restart, seperti paket gratis Render |
| `TELEMETRY_TOKEN` | kosong | Jika diisi, `GET /api/telemetry` dengan `Authorization: Bearer <token>` mengembalikan semua laporan yang tersimpan |

## Modul

- `src/room.ts`: kelas `Room` murni, tanpa jaringan. Gabung, sambung ulang, pembagian tim, briefing, putaran tahunan enam fase, voting anggota dan SAH Jubir, kesepakatan (`pact` di kode), resolusi lewat engine, tebakan akhir, voting Oknum, dan skor. Bisa dipindah ke Durable Object atau PartyKit tanpa diubah.
- `src/views.ts`: apa yang boleh dilihat tiap layar. Layar utama tidak pernah menerima agenda, kartu di tangan, atau sumber daya pribadi. HP hanya menerima milik timnya.
- `src/labels.ts`: bahasa sebab-akibat untuk pengungkapan ("Upah naik, Pengusaha menaikkan harga").
- `src/why.ts`: "Kenapa berubah?" di Hasil Mode Pemula, paling banyak tiga penyebab terbesar tahun itu.
- `src/koran.ts` dan `src/content/koran.ts`: halaman depan Harian TEI dari tag peristiwa tahun itu: 33 tag × 8 varian headline, 20 headline kombinasi dua tag, Suara Warga, dan iklan satir. Tes menjaga aturan GDD: minimal 8 varian, tidak ada duplikat, tidak ada merek atau lembaga nyata.
- `src/debrief.ts`: titik balik, rantai sebab-akibat (efek tertunda dilacak ke keputusan asalnya), gelar akhir, pembukaan agenda, pertanyaan diskusi, dan riwayat lengkap untuk ekspor.
- `src/content/realWorld.ts`: kartu Di Dunia Nyata, satu peristiwa nyata bersumber untuk setiap kartu krisis.
- `src/protocol.ts`: format pesan dan validasi ketat untuk semua input klien.
- `src/server.ts`: Express + `ws`. Membuat ruangan, menyiarkan tampilan, batas laju, cek Origin, heartbeat, timer fase, dan pembersihan ruangan yang ditinggal.
- `src/store.ts`: snapshot ke file (tulis lalu rename). Antarmukanya kecil agar bisa diganti KV atau database.
- `../web/`: klien. `/` untuk HP, `/host` untuk layar utama dan konsol fasilitator. Identitas visual, gerak, audio layar utama, getaran HP, dan slot ilustrasi dijelaskan di `../docs/art-audio.md`.

## Aturan yang sudah berlaku

- Kode ruangan 4 huruf konsonan (tanpa I, L, O, dan tanpa huruf vokal agar tidak membentuk kata).
- Maksimal 40 pemain per ruangan. Kelas 41–80 memakai dua ruangan (GDD, "Ukuran kelompok").
- Nama panggilan 1–16 karakter, unik tanpa membedakan huruf besar dan kecil. Tidak ada data pribadi lain.
- Token sesi disimpan di HP. Refresh atau sinyal putus menyambung ke tim yang sama. Pemain yang dikeluarkan tidak bisa kembali dengan token lamanya.
- Layar host tidak pernah menerima agenda rahasia. HP hanya menerima agenda timnya sendiri, dan baru setelah briefing dimulai.
- Tim tanpa anggota saat briefing dimainkan lewat konsol fasilitator (Mode tanpa HP). Pemain yang datang terlambat masuk ke tim terkecil.
- Snapshot disimpan segera setiap ganti fase atau ada pemain baru, dan maksimal 0,5 detik setelah perubahan lain. Server yang di-restart memulihkan semua ruangan.

## Reaksi langsung dan momen besar

HP bisa mengirim empat reaksi (ngakak, geram, tepuk tangan, boros) saat Krisis, Hasil, dan Linimasa; tombol suka di linimasa ikut mengirim tepuk tangan. Reaksi melayang dari bawah layar utama. Server meneruskannya langsung ke layar utama tanpa menyimpan dan tanpa menyiarkan ulang tampilan, dengan batas satu reaksi per HP setiap 0,8 detik. Saat "Kurangi gerak" aktif, layar hanya menampilkan hitungannya.

Momen besar: hitung mundur 3-2-1 sebelum Hasil (HP menunggu hitungan yang sama), kilat merah dan guncangan saat negara kolaps, konfeti untuk akhir Sejahtera, dan papan peringkat yang batangnya tumbuh satu per satu dengan pemenang terakhir. Semua mengikuti "Kurangi gerak".

## Tingkat kesulitan

Fasilitator memilih saat membuka ruangan (bawaan: Pemula).

- **Pemula.** Setiap kartu krisis memberi tiap tim tiga pilihan respons yang ditulis khusus untuk krisis itu (`engine/src/content/responses.ts`), masing-masing dengan akibatnya dalam kata ("Harga turun"). Murid memilih dari nama polosnya (`plain.ts`); nama lucu dan deskripsinya baru dibuka di Hasil. Tidak ada pilihan kebijakan tuas, kekuatan khusus, atau tebak agenda. Kesepakatan berbentuk "tim kami memilih respons X". **Aturan muncul satu per tahun:** tahun 1 (dan Tahun 0) hanya memilih, tanpa Negosiasi; Negosiasi dan poin janji mulai tahun 2; efek "tahun depan" mulai tahun 3, dan sebelum itu semua efek respons langsung terjadi (`pemulaBertahap` di `engine/src/rules.ts`). Aturan krisis dua kali lipat sudah dihitung ke dalam efek yang ditampilkan. Beban rutin Kas dan "setengah efek saat Kas tipis" hanya ada di Lanjutan, jadi di Pemula tidak ada biaya yang tidak tertulis di pilihan; aturan krisis akhir tahun dan hasil tahun lalu disebut di kartu masalah. Tiga agenda yang tidak cocok tanpa tuas (APBN Sehat, Ekspansi, Pengawas) tidak diundi. Kelas pemula yang tidak menebak langkah tim lain bertahan sekitar 58% (`npx tsx engine/sim/kelas.ts`; targetnya 40–60%). Negosiasi dilewati kalau kurang dari dua tim memakai HP, dan Pengesahan bertambah 30 detik untuk tiap tim tanpa HP.
- **Lanjutan.** Aturan lengkap: tangan tiga kartu kebijakan acak, pilihan kebijakan dan kekuatan tiap peran, dan tebak agenda di akhir. Tim yang punya kartu jawaban krisis tahun itu (kartu dengan tanda yang digandakan krisis) selalu mendapatkannya di tangan.

Respons Pemula diubah menjadi kartu biasa (`rsp_<krisis><Peran><A|B|C>`), jadi validasi, resolusi, pengungkapan, dan pengecekan kesepakatan memakai jalur yang sama dengan Lanjutan.

## Paket krisis

Fasilitator juga memilih paket krisis (bawaan: paket terbaru). **Paket terbaru (Okt 2026)** berisi tujuh krisis dari berita 19 September–19 Oktober 2026 yang sudah difiksikan. **Klasik** berisi dua belas krisis bawaan. Tahun 3 selalu mendapat kartu `global` dari paket yang dipilih. Cara menambah paket bulan berikutnya: `docs/paket-krisis.md`.

## Putaran tahunan

Tabel ini menjelaskan Lanjutan. Yang berbeda di Pemula ada di bawahnya.

| Fase | Durasi bawaan | Yang terjadi |
| --- | --- | --- |
| Krisis | tanpa timer | Kartu krisis di layar utama: judul, narasi (≤ 60 kata), efek, aturan tahun ini, pertanyaan tim, dan tag konsep. HP menampilkan hal yang sama plus "Tahukah Anda" (peristiwa nyata serupa, hanya judul dan sumber). Tahun 5 dibuka dengan survei Kepercayaan. |
| Rapat tim | 3 menit | Pertanyaan kartu krisis tampil besar di layar utama, di atas lima kartu tim dengan statusnya. Di HP, kartu dilihat satu per satu: meter negara di atas menunjukkan perkiraan arah dampaknya. Melihat kartu belum memilih; **Pilih ini** yang mengirim suara. Di Lanjutan, setiap pilihan kebijakan dan kekuatan lalu ditanyakan di layarnya sendiri, dan suara baru terkirim kalau semuanya terjawab. Sesudahnya HP menunjukkan pilihan sendiri dan suara tim, dan pilihan masih bisa diganti. Jubir menekan **Tim kami selesai** bila sudah sepakat. |
| Negosiasi | 3 menit | Jubir memilih tim, melihat kesepakatan siap pakai satu per satu, lalu menawarkannya (atau menyusun sendiri dalam dua langkah). Tawaran yang masuk mengambil alih layar HP tim penerima sebagai tiket dua sisi, "Kamu dapat" dan "Kamu janji", dan menggetarkan semua HP tim itu; Jubir yang menjawab. Kalau Jubir sedang menyusun tawaran, tawaran baru muncul sebagai pemberitahuan dan susunannya tidak hilang. Kesepakatan yang disetujui tampil di Meja kesepakatan; tawaran yang belum dijawab kedaluwarsa. |
| Pengesahan | 1 menit | Jubir menahan SAH 1 detik untuk mengesahkan pilihan terbanyak tim (berubah langsung bila suara berubah), kecuali Jubir memilih lain di fase ini. Setiap janji tim ditampilkan dengan peringatan kalau keputusan itu mengingkarinya. Jika waktu habis, pilihan terbanyak per bagian yang dipakai (seri: pilihan yang masuk lebih dulu). Fase berakhir begitu kelima tim sah. |
| Hasil | tanpa timer | Hitung mundur 3-2-1, lalu keputusan dibuka satu per satu (dampak terbesar terakhir), lalu setiap perubahan indikator dengan penyebabnya, lalu kesepakatan ditepati atau robek. HP baru menampilkan keputusan tim sendiri saat layar utama sampai di tim itu. |
| Linimasa | tanpa timer | Kartu besar Harian TEI dengan headline dan foto krisis, komentar warga, pejabat parodi, dan buzzer sebagai gelembung, lalu kelima indikator dengan perubahannya tahun itu. Layar utama juga punya tab tagar yang sedang ramai dan grafik perjalanan negara. HP menampilkan berita yang sama, nasib janji tim, dan tombol suka. |

**Di Pemula**, tujuan permainan ("Jaga negara sampai tahun 5. Poin terbanyak menang.") selalu tampil di HP dan layar utama. HP juga menunjukkan perkiraan poin akhir, yaitu poin kalau permainan selesai sekarang: misi, negara, dan janji. Langkahnya:

| Fase | Yang berbeda di Pemula |
| --- | --- |
| Briefing | Satu layar di HP: tiga aturan pendek dan misi rahasia. |
| Krisis | Satu foto, satu kalimat masalah, dan indikator yang bergerak. |
| Rapat tim | Tiga pilihan di satu layar, dengan akibat baik dan buruk terpisah. Menyentuh satu pilihan membuka pratinjau: indikator mana yang membaik atau memburuk, dampaknya pada misi, dan janji yang ditepati atau diingkari. Baru **Ya, pilih ini** yang mengirim suara. |
| Negosiasi | Mulai tahun 2. Tawaran berbunyi "Mereka pilih" dan "Kamu pilih", masing-masing dengan akibatnya. |
| Pengesahan | Sama, tanpa pilihan kebijakan lain. Di tahun 1 fase ini langsung mengikuti Rapat tim. |
| Hasil | Layar utama membuka pilihan tiap tim beserta leluconnya, lalu penyebab, janji, dan "Kenapa berubah?". HP menampilkan hasil tim sendiri, "Kata warga", janji, misi, dan kelima indikator. |
| Linimasa | Hanya berita dan tiga komentar di HP; keadaan negara dan penyebabnya ada di layar utama, tanpa grafik perjalanan. |

Hanya tiga fase bicara yang berwaktu. Fase tanpa timer (juga briefing peran dan tebak agenda) menunggu fasilitator menekan **Lanjut →** di kanan atas layar utama atau di konsol.

Rapat tim dan Negosiasi berakhir lebih cepat kalau semua tim sudah selesai: Juru Bicara setiap tim menekan **Tim kami selesai** di HP (bisa dibatalkan), atau fasilitator menandai tim dari konsol. Tim tanpa HP dan tim yang keputusannya sudah disahkan dihitung selesai. Kartu tim di layar utama berubah menjadi "Siap".

**Layar utama** menceritakan tahun sebagai enam babak, masing-masing dengan warna latar yang sama dengan HP: krisis merah, rapat pink, negosiasi putih gading, pengesahan pink muda, hasil dan linimasa hitam. Baris atas memuat nama babak, tahun, dan rel lima langkah (empat di tahun Pemula tanpa Negosiasi); babak berwaktu punya jam bundar besar di samping judulnya. Setiap babak punya satu fokus: krisis, pertanyaan rapat, Meja kesepakatan, tim yang sudah sah, pengungkapan, lalu Harian TEI. Angka negara tampil sebagai strip di kaki layar. Isi biasa muat dalam satu layar proyektor; isi yang sangat panjang bisa digulir.

**HP pemain** menampilkan satu tugas per layar, dengan tombol utama di bawah dalam jangkauan jempol. Header menunjukkan rel lima langkah, nama langkah dan tahun, penanda Jubir, jam, dan satu tombol berlambang tim. Tombol itu membuka **Kartu tim** dari layar mana pun: sumber daya pribadi, agenda rahasia, kartu peran, anggota, krisis dan aturannya, kesepakatan yang disetujui, dan papan negara. Lembar itu menutup sendiri saat fase berganti, dan pilihan yang belum selesai tidak hilang.

Fase berwaktu total 7 menit per tahun, atau 4 menit di tahun Pemula tanpa Negosiasi. Tempo Santai menambah 50%. Fasilitator bisa menjeda, menambah 30 detik, atau melewati fase dari konsol (tombol K di layar utama). Detak jam 10 detik terakhir berhenti seketika saat dijeda, dan saat dilanjutkan mulai lagi di titik yang sesuai dengan sisa waktu. Setelah tahun 5 atau kolaps: tebak agenda dan tunjuk Oknum (tanpa timer; lanjut otomatis setelah semua tim menebak), lalu hasil akhir dengan skor dari engine, garis waktu, dan daftar headline.

Konsol fasilitator juga mengisi keputusan dan tebakan tim tanpa HP, atau mengambil alih tim yang macet.

## Tahun 0 latihan

Opsi saat membuka ruangan (bawaan: aktif). Setelah briefing, kelas memainkan satu tahun penuh dengan fase yang sama (di Pemula tanpa Negosiasi) dengan Rapat 90 detik, Negosiasi 90 detik, dan Pengesahan 40 detik, di negara simulasi dengan krisis ringan tanpa aturan khusus. Layar utama memakai label Latihan dan mengganti petunjuk fase dengan satu-dua kalimat pemandu; HP menampilkan kartu pemandu, dengan versi khusus untuk Jubir di fase Negosiasi dan Pengesahan.

Negara asli disimpan selama latihan dan dikembalikan utuh sesudahnya: keputusan, kesepakatan, skor, dan koran latihan dibuang. Fasilitator bisa melewati latihan dari layar briefing atau mengakhirinya kapan saja dari konsol.

## Debrief terpandu

Setelah skor keluar, fasilitator memandu delapan bagian (tujuh tanpa kuis) dari layar utama (tombol di kaki layar atau panah kiri-kanan). Semua HP ikut berpindah.

| Bagian | Layar utama | HP |
| --- | --- | --- |
| Hasil | Ending, Oknum, gelar (Paling Menepati Janji, Paling Licin, Penyelamat Tahun Krisis, Paling Berpengaruh), skor | Skor dan gelar tim sendiri |
| Garis waktu | Lima grafik kecil 0–10 dengan zona bahaya, penanda peristiwa per tahun, tabel. Titik bisa diketuk. | Lihat layar utama |
| Sebab-akibat | Titik balik terbesar, lalu setiap penyebab perubahan dengan nama tim. Efek tertunda menunjukkan tahun dan keputusan asalnya. | Rantai yang sama, baris tim sendiri ditebalkan |
| Buka agenda | Agenda dibuka satu per satu, dibandingkan dengan tebakan tim lain | Apakah tebakan timnya benar |
| Diskusi | Tiga putaran: Apa yang terjadi? Mengapa? Di dunia nyata? Pertanyaan diisi data sesi. | Pertanyaan yang sama plus satu pertanyaan refleksi per peran |
| Di Dunia Nyata | Peristiwa nyata yang mirip krisis terberat sesi itu, dengan sumber | Teks dan tautan sumber |
| Kuis akhir | Hasil kelas sebelum dan sesudah (jika kuis aktif) | Lima soal yang sama |
| Penutup | Ucapan terima kasih dan jumlah pemain yang sudah mengisi survei | Survei tiga pertanyaan dan komentar opsional |

## Kuis pra/pasca

Opsi saat membuka ruangan. Lima soal skenario, satu per tujuan belajar GDD (fiskal vs moneter, dampak tertunda, paradoks hemat, konflik kepentingan upah-harga, cetak uang dan defisit), ditambah pilihan "Tidak tahu" agar kuis awal tidak dipenuhi tebakan asal. Soal ada di `src/content/quiz.ts`.

- Kuis awal terbuka di HP selama lobi dan briefing, dan tertutup begitu permainan dimulai (termasuk Tahun 0). Layar lobi menampilkan berapa pemain sudah selesai.
- Kuis akhir terbuka ketika fasilitator sampai di bagian terakhir debrief, "Kuis akhir".
- Layar utama hanya menampilkan angka kelas: persentase benar per soal sebelum dan sesudah, dan rata-rata untuk pemain yang ikut keduanya (target GDD: +20 poin). Tidak ada nama atau skor perorangan.
- Kunci jawaban dan penjelasan baru dikirim ke layar dan HP setelah fasilitator menekan "Tampilkan jawaban benar". HP menunjukkan skor sendiri (sebelum → sesudah) setelah kuis akhir dikirim.
- Setiap pemain menjawab sekali per kuis. Ekspor CSV per nama panggilan tersedia di konsol untuk guru.

## Kartu peran dan glosarium

**Kartu peran di HP.** Kartu ini terbuka saat briefing, dan bisa dibuka kembali sepanjang permainan. Isinya:

- apa yang dipedulikan peran itu;
- pilihan kebijakan beserta efek tiap pilihan;
- kekuatan khusus;
- angka rahasia tim;
- kawan dan lawan.

Isinya sama dengan lembar peran di kit cetak (`engine/src/content/briefs.ts`). Hanya kalimat yang khusus untuk kertas yang berbeda, misalnya dadu dan token.

**Glosarium** (`web/src/content/glossary.ts`). Istilah ekonomi bisa diketuk di narasi dan pertanyaan krisis, tag konsep, kartu peran, dan penjelasan kuis. Penjelasannya satu kalimat, dengan tingkat baca kelas 10–12. Di HP, penjelasan muncul sebagai lembar di bagian bawah layar. Setiap konsep kartu krisis wajib punya entri, dan tes akan gagal jika ada yang belum.

## Survei dan telemetri

Survei penutup terbuka di HP ketika debrief sampai di bagian Penutup. Isinya tiga pertanyaan skala 1–5 (keseruan, kejelasan aturan, membantu memahami) dan satu komentar opsional, maksimal 200 karakter. Kalau kuis akhir belum diisi, HP menampilkan kuis dulu.

- **Layar utama** hanya menampilkan jumlah yang sudah mengisi, supaya kelas tidak terpengaruh.
- **Konsol** menampilkan rata-rata, sebaran per skor, dan komentar. Target GDD: keseruan rata-rata minimal 4.

Telemetri anonim dicatat sepanjang sesi:

- waktu rencana dan waktu nyata tiap fase, berapa lama dijeda, tambahan waktu, dan cara fase berakhir (waktu habis, dilewati fasilitator, atau semua tim selesai lebih cepat);
- jeda, tambah waktu, lewati fase, ganti tempo, pemain dikeluarkan;
- sambung ulang HP dan layar utama;
- aksi yang ditolak per kode galat, dan galat skrip dari browser (baris pertama saja, maksimal 20 pesan berbeda).

Laporan sesi (`src/report.ts`) merangkum semua itu bersama keputusan per tim per tahun, kesepakatan, hasil akhir, kuis, survei, dan tiga ukuran keberhasilan GDD: tim yang membuat kesepakatan, keseruan, dan kenaikan kuis. **Laporan tidak memuat nama panggilan, ID pemain, atau token.** Tim hanya disebut dengan perannya, dan selama Tahun 0 laporan hanya mencakup negara asli.

Laporan dikirim ke tiga tempat:

1. File `data/telemetry/<id>.json`, ditulis ulang sepanjang sesi. Sesi yang berhenti di tengah tetap meninggalkan catatan waktunya.
2. Webhook (`TELEMETRY_WEBHOOK_URL`): dikirim saat permainan selesai, lalu paling sering sekali per menit, dan sekali lagi saat ruangan dibersihkan. Penerima sebaiknya menyimpan berdasarkan `id`, karena sesi yang sama bisa terkirim beberapa kali.
3. Konsol fasilitator: tombol "Laporan sesi (JSON)" dan "Survei (CSV)". Hanya versi fasilitator yang memuat komentar survei. Komentar tidak ikut ke file maupun webhook, karena isinya bisa saja menyebut nama.

### Laporan ke Google Sheets

Spreadsheet laporan bisa menjadi penerima webhook lewat `tools/sheets-telemetry/Code.gs`, sebuah Apps Script kecil. Setiap sesi menjadi satu baris di tab **Sesi**, dengan rincian di tab **Waktu** (per fase), **Tahun** (krisis, judul koran, indikator), dan **Mentah** (JSON lengkap). Tab **Ringkasan** menghitung ukuran keberhasilan GDD dari tab Sesi. Kiriman ulang untuk sesi yang sama menimpa barisnya, jadi tidak ada duplikat.

Pemasangan cukup sekali:

1. Buka spreadsheet, lalu **Extensions → Apps Script**. Ganti isi `Code.gs` dengan isi file `tools/sheets-telemetry/Code.gs`, lalu simpan.
2. Buka **Project Settings → Script Properties**. Tambahkan properti `KUNCI` berisi kata acak yang panjang.
3. Pilih **Deploy → New deployment → Web app**, dengan *Execute as: Me* dan *Who has access: Anyone*. Izinkan akses ke spreadsheet, lalu salin alamat web app (berakhiran `/exec`).
4. Di Render → **Environment**, isi `TELEMETRY_WEBHOOK_URL` dengan `<alamat web app>?key=<KUNCI>`, lalu simpan. Render akan restart sendiri.
5. Uji dengan membuka `<alamat web app>` di browser. Halaman harus menampilkan "TEI: penerima laporan siap." Mainkan satu sesi singkat; baris pertama akan muncul di tab Sesi.

Penerima menolak kiriman tanpa kunci yang benar dan isi yang bukan laporan TEI. Kalau kode Apps Script diubah, buat versi baru di **Deploy → Manage deployments**. Alamatnya tetap sama.

## Art & audio

Tampilan mengikuti merek TEI (economic.co.id dan feed Instagram @theeconomicinfluence). Rinciannya ada di [`docs/art-audio.md`](../docs/art-audio.md).

- **Merek:** logo TEI di setiap layar, merah TEI `#c30700` di atas putih gading, judul Geist yang rapat, Georgia (lewat Gelasio) untuk Harian TEI dan aksen miring, seperti serif editorial di situs TEI, satu bidang warna per fase, dan kartu putih bergaris tinta tebal dengan sudut bulat.
- **Warna peran:** bisa dibedakan oleh pengidap buta warna, dan selalu disertai pola dan kode huruf.
- **Gerak:** setiap gerak punya makna (cap, kertas, tinta), dengan versi kurangi gerak.

Audio hanya keluar dari layar utama:

- 25 cue diturunkan dari perubahan state.
- Tiga loop musik berganti menurut Keresahan.
- Konsol menyediakan bisu, volume, musik, efek, dan sakelar kurangi gerak.

HP hanya bergetar.

Ilustrasi dibuat dari kode di `web/art/` (`npm run art:build`): lima karikatur peran × empat ekspresi dan 13 ilustrasi kartu krisis. Diorama kota enam distrik bereaksi pada papan di layar utama. Suara dipasang lewat `web/public/audio/manifest.json` tanpa mengubah kode. Rinciannya ada di `docs/art-audio.md`.

Ekspor di konsol (K): tiga CSV (garis waktu, keputusan per tim, log kesepakatan; pemisah titik koma untuk Excel berbahasa Indonesia) dan Edisi Khusus, halaman semua headline dan hasil yang siap dicetak atau disimpan sebagai PDF.

## Belum dibuat

- Teks Harian TEI (8 varian per tag, 20 kombinasi) perlu ditinjau editor ekonomi dan pembaca sensitivitas sebelum pilot.
- Rekaman suara final dari sound designer (brief: `docs/art-audio.md`).
