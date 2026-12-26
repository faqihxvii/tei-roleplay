import type { Role } from '../types';

// The crises of Mode Sederhana. Ids match the drawings in web/public/art/crisis. For each team one way
// to help that costs it something, and one way to profit that hurts everyone when too many do it.
// Rules: verb first, at most 28 characters; fictional officials only; no real people or brands.
// test/sederhana.test.ts checks them.

export interface Dilema {
  id: string;
  judul: string;
  cerita: string;
  opsi: Record<Role, { bantu: string; untung: string }>;
  /** What the projector says when enough, or too few, teams helped. */
  teratasi: string;
  gagal: string;
  /** One reaction from a fictional citizen for each ending. */
  cuitan: { teratasi: { nama: string; isi: string }; gagal: { nama: string; isi: string } };
}

export const DILEMA: Dilema[] = [
  {
    id: 'c_cabai', judul: 'Cabai mahal',
    cerita: 'Hujan salah musim merusak kebun cabai. Harga naik tiap hari, dan warung mulai menghitung sambal per sendok.',
    opsi: {
      pemerintah: { bantu: 'Subsidi harga cabai', untung: 'Adakan festival sambal' },
      bankSentral: { bantu: 'Tahan uang beredar', untung: 'Seminar inflasi di hotel' },
      pengusaha: { bantu: 'Jual harga normal', untung: 'Timbun cabai' },
      buruh: { bantu: 'Lembur antar cabai', untung: 'Mogok minta uang sambal' },
      masyarakat: { bantu: 'Beli secukupnya', untung: 'Borong cabai' },
    },
    teratasi: 'Harga cabai turun. Sambal kembali gratis di warung.',
    gagal: 'Cabai hilang dari pasar. Gorengan disajikan dengan foto cabai.',
    cuitan: { teratasi: { nama: 'Warung Bu Tini', isi: 'Sambal boleh nambah lagi. Kerupuk tetap bayar ya.' }, gagal: { nama: 'Warung Bu Tini', isi: 'Hari ini menunya nasi goreng tidak pedas. Pedasnya di harga.' } },
  },
  {
    id: 'c_beras', judul: 'Beras langka',
    cerita: 'Kemarau panjang memangkas panen. Gudang negara bilang stok aman, tetapi gudangnya di provinsi sebelah.',
    opsi: {
      pemerintah: { bantu: 'Buka gudang beras', untung: 'Rapat beras di luar negeri' },
      bankSentral: { bantu: 'Biayai kredit petani', untung: 'Simpan dana di bunga tinggi' },
      pengusaha: { bantu: 'Jual tanpa menaikkan harga', untung: 'Timbun beras' },
      buruh: { bantu: 'Angkut beras, upah biasa', untung: 'Minta jatah beras dulu' },
      masyarakat: { bantu: 'Bagi beras ke tetangga', untung: 'Borong lima karung' },
    },
    teratasi: 'Beras sampai ke pasar. Piring kembali penuh.',
    gagal: 'Rak beras kosong. Warga diminta kenyang dengan pidato.',
    cuitan: { teratasi: { nama: 'Pak RT 05', isi: 'Beras sudah ada. Rapat RT batal, semua sibuk makan.' }, gagal: { nama: 'Pak RT 05', isi: 'Beras habis, tapi spanduk "stok aman" ada tiga.' } },
  },
  {
    id: 'c_antrebbm', judul: 'Antrean bensin',
    cerita: 'Kapal bensin terlambat. Antrean mengular sampai lampu merah berikutnya, lalu ke kelurahan sebelah.',
    opsi: {
      pemerintah: { bantu: 'Pakai kas untuk kirim bensin', untung: 'Isi penuh mobil dinas' },
      bankSentral: { bantu: 'Lepas cadangan dolar', untung: 'Simpan dolar, tunggu naik' },
      pengusaha: { bantu: 'Bagi stok ke kota lain', untung: 'Jual bensin eceran mahal' },
      buruh: { bantu: 'Lembur di depo', untung: 'Minta bonus antre' },
      masyarakat: { bantu: 'Naik bus dulu', untung: 'Isi jeriken diam-diam' },
    },
    teratasi: 'Bensin lancar lagi. Antrean bubar sebelum sempat arisan.',
    gagal: 'Pom bensin tutup. Motor didorong berjamaah.',
    cuitan: { teratasi: { nama: 'Rian Kurir', isi: 'Paket jalan lagi. Alasan telat saya habis.' }, gagal: { nama: 'Rian Kurir', isi: 'Antre dari pagi. Dapat teman tiga, bensin nol.' } },
  },
  {
    id: 'c_phkmassal', judul: 'Pabrik mau tutup',
    cerita: 'Pesanan ekspor anjlok. Pabrik terbesar di kota menyiapkan surat PHK, dan suratnya dicetak lembur.',
    opsi: {
      pemerintah: { bantu: 'Biayai gaji sementara', untung: 'Resmikan pabrik kosong' },
      bankSentral: { bantu: 'Turunkan bunga', untung: 'Jaga laba, tolak kredit' },
      pengusaha: { bantu: 'Pertahankan pekerja', untung: 'PHK, lalu bagi bonus' },
      buruh: { bantu: 'Sepakati kerja bergilir', untung: 'Ambil pesangon duluan' },
      masyarakat: { bantu: 'Beli produk lokal', untung: 'Borong impor murah' },
    },
    teratasi: 'Pabrik tetap buka. Surat PHK jadi bungkus gorengan.',
    gagal: 'Pabrik tutup. Lowongan yang tersisa: penjaga pabrik tutup.',
    cuitan: { teratasi: { nama: 'Sari Shift Malam', isi: 'Masih kerja besok. Belum pernah sesenang ini lihat jadwal lembur.' }, gagal: { nama: 'Sari Shift Malam', isi: 'Kata pejabat ini peluang wirausaha. Modalnya mana?' } },
  },
  {
    id: 'c_listrik', judul: 'Listrik padam',
    cerita: 'Pembangkit tua menyerah. Tiga provinsi gelap, dan lift kantor kementerian berhenti tepat di antara dua lantai.',
    opsi: {
      pemerintah: { bantu: 'Bayar perbaikan sekarang', untung: 'Beli genset untuk kantor' },
      bankSentral: { bantu: 'Danai pembangkit baru', untung: 'Pindah rapat ke kota terang' },
      pengusaha: { bantu: 'Matikan mesin saat puncak', untung: 'Naikkan harga lilin' },
      buruh: { bantu: 'Perbaiki kabel malam ini', untung: 'Tagih upah gelap-gelapan' },
      masyarakat: { bantu: 'Hemat listrik bergiliran', untung: 'Sambung kabel tetangga' },
    },
    teratasi: 'Lampu menyala lagi. Lift kementerian juga.',
    gagal: 'Gelap berlanjut. Penjual lilin masuk daftar orang kaya.',
    cuitan: { teratasi: { nama: 'Dewi Kelas 11', isi: 'Listrik nyala. Alasan belum mengerjakan PR ikut padam.' }, gagal: { nama: 'Dewi Kelas 11', isi: 'Belajar pakai lilin. Rasanya seperti pahlawan nasional.' } },
  },
  {
    id: 'c_makansiang', judul: 'Makan siang basi',
    cerita: 'Program makan siang gratis dikebut. Puluhan siswa sakit perut, dan pejabat menyebutnya dinamika di lapangan.',
    opsi: {
      pemerintah: { bantu: 'Periksa semua dapur', untung: 'Foto bersama kotak makan' },
      bankSentral: { bantu: 'Talangi dana dapur bersih', untung: 'Tunda pencairan dana' },
      pengusaha: { bantu: 'Pakai bahan segar', untung: 'Kurangi lauk, tagih penuh' },
      buruh: { bantu: 'Masak ulang dari awal', untung: 'Pulang cepat, lauk dibawa' },
      masyarakat: { bantu: 'Ikut jaga dapur sekolah', untung: 'Jual jatah makan siang' },
    },
    teratasi: 'Dapur bersih, siswa sehat. Lauknya kini bisa dikenali.',
    gagal: 'Puskesmas penuh. Menu besok: tablet lambung.',
    cuitan: { teratasi: { nama: 'Bu Guru Ningsih', isi: 'Hari ini semua makan, semua masuk kelas. Dua-duanya rekor.' }, gagal: { nama: 'Bu Guru Ningsih', isi: 'Satu kelas izin ke toilet. Bergantian. Seharian.' } },
  },
  {
    id: 'c_pinjolguru', judul: 'Jerat pinjaman kilat',
    cerita: 'Pinjaman cair lima menit, bunganya seumur hidup. Penagih mulai menelepon tetangga, mantan, dan wali kelas.',
    opsi: {
      pemerintah: { bantu: 'Tutup pinjaman ilegal', untung: 'Terima sponsor pinjaman' },
      bankSentral: { bantu: 'Beri kredit bunga rendah', untung: 'Biarkan, bukan urusan kami' },
      pengusaha: { bantu: 'Beri karyawan uang muka', untung: 'Buka pinjaman sendiri' },
      buruh: { bantu: 'Isi kas koperasi', untung: 'Pinjam dari kas koperasi' },
      masyarakat: { bantu: 'Patungan arisan darurat', untung: 'Pinjam atas nama teman' },
    },
    teratasi: 'Utang mereda. Telepon berdering tanpa ancaman.',
    gagal: 'Utang dibayar pakai utang. Penagih buka kantor cabang.',
    cuitan: { teratasi: { nama: 'Joko Bengkel', isi: 'HP bunyi, ternyata cuma ibu tanya sudah makan belum.' }, gagal: { nama: 'Joko Bengkel', isi: 'Ditagih utang orang yang bahkan saya tidak suka.' } },
  },
  {
    id: 'c_bursa', judul: 'Rupiah jatuh',
    cerita: 'Investor kabur dan rupiah melemah. Harga obat dan gandum naik, begitu juga tekanan darah menteri.',
    opsi: {
      pemerintah: { bantu: 'Potong anggaran perjalanan', untung: 'Kunjungan kerja ke pantai' },
      bankSentral: { bantu: 'Jual cadangan dolar', untung: 'Tukar gaji ke dolar' },
      pengusaha: { bantu: 'Bawa pulang uang ekspor', untung: 'Simpan untung dalam dolar' },
      buruh: { bantu: 'Tunda tuntutan upah', untung: 'Minta gaji dalam dolar' },
      masyarakat: { bantu: 'Tabung dalam rupiah', untung: 'Borong dolar' },
    },
    teratasi: 'Rupiah pulih. Menteri boleh tidur siang lagi.',
    gagal: 'Rupiah terjun. Uang monopoli mulai terlihat stabil.',
    cuitan: { teratasi: { nama: 'Koko Toko Kue', isi: 'Harga tepung turun. Ukuran donat kembali seperti dulu.' }, gagal: { nama: 'Koko Toko Kue', isi: 'Tepung naik lagi. Lubang donatnya kami perbesar.' } },
  },
  {
    id: 'c_judol', judul: 'Demam judi daring',
    cerita: 'Iklan "pasti menang" muncul di mana-mana. Yang pasti menang ternyata hanya bandarnya.',
    opsi: {
      pemerintah: { bantu: 'Biayai pusat pemulihan', untung: 'Pajaki bandar diam-diam' },
      bankSentral: { bantu: 'Blokir rekening bandar', untung: 'Nikmati biaya transfer' },
      pengusaha: { bantu: 'Tolak iklan judi', untung: 'Pasang iklan judi' },
      buruh: { bantu: 'Dampingi teman kecanduan', untung: 'Jadi admin judi' },
      masyarakat: { bantu: 'Laporkan situs judi', untung: 'Sebar tautan, dapat komisi' },
    },
    teratasi: 'Situs judi tumbang. Gaji sampai di rumah utuh.',
    gagal: 'Bandar makin kaya. Celengan ayam anak-anak ikut hilang.',
    cuitan: { teratasi: { nama: 'Ibu Kos Melati', isi: 'Bulan ini semua bayar kos. Saya sampai curiga.' }, gagal: { nama: 'Ibu Kos Melati', isi: 'Anak kos bilang uangnya "sedang diputar". Yang pusing saya.' } },
  },
  {
    id: 'c_potongan', judul: 'Pengemudi mogok',
    cerita: 'Potongan aplikasi naik lagi. Pengemudi ojek berhenti narik, dan seisi kota mendadak ingat cara berjalan kaki.',
    opsi: {
      pemerintah: { bantu: 'Tanggung asuransi pengemudi', untung: 'Makan siang bos aplikasi' },
      bankSentral: { bantu: 'Ringankan cicilan motor', untung: 'Naikkan biaya cicilan' },
      pengusaha: { bantu: 'Turunkan potongan', untung: 'Tambah biaya layanan' },
      buruh: { bantu: 'Narik sambil berunding', untung: 'Narik sendiri saat mogok' },
      masyarakat: { bantu: 'Bayar tarif adil', untung: 'Cari promo terus' },
    },
    teratasi: 'Pengemudi narik lagi. Kaki seisi kota boleh istirahat.',
    gagal: 'Kota lumpuh. Mal terdekat kini sejauh dua jam jalan kaki.',
    cuitan: { teratasi: { nama: 'Bang Udin Ojek', isi: 'Potongan turun. Akhirnya bensin dan anak sama-sama terisi.' }, gagal: { nama: 'Bang Udin Ojek', isi: 'Dapat bintang lima, dibayar terima kasih.' } },
  },
];

export const DILEMA_IDS = DILEMA.map(d => d.id);
export const dilema = (id: string): Dilema => {
  const found = DILEMA.find(d => d.id === id);
  if (!found) throw new Error(`Krisis tidak dikenal: ${id}`);
  return found;
};
