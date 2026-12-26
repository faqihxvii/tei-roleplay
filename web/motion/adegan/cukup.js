export default function adegan(kit, W) {
  const { seg, eo, ei, lerp } = kit, { eob } = W;
  const X = i => 105 + i * 350, BANTU = [true, false, true, true, false];
  return {
    init() {
      kit.stage.append(kit.h(`<div class="ground" style="background:var(--blush)">${W.kota()}
        ${W.TIM.map((r, i) => W.kartuTim(kit, r, 'senang', X(i), 440, 310) + W.pilihan(BANTU[i], X(i), 850, 310)).join('')}
        ${W.koin('uang', X(1) + 175, 400, 150)}${W.koin('uang', X(4) + 175, 400, 150)}
        ${W.kalimat('Cukup yang membantu? Yang ambil untung dapat koin.')}</div>`));
      this.kata = kit.stage.querySelector('.words'); this.uang = [...kit.stage.querySelectorAll('.uang')]; this.tim = [...kit.stage.querySelectorAll('.tim')];
    },
    render(t) {
      this.kata.style.transform = `translateY(${lerp(-60, 0, eo(seg(t, 0, 0.5)))}px)`;
      BANTU.forEach((_, i) => W.buka(kit.stage, i, seg(t, 0.8 + i * 0.35, 1.2 + i * 0.35)));
      const p = seg(t, 2.9, 3.5);
      W.muka(kit.stage, p);
      this.uang.forEach((u, i) => { const q = seg(t, 2.9 + i * 0.25, 3.5 + i * 0.25); u.style.opacity = q > 0 ? 1 : 0; u.style.transform = `translateY(${q < 1 ? lerp(-760, 0, ei(q)) : -Math.abs(Math.sin((t - 3.5 - i * 0.25) * 8)) * 60 * Math.exp(-(t - 3.5 - i * 0.25) * 3)}px)`; });
      this.tim.forEach((e, i) => { e.style.transform = `translateY(${-Math.sin(Math.PI * seg(t, 3.1 + i * 0.1, 3.6 + i * 0.1)) * 34}px) scale(${lerp(0.9, 1, eob(seg(t, i * 0.08, 0.5 + i * 0.08)))})`; });
    },
  };
}
