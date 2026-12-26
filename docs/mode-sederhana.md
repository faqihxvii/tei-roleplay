# Mode Sederhana

Satu pilihan yang diulang lima tahun. Mode ini terbuka di `/host`. Versi lengkap (Pemula dan Lanjutan) tetap ada di `/host?versi=lengkap` dan tidak berubah.

## Aturan

- **Tujuan:** kumpulkan 2 koin sebelum nyawa negara habis. Semua tim bisa menang bersama.
- Tiap tahun ada satu krisis. Tiap tim diam-diam memilih **Bantu negara** (0 koin) atau **Ambil untung** (1 koin, kalau krisis teratasi).
- Tim yang harus membantu: 2, 3, 3, 3, lalu 4. Sisanya pas 10 koin, yaitu 2 untuk tiap tim.
- Kurang yang membantu: tidak ada koin, dan negara kehilangan 1 dari 3 nyawa. Nyawa habis berarti semua kalah.
- Sebelum memilih, tiap tim boleh berjanji di depan umum. Janji boleh diingkari, tetapi catatannya terlihat semua.

## Jalannya satu tahun

| Langkah | Waktu | Layar depan | HP |
|---|---|---|---|
| Janji | 2 menit | Krisis, tim yang dibutuhkan, janji tiap tim | Janji tim |
| Pilih | 45 detik | Siapa yang sudah memilih | Pilihan rahasia |
| Hasil | sampai fasilitator lanjut | Pilihan dibuka satu per satu, lalu animasi | "Lihat layar depan", lalu hasil timnya |

Suara terbanyak menentukan pilihan tim; kalau seri, yang lebih dulu dipilih. Tim yang tidak memilih dianggap membantu. Tim tanpa pemain dimainkan komputer. Langkah Pilih selesai sendiri begitu semua pemain yang tersambung sudah memilih.

## Komputer

- Bank Sentral, Serikat Buruh, dan Masyarakat selalu menepati janji. Pemerintah dan Pengusaha kadang ingkar: peluangnya 20%, selama tim itu belum punya 2 koin. Layar depan menuliskan sifat tiap tim.
- Komputer mendahulukan tim yang paling jarang ingkar, lalu yang koinnya paling sedikit. Jadi tim yang berbohong menunggu giliran lebih lama.
- Bermain sendirian melawan komputer, pemain yang jujur menang sekitar 77% dan pemain yang berbohong sekitar 60%. Tanpa kedua sifat ini, keduanya selalu menang.

## Hasil simulasi

20.000 permainan memakai aturan yang sama. Tim berbagi giliran dengan adil, lalu tiap tim yang berjanji membantu ingkar dengan peluang tertentu.

| Peluang ingkar | Negara selamat | Rata-rata tim menang | Semua menang |
|---|---|---|---|
| 0% | 100% | 5,0 | 100% |
| 5% | 98% | 3,7 | 47% |
| 10% | 88% | 2,6 | 21% |
| 20% | 53% | 1,1 | 4% |
| 30% | 23% | 0,4 | 0% |

Angka ini memakai bot, bukan murid. Kalau di kelas negara terlalu sering runtuh, naikkan `NYAWA_AWAL` atau turunkan satu angka di `BUTUH`.

## Letak kode

| Bagian | Berkas |
|---|---|
| Aturan dan krisis | `engine/src/sederhana/` |
| Ruangan dan tampilan yang dikirim | `room/src/sederhana/` |
| Layar depan dan HP | `web/src/sederhana/`, `web/src/styles/sederhana.css` |
| Animasi | `web/motion/` |
| Tes | `engine/test/sederhana.test.ts`, `room/test/sederhana.test.ts`, `web/e2e/sederhana.mjs` |

## Animasi

Adegan di `web/motion/adegan/` dipakai dua kali: diputar langsung oleh game (`web/src/sederhana/Adegan.tsx`), dan menjadi isi video di Claude Motion. Setelah mengubah adegan, jalankan `node web/motion/build.mjs <folder>` untuk membuat dokumen Motion yang baru. Perubahan yang dibuat di halaman Motion tidak masuk sendiri ke game.
