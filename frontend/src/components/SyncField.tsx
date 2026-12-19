import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";

/**
 * Full-viewport animated backdrop that illustrates the product: ECG pulses sweep
 * across the whole width while a patient cluster (violet) and a doctor cluster
 * (coral) exchange amber "sync" packets along their links. Three colours only.
 */
const VIOLET = "139,92,246";
const CORAL = "255,107,129";
const AMBER = "255,198,107";

const ECG: [number, number][] = [
  [0, 0], [0.38, 0], [0.41, 0.12], [0.44, 0], [0.47, 0], [0.485, -0.18], [0.5, 1], [0.52, -0.4],
  [0.545, 0], [0.62, 0], [0.67, 0.28], [0.72, 0], [1, 0],
];
function ecg(u: number): number {
  for (let i = 1; i < ECG.length; i++) {
    if (u <= ECG[i][0]) {
      const [x0, y0] = ECG[i - 1];
      const [x1, y1] = ECG[i];
      return y0 + ((u - x0) / (x1 - x0)) * (y1 - y0);
    }
  }
  return 0;
}

interface Node { x: number; y: number; vx: number; vy: number; side: 0 | 1; r: number }

export function SyncField({ intensity = 1 }: { intensity?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let w = 0;
    let h = 0;
    let raf = 0;
    let nodes: Node[] = [];
    let links: [number, number, boolean][] = [];
    let packets: { l: number; t: number; speed: number }[] = [];
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);

    const build = () => {
      const count = Math.round(Math.min(44, Math.max(16, w / 48)));
      nodes = [];
      for (let i = 0; i < count; i++) {
        const side = (i % 2) as 0 | 1;
        nodes.push({
          side,
          x: side === 0 ? rnd(w * 0.03, w * 0.42) : rnd(w * 0.58, w * 0.97),
          y: rnd(h * 0.06, h * 0.94),
          vx: rnd(-0.12, 0.12),
          vy: rnd(-0.1, 0.1),
          r: rnd(2, 4.2),
        });
      }
      links = [];
      // same-side links: each node to its two nearest neighbours
      nodes.forEach((a, i) => {
        nodes
          .map((b, j) => ({ j, d: Math.hypot(a.x - b.x, a.y - b.y), same: a.side === b.side }))
          .filter((o) => o.j !== i && o.same)
          .sort((p, q) => p.d - q.d)
          .slice(0, 2)
          .forEach((o) => links.push([i, o.j, false]));
      });
      // sync links: pair patient and doctor nodes top-to-bottom so the lines spread out
      const pat = nodes.map((n, i) => ({ n, i })).filter((o) => o.n.side === 0).sort((p, q) => p.n.y - q.n.y);
      const doc = nodes.map((n, i) => ({ n, i })).filter((o) => o.n.side === 1).sort((p, q) => p.n.y - q.n.y);
      pat.forEach((o, k) => {
        const d = doc[Math.min(doc.length - 1, Math.max(0, k + Math.round(rnd(-1, 1))))];
        if (d) links.push([o.i, d.i, true]);
      });
      packets = [];
      links.forEach((l, idx) => {
        if (l[2]) packets.push({ l: idx, t: Math.random(), speed: rnd(0.0016, 0.0042) });
      });
    };

    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      build();
    };

    const draw = (time: number) => {
      ctx.clearRect(0, 0, w, h);
      const a = intensity;

      // ECG pulses across the entire width
      const lines = 4;
      for (let k = 0; k < lines; k++) {
        const baseY = h * (0.16 + (0.68 * k) / (lines - 1));
        const period = 380 + k * 70;
        const amp = 34 + k * 6;
        const speed = 0.045 + k * 0.012;
        const color = k % 3 === 0 ? VIOLET : k % 3 === 1 ? CORAL : AMBER;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 3) {
          const u = (((x + time * speed) % period) + period) % period / period;
          const y = baseY - ecg(u) * amp;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        const g = ctx.createLinearGradient(0, 0, w, 0);
        g.addColorStop(0, `rgba(${color},0)`);
        g.addColorStop(0.25, `rgba(${color},${0.22 * a})`);
        g.addColorStop(0.75, `rgba(${color},${0.22 * a})`);
        g.addColorStop(1, `rgba(${color},0)`);
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.6;
        ctx.shadowColor = `rgba(${color},${0.5 * a})`;
        ctx.shadowBlur = 10;
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // drift nodes
      for (const n of nodes) {
        if (!reduced) {
          n.x += n.vx;
          n.y += n.vy;
        }
        const lo = n.side === 0 ? w * 0.02 : w * 0.56;
        const hi = n.side === 0 ? w * 0.44 : w * 0.98;
        if (n.x < lo || n.x > hi) n.vx *= -1;
        if (n.y < h * 0.04 || n.y > h * 0.96) n.vy *= -1;
      }

      // links
      for (const [i, j, cross] of links) {
        const p = nodes[i];
        const q = nodes[j];
        if (cross) {
          const g = ctx.createLinearGradient(p.x, p.y, q.x, q.y);
          g.addColorStop(0, `rgba(${VIOLET},${0.22 * a})`);
          g.addColorStop(1, `rgba(${CORAL},${0.22 * a})`);
          ctx.strokeStyle = g;
        } else {
          ctx.strokeStyle = `rgba(${p.side === 0 ? VIOLET : CORAL},${0.12 * a})`;
        }
        ctx.lineWidth = cross ? 1.1 : 0.8;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(q.x, q.y);
        ctx.stroke();
      }

      // sync packets travelling between the two sides
      for (const pk of packets) {
        if (!reduced) pk.t = (pk.t + pk.speed) % 1;
        const [i, j] = links[pk.l];
        const p = nodes[i];
        const q = nodes[j];
        const x = p.x + (q.x - p.x) * pk.t;
        const y = p.y + (q.y - p.y) * pk.t;
        ctx.beginPath();
        ctx.arc(x, y, 2.6, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${AMBER},${0.95 * Math.min(1, a + 0.2)})`;
        ctx.shadowColor = `rgba(${AMBER},0.9)`;
        ctx.shadowBlur = 14;
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // nodes
      for (const n of nodes) {
        const c = n.side === 0 ? VIOLET : CORAL;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${c},${0.85 * Math.min(1, a + 0.15)})`;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r + 5, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${c},${0.18 * a})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    };

    const loop = (time: number) => {
      draw(time);
      raf = requestAnimationFrame(loop);
    };

    resize();
    window.addEventListener("resize", resize);
    if (reduced) draw(0);
    else raf = requestAnimationFrame(loop);

    const onVis = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden && !reduced) raf = requestAnimationFrame(loop);
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [intensity, reduced]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      style={{ position: "fixed", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 0 }}
    />
  );
}
