export default function adegan(kit, W) {
  const { seg, eo, lerp } = kit, { eob } = W;
  const DEBU = Array.from({ length: 14 }, (_, i) => ({ x: 40 + i * 138, r: 90 + (i % 4) * 26, d: 0.5 + (i % 5) * 0.14 }));
  return {
    init() {
      kit.stage.append(kit.h(`<div class="ground" style="background:var(--pink)">${W.kota()}
        <svg viewBox="0 0 1920 1080" width="1920" height="1080" style="position:absolute;inset:0">${DEBU.map(d => `<circle class="debu" cx="${d.x}" cy="850" r="${d.r}" fill="var(--blush)" stroke="var(--ink)" stroke-width="7"/>`).join('')}<rect x="-10" y="868" width="1940" height="230" fill="var(--blush)"/></svg>
        ${W.kalimat('Negara runtuh')}</div>`));
      const s = q => [...kit.stage.querySelectorAll(q)];
      Object.assign(this, { kata: s('.words')[0], debu: s('.debu'), jendela: s('.jendela') });
      this.kata.querySelector('h2').style.fontSize = '150px';
    },
    render(t) {
      this.kata.style.transform = `scale(${lerp(0.7, 1, eob(seg(t, 0, 0.45)))})`;
      W.goyang(kit.stage, Math.sin(t * 28) * 0.7 * (1 - seg(t, 1.6, 2.6)), seg(t, 0.4, 2.6));
      this.debu.forEach((c, i) => { const p = eo(seg(t, DEBU[i].d, DEBU[i].d + 1.4)); c.setAttribute('r', String(DEBU[i].r * p)); c.setAttribute('cy', String(870 - 40 * p - Math.sin(t * 1.6 + i) * 8)); });
      this.jendela.forEach(j => { j.style.fill = 'var(--maroon)'; });
    },
  };
}
