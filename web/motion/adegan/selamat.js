export default function adegan(kit, W) {
  const { seg, lerp } = kit, { eob } = W;
  const X = i => 105 + i * 350;
  const KERTAS = Array.from({ length: 34 }, (_, i) => ({ x: (i * 523) % 1900, d: (i % 11) * 0.14, w: 26 + (i % 4) * 8, warna: ['--red', '--lampu', '--daun', '--paper'][i % 4], v: 360 + (i % 6) * 60 }));
  return {
    init() {
      kit.stage.append(kit.h(`<div class="ground" style="background:var(--blush)">${W.kota()}
        ${W.TIM.map((r, i) => W.kartuTim(kit, r, 'senang', X(i), 620, 310)).join('')}
        ${KERTAS.map(d => `<i class="kertas" style="position:absolute;left:${d.x}px;top:-60px;width:${d.w}px;height:${d.w * 0.55}px;border:4px solid var(--ink);background:var(${d.warna})"></i>`).join('')}
        ${W.kalimat('Negara selamat')}</div>`));
      const s = q => [...kit.stage.querySelectorAll(q)];
      Object.assign(this, { kata: s('.words')[0], kertas: s('.kertas'), tim: s('.tim') });
      this.kata.querySelector('h2').style.fontSize = '150px';
    },
    render(t) {
      this.kata.style.transform = `scale(${lerp(0.7, 1, eob(seg(t, 0, 0.45)))})`;
      W.muka(kit.stage, 1);
      this.tim.forEach((e, i) => { e.style.transform = `translateY(${lerp(420, 0, eob(seg(t, 0.2 + i * 0.12, 0.8 + i * 0.12), 1.1)) - Math.abs(Math.sin(Math.max(0, t - 1.2) * 4.5 + i * 0.7)) * 34 * seg(t, 1.2, 1.6)}px)`; });
      this.kertas.forEach((k, i) => { const u = Math.max(0, t - KERTAS[i].d); k.style.transform = `translate(${Math.sin(u * 3 + i) * 50}px,${u * KERTAS[i].v}px) rotate(${u * 200 + i * 40}deg)`; });
    },
  };
}
