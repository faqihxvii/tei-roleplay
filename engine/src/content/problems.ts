// Mode Pemula's one sentence per crisis: what happened and what it does to the country, at a glance.
// Rules: "cause, jadi effect", at most 12 words, and the effect names exactly the meters the crisis
// moves when it opens (its `effects`). A team's own number is left out: a class that hears "tabungan"
// looks for a meter that is not there. When a crisis changes, change its sentence too;
// test/problems.test.ts checks both.

export const CRISIS_PROBLEMS: Readonly<Record<string, string>> = {
  c_latihan: 'Gosip harga naik beredar, jadi warga resah.',

  c_beras: 'Kemarau merusak sawah, jadi harga beras naik dan warga resah.',
  c_pupuk: 'Pupuk subsidi hilang, jadi harga naik dan kepercayaan turun.',
  c_minyak: 'Minyak dunia mahal, jadi harga naik dan kas negara berkurang.',
  c_listrik: 'Listrik sering padam, jadi lapangan kerja turun dan warga resah.',
  c_asuransi: 'Asuransi besar gagal bayar, jadi kepercayaan turun.',
  c_pinjol: 'Pinjol ilegal menjerat banyak orang, jadi warga resah.',
  c_phk: 'Pabrik kain tutup, jadi banyak orang kehilangan kerja (PHK).',
  c_ojol: 'Pengemudi ojek online mogok, jadi lapangan kerja turun dan warga resah.',
  c_data: 'Data pribadi warga bocor, jadi kepercayaan turun banyak.',
  c_judol: 'Judi online menguras gaji, jadi warga resah.',
  c_rupiah: 'Nilai rupiah jatuh, jadi harga barang impor naik banyak.',
  c_resesi: 'Pembeli luar negeri sepi, jadi lapangan kerja dan kas negara turun.',

  c_cabai: 'Panen cabai gagal, jadi harga naik dan warga resah.',
  c_makansiang: 'Makan siang gratis bikin siswa sakit, jadi kepercayaan dan lapangan kerja turun.',
  c_antrebbm: 'Bensin langka, jadi lapangan kerja turun dan warga resah.',
  c_pinjolguru: 'Banyak guru terjerat pinjol, jadi warga resah.',
  c_phkmassal: 'Pabrik sepatu tutup, jadi lapangan kerja turun.',
  c_potongan: 'Potongan aplikasi ojek dibatasi, jadi harga naik dan lapangan kerja turun.',
  c_bursa: 'Saham dan rupiah jatuh, jadi harga naik dan kepercayaan turun.',
};

/** The crisis in one plain sentence, or null for a crisis without one. */
export function crisisProblem(crisisId: string): string | null {
  return Object.hasOwn(CRISIS_PROBLEMS, crisisId) ? CRISIS_PROBLEMS[crisisId]! : null;
}
