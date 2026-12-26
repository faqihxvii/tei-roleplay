export default function adegan(kit, W) {
  const { seg, lerp } = kit, { eob } = W;
  const DAUN = Array.from({ length: 26 }, (_, i) => ({ x: (i * 397) % 1900, d: (i % 9) * 0.16, w: 26 + (i % 4) * 8, warna: ['--red', '--lampu', '--daun', '--paper'][i % 4], v: 420 + (i % 5) * 70 }));
  return {
    init() {
      kit.stage.append(kit.h(`<div class="ground" style="background:var(--blush)">${W.kota()}${W.gerobak(750, 580, 1.2)}
        ${DAUN.map(d => `<i class="kertas" style="position:absolute;left:${d.x}px;top:-60px;width:${d.w}px;height:${d.w * 0.55}px;border:4px solid var(--ink);background:var(${d.warna})"></i>`).join('')}
        ${W.kalimat('Krisis teratasi')}</div>`));
      const s = q => [...kit.stage.querySelectorAll(q)];
      Object.assign(this, { kata: s('.words')[0], kertas: s('.kertas'), jendela: s('.jendela') });
      this.kata.querySelector('h2').style.fontSize = '130px';
    },
    render(t) {
      this.kata.style.transform = `scale(${lerp(0.6, 1, eob(seg(t, 0, 0.5)))})`;
      W.goyang(kit.stage, Math.sin(Math.min(t, 2.4) * 6) * 1.1 * (1 - seg(t, 1.6, 2.4)));
      this.kertas.forEach((k, i) => { const u = Math.max(0, t - DAUN[i].d); k.style.transform = `translate(${Math.sin(u * 3 + i) * 50}px,${u * DAUN[i].v}px) rotate(${u * 200 + i * 40}deg)`; });
      this.jendela.forEach((j, i) => { j.style.fill = t > 0.3 + i * 0.07 ? 'var(--lampu)' : 'var(--maroon)'; });
    },
  };
}
