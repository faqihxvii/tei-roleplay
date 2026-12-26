export default function adegan(kit, W) {
  const { seg, eo, lerp } = kit, { eob } = W;
  return {
    init() {
      kit.stage.append(kit.h(`<div class="ground" style="background:var(--blush)">${W.kota()}${W.gerobak(730, 610, 1.05)}
        <div class="papan" style="position:absolute;left:1200px;top:650px;width:470px;height:190px;border:7px solid var(--ink);border-radius:22px;background:var(--paper);display:flex;flex-direction:column;align-items:center;justify-content:center"><span style="font-size:42px;font-weight:700">Cabai sekilo</span><span class="harga" style="font-size:70px;line-height:1.2;font-weight:900">Rp30.000</span></div>
        ${W.kalimat('Tiap tahun negara kena satu krisis.')}</div>`));
      this.kata = kit.stage.querySelector('.words'); this.papan = kit.stage.querySelector('.papan'); this.harga = kit.stage.querySelector('.harga');
    },
    render(t) {
      this.kata.style.transform = `translateY(${lerp(-60, 0, eo(seg(t, 0, 0.5)))}px)`;
      const i = t < 1.4 ? 0 : t < 2.2 ? 1 : 2;
      this.harga.textContent = ['Rp30.000', 'Rp60.000', 'Rp120.000'][i];
      this.harga.style.color = i === 2 ? 'var(--red)' : 'var(--ink)';
      const ayun = [1.4, 2.2].reduce((a, s) => a + (t >= s ? Math.exp(-(t - s) * 5) * Math.sin((t - s) * 22) : 0), 0);
      this.papan.style.transform = `rotate(${ayun * 7}deg) scale(${lerp(0.7, 1, eob(seg(t, 0.2, 0.8))) + i * 0.08})`;
      W.goyang(kit.stage, ayun * 0.8);
    },
  };
}
