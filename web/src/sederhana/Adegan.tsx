import { useEffect, useRef } from 'react';
import { buat, DAFTAR, type AdeganId, type Kit } from '../../motion/index.js';
import { useReducedMotion } from '../motion';

// Plays a scene made for Claude Motion (web/motion) inside the game: the same code, drawn live, so it
// is sharp on any projector and weighs a few kilobytes instead of a video file.

const W = 1920;
const H = 1080;
const clamp = (x: number) => Math.min(1, Math.max(0, x));

function buatKit(stage: HTMLElement): Kit {
  return {
    stage, W, H,
    h: html => { const box = document.createElement('div'); box.innerHTML = html.trim(); return box.firstElementChild!; },
    assets: { url: name => `/art/peran/${name}` },
    seg: (t, a, b) => clamp((t - a) / (b - a)),
    lerp: (a, b, p) => a + (b - a) * p,
    eo: p => 1 - (1 - p) ** 3,
    ei: p => p ** 3,
    eio: p => (p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2),
  };
}

export const lama = (id: AdeganId) => DAFTAR.find(a => a.id === id)!.dur;

/** One scene, played once and then held. Reduced motion shows only its last picture. */
export function Adegan({ id, onSelesai, className = '' }: { id: AdeganId; onSelesai?: () => void; className?: string }) {
  const frame = useRef<HTMLDivElement>(null);
  const done = useRef(onSelesai);
  done.current = onSelesai;
  const reduced = useReducedMotion();
  const { dur, desc } = DAFTAR.find(a => a.id === id)!;

  useEffect(() => {
    const box = frame.current!;
    const stage = document.createElement('div');
    stage.className = 'adegan-stage';
    box.append(stage);
    const fit = () => { stage.style.transform = `scale(${box.clientWidth / W})`; };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(box);
    const scene = buat(id, buatKit(stage));
    scene.init();
    let raf = 0;
    const start = performance.now();
    const loop = () => {
      const t = Math.min(dur, (performance.now() - start) / 1000);
      scene.render(t);
      if (t < dur) raf = requestAnimationFrame(loop);
    };
    if (reduced) scene.render(dur); else loop();
    // On its own clock, so the game moves on even in a tab that draws no frames.
    const end = setTimeout(() => done.current?.(), dur * 1000);
    return () => { cancelAnimationFrame(raf); clearTimeout(end); watch.disconnect(); stage.remove(); };
  }, [id, dur, reduced]);

  return <div ref={frame} className={`adegan ${className}`} role="img" aria-label={desc} />;
}
