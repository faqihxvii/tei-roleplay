export default function adegan(kit, W) {
  const { seg, eo, lerp } = kit, { eob } = W;
  const X = i => 105 + i * 350, BANTU = [true, false, false, true, false];
  return {
    init() {
      kit.stage.append(kit.h(`<div class="ground" style="background:var(--pink)">${W.kota()}
        ${W.TIM.map((r, i) => W.kartuTim(kit, r, 'panik', X(i), 440, 310) + W.pilihan(BANTU[i], X(i), 850, 310)).join('')}
        ${W.hati('nyawa', 835, 292, 250)}${W.kalimat('Kurang yang membantu? Semua 0 koin, satu nyawa negara hilang.')}</div>`));
      const q = s => kit.stage.querySelector(s);
      Object.assign(this, { kata: q('.words'), nyawa: q('.nyawa'), tim: [...kit.stage.querySelectorAll('.tim')] });
    },
    render(t) {
      this.kata.style.transform = `translateY(${lerp(-60, 0, eo(seg(t, 0, 0.5)))}px)`;
      BANTU.forEach((_, i) => W.buka(kit.stage, i, seg(t, 0.8 + i * 0.35, 1.2 + i * 0.35)));
      W.muka(kit.stage, seg(t, 2.7, 3));
      const masuk = seg(t, 2.8, 3.3), pecah = seg(t, 3.9, 4.8);
      this.nyawa.style.opacity = masuk > 0 ? 1 : 0;
      this.nyawa.style.transform = `scale(${masuk < 1 ? eob(masuk) : 1})`;
      W.pecahkan(this.nyawa, pecah);
      const getar = t > 3.9 ? Math.exp(-(t - 3.9) * 4) * Math.sin((t - 3.9) * 30) : 0;
      this.tim.forEach((e, i) => { e.style.transform = `translateX(${getar * 12}px) scale(${lerp(0.9, 1, eob(seg(t, i * 0.08, 0.5 + i * 0.08)))})`; });
      W.goyang(kit.stage, getar * 1.5);
    },
  };
}
