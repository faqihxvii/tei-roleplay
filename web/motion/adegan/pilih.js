export default function adegan(kit, W) {
  const { seg, eo, lerp } = kit, { eob } = W;
  const kartu = (kelas, judul, isi, warna, gambar, x) => `<div class="${kelas}" style="position:absolute;left:${x}px;top:330px;width:700px;height:640px;border:9px solid var(--ink);border-radius:48px;background:${warna};box-shadow:0 18px 0 var(--ink);overflow:hidden">
    <div style="position:absolute;left:50px;right:50px;top:40px;text-align:center"><p style="margin:0;font-size:82px;line-height:1.05;font-weight:900;letter-spacing:-.03em">${judul}</p></div>${gambar}
    <p style="position:absolute;left:0;right:0;bottom:0;margin:0;padding:26px 20px 32px;border-top:9px solid var(--ink);background:var(--paper);text-align:center;font-size:58px;font-weight:800">${isi}</p></div>`;
  return {
    init() {
      const tangga = `<svg viewBox="0 0 700 320" width="700" height="320" style="position:absolute;left:0;top:170px">${[0, 1, 2].map(i => `<g class="karung" data-i="${i}"><path d="M${120 + i * 160} 300 C${96 + i * 160} 220 ${104 + i * 160} 150 ${140 + i * 160} 130 H${218 + i * 160} C${256 + i * 160} 150 ${262 + i * 160} 220 ${240 + i * 160} 300 Z" fill="var(--pink)" stroke="var(--ink)" stroke-width="8"/><path d="M${136 + i * 160} 134 L${150 + i * 160} 96 L${180 + i * 160} 116 L${210 + i * 160} 94 L${222 + i * 160} 134 Z" fill="var(--rose)" stroke="var(--ink)" stroke-width="8" stroke-linejoin="round"/><path d="M${150 + i * 160} 214 H${212 + i * 160} M${156 + i * 160} 240 H${206 + i * 160}" stroke="var(--maroon)" stroke-width="9" stroke-linecap="round"/></g>`).join('')}</svg>`;
      kit.stage.append(kit.h(`<div class="ground" style="background:var(--pink)">${W.kalimat('Tiap tim diam-diam memilih satu.')}
        ${kartu('bantu', 'Bantu negara', '0 koin', 'var(--blush)', tangga, 210)}${kartu('untung', 'Ambil untung', '1 koin kalau teratasi', 'var(--lampu)', W.koin('uang', 230, 180, 230), 1010)}
        <div class="tanda" style="position:absolute;left:896px;top:600px;width:128px;height:128px;border:9px solid var(--ink);border-radius:50%;background:var(--ink);color:var(--paper);display:flex;align-items:center;justify-content:center;font-size:42px;font-weight:900">atau</div></div>`));
      const q = s => kit.stage.querySelector(s);
      Object.assign(this, { kata: q('.words'), bantu: q('.bantu'), untung: q('.untung'), tanda: q('.tanda'), uang: q('.uang'), karung: [...kit.stage.querySelectorAll('.karung')] });
    },
    render(t) {
      this.kata.style.transform = `translateY(${lerp(-60, 0, eo(seg(t, 0, 0.5)))}px)`;
      this.bantu.style.transform = `translateX(${lerp(-260, 0, eo(seg(t, 0.1, 0.8)))}px) rotate(-1.5deg)`;
      this.untung.style.transform = `translateX(${lerp(260, 0, eo(seg(t, 0.1, 0.8)))}px) rotate(1.5deg)`;
      this.tanda.style.transform = `scale(${eob(seg(t, 0.6, 1.1))})`;
      this.karung.forEach((k, i) => k.setAttribute('transform', `translate(0 ${lerp(-340, 0, eob(seg(t, 0.9 + i * 0.3, 1.4 + i * 0.3), 1.05))})`));
      this.uang.style.transform = `translateY(${-Math.abs(Math.sin(Math.max(0, t - 0.8) * 3)) * 26}px) rotate(${Math.sin(t * 2.2) * 7}deg)`;
    },
  };
}
