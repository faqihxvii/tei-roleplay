// Plain names for Mode Pemula's response cards. The card names in responses.ts are jokes, which a new
// player cannot act on; these say literally what the team does, so the choice reads at a glance.
// Rules: verb first, 2 to 4 words, at most 28 characters, true to the card's effects, and clearly
// different within a team's three. Rows are slots A, B, C. When a response changes, change its row
// too; test/plain.test.ts checks that every card has one.
// policies.ts is not imported (that would risk a cycle), so ids are built here the way it builds them.

type Row = readonly [a: string, b: string, c: string];
type TeamCode = 'Pem' | 'Bsn' | 'Ush' | 'Brh' | 'Msy';

const BY_CRISIS: Record<string, Record<TeamCode, Row>> = {
  beras: {
    Pem: ['Subsidi harga beras', 'Bangun irigasi sawah', 'Suruh warga makan ubi'],
    Bsn: ['Kurangi uang beredar', 'Umumkan data harga', 'Bilang harga segera turun'],
    Ush: ['Jual beras murah', 'Bangun penggilingan beras', 'Timbun beras'],
    Brh: ['Tuntut tunjangan beras', 'Beli beras bersama', 'Demo di gudang beras'],
    Msy: ['Belanja ke petani', 'Laporkan penimbun beras', 'Borong beras'],
  },
  pupuk: {
    Pem: ['Bagikan pupuk gratis', 'Bangun gudang pupuk', 'Bentuk tim penyelidik'],
    Bsn: ['Beri petani kredit murah', 'Pantau harga pangan', 'Tolak ikut campur'],
    Ush: ['Jual pupuk murah', 'Bangun pabrik pupuk', 'Suap demi jatah pupuk'],
    Brh: ['Tuntut upah tani naik', 'Ajak semua pihak berunding', 'Mogok tanam'],
    Msy: ['Beli langsung dari petani', 'Lacak pupuk selundupan', 'Tanam cabai sendiri'],
  },
  minyak: {
    Pem: ['Subsidi harga bensin', 'Bangun angkutan umum', 'Naikkan harga bensin'],
    Bsn: ['Naikkan bunga', 'Jelaskan rencana ke publik', 'Permudah kredit'],
    Ush: ['Tanggung ongkos kirim', 'Beli kendaraan listrik', 'Naikkan harga jual'],
    Brh: ['Tuntut uang transpor', 'Minta kerja dari rumah', 'Demo naik motor'],
    Msy: ['Naik angkot bersama', 'Laporkan pom bensin curang', 'Timbun bensin di rumah'],
  },
  listrik: {
    Pem: ['Bagikan genset gratis', 'Bangun pembangkit listrik', 'Suruh warga hemat listrik'],
    Bsn: ['Beri kredit panel surya', 'Tekan kenaikan harga', 'Bilang keadaan baik'],
    Ush: ['Sewa genset pabrik', 'Pasang panel surya', 'Liburkan sif tanpa gaji'],
    Brh: ['Tuntut gaji tetap dibayar', 'Atur ulang jam kerja', 'Ancam mogok kerja'],
    Msy: ['Ronda bersama tetangga', 'Bongkar perawatan palsu', 'Beli genset sendiri'],
  },
  asuransi: {
    Pem: ['Ganti uang nasabah', 'Bentuk lembaga penjamin', 'Biarkan nasabah rugi'],
    Bsn: ['Beri dana ke bank', 'Perketat pengawasan', 'Bilang keuangan aman'],
    Ush: ['Tanggung asuransi karyawan', 'Tanam modal di pabrik', 'Borong aset murah'],
    Brh: ['Tuntut jaminan pensiun', 'Ajari anggota soal investasi', 'Demo di kantor asuransi'],
    Msy: ['Pindahkan uang ke bank', 'Lacak uang nasabah', 'Tarik semua tabungan'],
  },
  pinjol: {
    Pem: ['Bantu lunasi utang warga', 'Blokir pinjol ilegal', 'Larang warga berutang'],
    Bsn: ['Ajari warga soal pinjaman', 'Beri kredit bunga rendah', 'Terbitkan laporan tahunan'],
    Ush: ['Pinjami karyawan uang', 'Bangun pinjaman resmi', 'Pasang iklan pinjol'],
    Brh: ['Tuntut upah naik', 'Ajari anggota atur uang', 'Hadang penagih utang'],
    Msy: ['Buat arisan darurat', 'Laporkan pinjol ke polisi', 'Bayar utang pakai utang'],
  },
  phk: {
    Pem: ['Bayari pesangon pekerja', 'Bangun balai latihan kerja', 'Sangkal ada PHK'],
    Bsn: ['Turunkan bunga', 'Buat kain impor mahal', 'Tekan kenaikan harga'],
    Ush: ['Kurangi jam kerja', 'Buat produk baru', 'Pindahkan pabrik'],
    Brh: ['Tuntut pesangon penuh', 'Sepakati kerja bergilir', 'Duduki pabrik'],
    Msy: ['Beli kain lokal', 'Bongkar impor ilegal', 'Beli kain impor murah'],
  },
  ojol: {
    Pem: ['Subsidi tarif pengemudi', 'Atur hak pengemudi', 'Ajak makan bos aplikasi'],
    Bsn: ['Beri kredit motor listrik', 'Ajari pengemudi atur uang', 'Tolak ikut campur'],
    Ush: ['Turunkan potongan', 'Beri pengemudi asuransi', 'Suap demi aturan tarif'],
    Brh: ['Tuntut tarif minimum', 'Runding dengan aplikasi', 'Mogok narik seminggu'],
    Msy: ['Beri tip lebih', 'Bongkar potongan rahasia', 'Pilih jalan kaki'],
  },
  data: {
    Pem: ['Beri korban ganti rugi', 'Bangun pusat data aman', 'Salahkan peretas asing'],
    Bsn: ['Wajibkan cek ulang nasabah', 'Ajari warga cegah penipuan', 'Bilang data bank aman'],
    Ush: ['Ganti kartu pelanggan', 'Perkuat keamanan data', 'Beli data bocor'],
    Brh: ['Tuntut tunjangan risiko', 'Latih anggota jaga data', 'Demo minta menteri mundur'],
    Msy: ['Ganti kata sandi', 'Lacak penjual data', 'Jual data sendiri'],
  },
  judol: {
    Pem: ['Bantu keluarga korban', 'Bangun pusat pemulihan', 'Pajaki bandar judi'],
    Bsn: ['Blokir rekening judi', 'Ajari warga bahaya judi', 'Biarkan transfer judi'],
    Ush: ['Tolak iklan judi', 'Buat gim edukasi', 'Suap demi iklan judi'],
    Brh: ['Minta gaji mingguan', 'Dampingi teman kecanduan', 'Pinjamkan kas serikat'],
    Msy: ['Hapus aplikasi judi', 'Bongkar promotor judi', 'Ikut main judi'],
  },
  rupiah: {
    Pem: ['Subsidi obat impor', 'Bangun pabrik lokal', 'Kampanye cinta rupiah'],
    Bsn: ['Jual cadangan dolar', 'Naikkan bunga', 'Biarkan rupiah melemah'],
    Ush: ['Pakai bahan lokal', 'Buka pasar ekspor', 'Simpan untung dalam dolar'],
    Brh: ['Tuntut upah naik', 'Runding bonus ekspor', 'Demo harga mahal'],
    Msy: ['Ganti gandum dengan singkong', 'Laporkan penimbun obat', 'Tukar tabungan ke dolar'],
  },
  resesi: {
    Pem: ['Beri pekerja bantuan tunai', 'Bangun jalan desa', 'Potong dana pendidikan'],
    Bsn: ['Turunkan bunga', 'Jaga nilai rupiah', 'Beri pidato penenang'],
    Ush: ['Jual ke pasar lokal', 'Beli mesin baru', 'Suap demi pajak ringan'],
    Brh: ['Tuntut upah tetap dibayar', 'Sepakati potong jam kerja', 'Demo di kawasan pabrik'],
    Msy: ['Belanja di warung tetangga', 'Awasi dana bantuan', 'Tunda semua belanja'],
  },
  latihan: {
    Pem: ['Luruskan gosip di TV', 'Jual gula murah', 'Diamkan gosip'],
    Bsn: ['Umumkan harga asli', 'Kurangi uang beredar', 'Bilang harga akan naik'],
    Ush: ['Tahan harga gula', 'Tambah stok gula', 'Naikkan harga gula'],
    Brh: ['Minta gaji naik', 'Sebarkan info resmi', 'Ikut borong gula'],
    Msy: ['Cek kebenaran kabar', 'Lacak sumber gosip', 'Borong gula'],
  },
  cabai: {
    Pem: ['Subsidi cabai', 'Bangun gudang dingin', 'Suruh warga tanam cabai'],
    Bsn: ['Naikkan bunga', 'Umumkan data harga', 'Salahkan cuaca'],
    Ush: ['Jual sambal murah', 'Modali petani cabai', 'Pakai saus botol murah'],
    Brh: ['Tuntut uang makan', 'Buka kantin murah', 'Demo di kementerian'],
    Msy: ['Masak di rumah', 'Laporkan tengkulak curang', 'Borong cabai'],
  },
  makansiang: {
    Pem: ['Tambah porsi makan', 'Periksa semua dapur', 'Anggap keracunan wajar'],
    Bsn: ['Umumkan hitungan inflasi', 'Ingatkan anggaran jebol', 'Beri kredit ke dapur'],
    Ush: ['Tingkatkan mutu dapur', 'Buka dapur baru', 'Kurangi lauk'],
    Brh: ['Bentuk serikat juru masak', 'Tuntut upah naik', 'Mogok masak sehari'],
    Msy: ['Bawa bekal sendiri', 'Awasi dapur sekolah', 'Sebar foto makanan basi'],
  },
  antrebbm: {
    Pem: ['Tambah bensin subsidi', 'Bangun gudang bensin', 'Batasi hari beli bensin'],
    Bsn: ['Tahan nilai rupiah', 'Umumkan perkiraan harga', 'Tolak ikut campur'],
    Ush: ['Antar bensin ke nelayan', 'Beli motor listrik', 'Jual bensin mahal'],
    Brh: ['Minta kerja dari rumah', 'Tuntut uang transpor', 'Blokir jalan depo'],
    Msy: ['Naik sepeda', 'Laporkan penimbun bensin', 'Isi bensin tiap hari'],
  },
  pinjolguru: {
    Pem: ['Lunasi utang guru', 'Ajarkan keuangan di sekolah', 'Adakan seminar di hotel'],
    Bsn: ['Ajak warga cek izin', 'Batasi bunga pinjaman', 'Lempar ke lembaga lain'],
    Ush: ['Pinjami karyawan tanpa bunga', 'Bangun koperasi pinjaman', 'Pasang iklan pinjol'],
    Brh: ['Tuntut gaji tepat waktu', 'Ajari anggota atur uang', 'Demo penagih pinjol'],
    Msy: ['Belajar hitung bunga', 'Laporkan pinjol ilegal', 'Bayar utang pakai utang'],
  },
  phkmassal: {
    Pem: ['Beri korban bantuan tunai', 'Bangun kawasan pabrik', 'Buka pelatihan online'],
    Bsn: ['Turunkan bunga', 'Beri pabrik kredit murah', 'Tekan kenaikan harga'],
    Ush: ['Kurangi jam kerja', 'Beli mesin baru', 'Pindahkan pabrik'],
    Brh: ['Tuntut pesangon penuh', 'Minta pelatihan kerja', 'Duduki pabrik'],
    Msy: ['Beli produk lokal', 'Buka usaha bersama', 'Tunda semua belanja'],
  },
  potongan: {
    Pem: ['Subsidi tarif penumpang', 'Beri pengemudi jaminan', 'Bilang masalah beres'],
    Bsn: ['Pantau tarif ojek', 'Beri kredit motor murah', 'Abaikan kenaikan tarif'],
    Ush: ['Hemat biaya kantor', 'Ajak pengemudi berunding', 'Tambah biaya layanan'],
    Brh: ['Sepakati tarif bersama', 'Tuntut tarif naik', 'Mogok narik serentak'],
    Msy: ['Pindah naik bus', 'Beri pengemudi tip', 'Sebar foto struk mahal'],
  },
  bursa: {
    Pem: ['Tambah dana pasar saham', 'Perbaiki aturan saham', 'Suruh pejabat beli saham'],
    Bsn: ['Jual cadangan dolar', 'Naikkan bunga', 'Bilang ekonomi kuat'],
    Ush: ['Beli saham sendiri', 'Jual saham ke publik', 'Simpan uang dalam dolar'],
    Brh: ['Lindungi dana pensiun', 'Tuntut upah naik', 'Demo di gedung bursa'],
    Msy: ['Jangan jual saham', 'Pindah ke emas', 'Borong saham'],
  },
};

/** Plain name of every response card, keyed by card id (`rsp_cabaiPemA`). */
export const PLAIN_NAMES: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(BY_CRISIS).flatMap(([crisis, teams]) =>
    Object.entries(teams).flatMap(([team, row]) => row.map((name, i) => [`rsp_${crisis}${team}${'ABC'[i]}`, name]))),
);

/** What a response card literally does, or null for any other card. */
export function plainName(cardId: string): string | null {
  return Object.hasOwn(PLAIN_NAMES, cardId) ? PLAIN_NAMES[cardId]! : null;
}
