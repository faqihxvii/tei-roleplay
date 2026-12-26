/** Lanjutan in three steps, for a player who has not seen a year yet. Pemula teaches these on the screens themselves. */
export function HowToPlay() {
  const steps = [
    ['Rapat dengan timmu', 'Pilih kartu kebijakan dan langkah timmu di HP.'],
    ['Negosiasi dengan tim lain', 'Buat kesepakatan. Tepati janji +1 poin, ingkar −1 poin.'],
    ['Jaga negara tetap hidup', 'Sambil itu, kejar agenda rahasia timmu diam-diam.'],
  ];
  return (
    <ol className="card how-to">
      {steps.map(([title, text], i) => (
        <li key={title}>
          <span className="slot" aria-hidden="true">{i + 1}</span>
          <p><strong>{title}</strong><br />{text}</p>
        </li>
      ))}
    </ol>
  );
}
