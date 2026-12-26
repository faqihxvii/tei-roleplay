export default function adegan(kit, W) {
  const { seg, eo, lerp } = kit, { eob } = W;
  return {
    init() {
      kit.stage.append(kit.h(`<div class="ground" style="background:var(--pink)">${W.kota()}${W.hati('nyawa', 690, 330, 540)}${W.kalimat('Krisis gagal diatasi')}</div>`));
      const q = s => kit.stage.querySelector(s);
      Object.assign(this, { kata: q('.words'), nyawa: q('.nyawa'), jendela: [...kit.stage.querySelectorAll('.jendela')] });
      q('h2').style.fontSize = '120px';
    },
    render(t) {
      this.kata.style.transform = `scale(${lerp(0.7, 1, eob(seg(t, 0, 0.45)))})`;
      const pecah = seg(t, 0.9, 1.9), getar = t > 0.9 ? Math.exp(-(t - 0.9) * 3.5) * Math.sin((t - 0.9) * 26) : 0;
      this.nyawa.style.transform = `scale(${lerp(0.8, 1, eob(seg(t, 0, 0.5)))}) translateX(${getar * 14}px)`;
      W.pecahkan(this.nyawa, pecah);
      W.goyang(kit.stage, getar * 2.4 + 1.6 * eo(pecah));
      this.jendela.forEach((j, i) => { j.style.fill = t > 1 + i * 0.09 ? 'var(--maroon)' : 'var(--lampu)'; });
    },
  };
}
