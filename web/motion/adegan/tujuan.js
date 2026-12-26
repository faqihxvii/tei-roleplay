export default function adegan(kit, W) {
  const { seg, eo, lerp } = kit, { eob } = W;
  const X = i => 105 + i * 350;
  return {
    init() {
      kit.stage.append(kit.h(`<div class="ground" style="background:var(--blush)">${W.kota()}
        ${[0, 1, 2].map(i => W.hati('nyawa', 690 + i * 190, 268, 150)).join('')}
        ${W.TIM.map((r, i) => W.kartuTim(kit, r, 'senang', X(i), 510, 310) + W.koin('uang', X(i) + 15, 880, 135) + W.koin('uang', X(i) + 160, 880, 135)).join('')}
        ${W.kalimat('Kumpulkan 2 koin sebelum nyawa negara habis. Semua tim bisa menang.')}</div>`));
      const s = q => [...kit.stage.querySelectorAll(q)];
      Object.assign(this, { kata: s('.words')[0], nyawa: s('.nyawa'), uang: s('.uang'), tim: s('.tim') });
      this.kata.querySelector('h2').style.fontSize = '58px';
    },
    render(t) {
      this.kata.style.transform = `translateY(${lerp(-60, 0, eo(seg(t, 0, 0.5)))}px)`;
      this.nyawa.forEach((n, i) => { n.style.transform = `scale(${eob(seg(t, 0.4 + i * 0.2, 0.9 + i * 0.2)) * (1 + 0.06 * Math.sin(Math.max(0, t - 1.4) * 5 - i))})`; });
      this.uang.forEach((u, i) => { u.style.transform = `scale(${eob(seg(t, 1.4 + i * 0.16, 1.8 + i * 0.16))})`; });
      W.muka(kit.stage, seg(t, 3, 3.4));
      this.tim.forEach((e, i) => { e.style.transform = `translateY(${t > 3.2 ? -Math.abs(Math.sin((t - 3.2) * 4 + i * 0.6)) * 22 * seg(t, 3.2, 3.8) : 0}px)`; });
    },
  };
}
