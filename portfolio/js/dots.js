// =========================================================
// Dots: one field of dots that gathers into everyday things.
// Shapes are drawn once as paths, then sampled into a halftone
// grid. Scroll moves the field from one shape to the next.
// =========================================================

const SIZE = 200; // shape space is 200 x 200

// Each shape draws its body (ink) and its highlight (accent) paths.
const SHAPES = {
  scatter: null, // handled separately: dots spread across the page
  pizza: {
    body(g) { g.beginPath(); g.moveTo(100, 186); g.lineTo(28, 40); g.quadraticCurveTo(100, 6, 172, 40); g.closePath(); g.fill(); },
    accent(g) { [[84, 70, 15], [122, 84, 13], [98, 122, 12], [112, 48, 10], [76, 104, 9]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }); },
  },
  network: {
    body(g) { g.beginPath(); g.arc(100, 100, 82, 0, 7); g.fill(); },
    accent(g) { [[70, 64], [132, 92], [88, 140], [140, 146], [60, 116]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); }); },
  },
  sound: {
    body(g) {
      g.beginPath(); g.arc(70, 100, 32, 0, 7); g.fill();
      g.lineWidth = 11; g.lineCap = "round";
      [56, 84, 112].forEach((r) => { g.beginPath(); g.arc(70, 100, r, -0.9, 0.9); g.stroke(); });
    },
    accent(g) { g.beginPath(); g.arc(70, 100, 13, 0, 7); g.fill(); },
  },
  shirt: {
    body(g) {
      g.beginPath();
      g.moveTo(62, 26); g.lineTo(82, 18); g.quadraticCurveTo(100, 38, 118, 18); g.lineTo(138, 26);
      g.lineTo(180, 58); g.lineTo(160, 84); g.lineTo(144, 72); g.lineTo(144, 182); g.lineTo(56, 182);
      g.lineTo(56, 72); g.lineTo(40, 84); g.lineTo(20, 58); g.closePath(); g.fill();
    },
    accent(g) { g.beginPath(); g.arc(100, 82, 15, 0, 7); g.fill(); },
  },
  mic: {
    body(g) {
      g.beginPath(); g.roundRect(78, 16, 44, 74, 22); g.fill();
      g.lineWidth = 10; g.lineCap = "round";
      g.beginPath(); g.arc(100, 70, 40, 0.15, Math.PI - 0.15); g.stroke();
      g.fillRect(95, 110, 10, 48); g.beginPath(); g.roundRect(66, 156, 68, 10, 5); g.fill();
    },
    accent(g) { g.beginPath(); g.roundRect(78, 16, 44, 40, 22); g.fill(); },
  },
  bulb: {
    body(g) {
      g.beginPath(); g.arc(100, 78, 52, 0, 7); g.fill();
      g.beginPath(); g.moveTo(76, 120); g.lineTo(124, 120); g.lineTo(118, 146); g.lineTo(82, 146); g.closePath(); g.fill();
      g.beginPath(); g.roundRect(82, 150, 36, 10, 4); g.fill(); g.beginPath(); g.roundRect(86, 164, 28, 10, 4); g.fill();
    },
    accent(g) { g.beginPath(); g.arc(100, 78, 20, 0, 7); g.fill(); },
  },
  box: {
    body(g) {
      g.beginPath(); g.moveTo(100, 30); g.lineTo(172, 64); g.lineTo(100, 98); g.lineTo(28, 64); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(28, 64); g.lineTo(100, 98); g.lineTo(100, 182); g.lineTo(28, 148); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(100, 98); g.lineTo(172, 64); g.lineTo(172, 148); g.lineTo(100, 182); g.closePath(); g.fill();
      g.globalCompositeOperation = "destination-out"; g.lineWidth = 7; g.lineJoin = "round";
      g.beginPath(); g.moveTo(28, 64); g.lineTo(100, 98); g.lineTo(172, 64); g.moveTo(100, 98); g.lineTo(100, 182); g.stroke();
      g.globalCompositeOperation = "source-over";
    },
    shade(g) { g.beginPath(); g.moveTo(100, 98); g.lineTo(172, 64); g.lineTo(172, 148); g.lineTo(100, 182); g.closePath(); g.fill(); },
    accent(g) { g.beginPath(); g.moveTo(100, 30); g.lineTo(172, 64); g.lineTo(100, 98); g.lineTo(28, 64); g.closePath(); g.fill(); },
  },
  dot: {
    body(g) { g.beginPath(); g.arc(100, 100, 84, 0, 7); g.fill(); },
    accent(g) { g.beginPath(); g.arc(100, 100, 84, 0, 7); g.fill(); },
  },
};
export const SHAPE_NAMES = Object.keys(SHAPES);

function rng(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

// sample N halftone points inside a shape → [{x, y, a}] in 0..200
function sample(def, N, seed) {
  const R = 2, c = document.createElement("canvas"); c.width = c.height = SIZE * R;
  const g = c.getContext("2d"); g.scale(R, R);
  g.fillStyle = g.strokeStyle = "#000"; def.body(g);
  const body = g.getImageData(0, 0, c.width, c.height).data;
  g.clearRect(0, 0, SIZE, SIZE); def.accent(g);
  const acc = g.getImageData(0, 0, c.width, c.height).data;
  g.clearRect(0, 0, SIZE, SIZE); if (def.shade) def.shade(g);
  const shd = g.getImageData(0, 0, c.width, c.height).data;
  const inside = (x, y, d) => d[((Math.round(y * R) * c.width) + Math.round(x * R)) * 4 + 3] > 128;
  let area = 0; for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (inside(x, y, body)) area++;
  const step = Math.sqrt(area / N) * 0.98, r = rng(seed), pts = [];
  for (let y = step / 2; y < SIZE; y += step) {
    const row = Math.round(y / step);
    for (let x = step / 2 + (row % 2) * step / 2; x < SIZE; x += step) {
      if (!inside(x, y, body)) continue;
      pts.push({ x: x + (r() - 0.5) * step * 0.18, y: y + (r() - 0.5) * step * 0.18, a: inside(x, y, acc) ? 1 : 0, s: inside(x, y, shd) ? 1 : 0 });
    }
  }
  for (let i = pts.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pts[i], pts[j]] = [pts[j], pts[i]]; }
  while (pts.length < N) { const p = pts[Math.floor(r() * pts.length)]; pts.push({ x: p.x + (r() - 0.5) * 2, y: p.y + (r() - 0.5) * 2, a: p.a, s: p.s }); }
  pts.length = N;
  // order points by angle so morphs sweep instead of crossing randomly
  pts.sort((p, q) => Math.atan2(p.y - 100, p.x - 100) - Math.atan2(q.y - 100, q.x - 100));
  return { pts, step };
}

export function createDots(canvas, { reduced = false } = {}) {
  const ctx = canvas.getContext("2d");
  const small = () => innerWidth <= 760;
  const N = small() ? 700 : 1300;
  const r = rng(7);
  const shapes = {};
  for (const name of SHAPE_NAMES) {
    if (name === "scatter") {
      const pts = Array.from({ length: N }, () => ({ x: -120 + r() * 440, y: -60 + r() * 320, a: r() < 0.05 ? 1 : 0, s: 0 }));
      pts.sort((p, q) => Math.atan2(p.y - 100, p.x - 100) - Math.atan2(q.y - 100, q.x - 100));
      shapes[name] = { pts, step: 4.2 };
    } else shapes[name] = sample(SHAPES[name], N, 11 + name.length);
  }
  // neighbours for the network lines (first 420 dots)
  const net = shapes.network.pts, links = [];
  for (let i = 0; i < 260; i++) {
    for (let k = 0; k < 2; k++) {
      const i2 = Math.floor(r() * N), j = Math.floor(r() * N), q = net[j], p = net[i2];
      const d = Math.hypot(p.x - q.x, p.y - q.y);
      if (d > 22 && d < 70) links.push([i2, j]);
    }
  }
  const delay = Array.from({ length: N }, () => r());

  let W = 0, H = 0, DPR = 1;
  function resize() {
    DPR = Math.min(devicePixelRatio, 2); W = innerWidth; H = innerHeight;
    canvas.width = W * DPR; canvas.height = H * DPR; canvas.style.width = W + "px"; canvas.style.height = H + "px";
  }
  resize(); addEventListener("resize", resize);

  const ptr = { x: -9999, y: -9999 };
  addEventListener("pointermove", (e) => { ptr.x = e.clientX; ptr.y = e.clientY; }, { passive: true });
  addEventListener("pointerleave", () => { ptr.x = ptr.y = -9999; });

  // state: from shape A to shape B with progress t, plus look
  const st = { a: "scatter", b: "scatter", t: 0, lines: 0, dark: 0, offX: 0, scale: 1, dim: 0 };
  const cur = { lines: 0, dark: 0, offX: 0, scale: 1, dim: 0 };
  const pos = Array.from({ length: N }, () => ({ x: W / 2, y: H / 2, a: 0, s: 0 }));
  let first = true;

  function layout() {
    const s = small();
    const size = (s ? Math.min(W * 0.78, H * 0.42) : Math.min(W * 0.4, H * 0.66)) * cur.scale;
    const cx = s ? W / 2 : W * (0.5 + cur.offX), cy = s ? H * 0.3 : H * 0.48;
    return { size, k: size / SIZE, x0: cx - size / 2, y0: cy - size / 2 };
  }

  let time = 0, last = performance.now();
  function draw(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; time += reduced ? 0 : dt;
    const e = 1 - Math.pow(0.002, dt);
    for (const k of ["lines", "dark", "offX", "scale", "dim"]) cur[k] += (st[k] - cur[k]) * e;
    const L = layout(), A = shapes[st.a], B = shapes[st.b];
    const ink = cur.dark > 0.5 ? [241, 239, 234] : [17, 17, 17], accent = [255, 79, 46];
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, W, H);
    const stepPx = (A.step * (1 - st.t) + B.step * st.t) * L.k;
    const rad = Math.max(1.4, Math.min(5.5, stepPx * 0.34));
    const follow = first ? 1 : 1 - Math.pow(0.0005, dt);
    first = false;

    for (let i = 0; i < N; i++) {
      const pa = A.pts[i], pb = B.pts[i];
      const tt = Math.min(1, Math.max(0, st.t * 1.5 - delay[i] * 0.5));
      const tx = L.x0 + (pa.x + (pb.x - pa.x) * tt) * L.k, ty = L.y0 + (pa.y + (pb.y - pa.y) * tt) * L.k;
      const wob = reduced ? 0 : 1.2;
      let gx = tx + Math.sin(time * 0.9 + i) * wob, gy = ty + Math.cos(time * 0.7 + i * 1.3) * wob;
      const dx = gx - ptr.x, dy = gy - ptr.y, d2 = dx * dx + dy * dy, R2 = 90 * 90;
      if (d2 < R2 && !reduced) { const f = (1 - Math.sqrt(d2) / 90) * 26; const d = Math.sqrt(d2) || 1; gx += (dx / d) * f; gy += (dy / d) * f; }
      const p = pos[i];
      p.x += (gx - p.x) * follow; p.y += (gy - p.y) * follow;
      p.a += ((pa.a + (pb.a - pa.a) * tt) - p.a) * follow;
      p.s += ((pa.s + (pb.s - pa.s) * tt) - p.s) * follow;
    }
    if (cur.lines > 0.01) {
      ctx.lineWidth = 1; ctx.strokeStyle = `rgba(${ink.join(",")},${0.32 * cur.lines})`;
      ctx.beginPath();
      for (const [i, j] of links) { ctx.moveTo(pos[i].x, pos[i].y); ctx.lineTo(pos[j].x, pos[j].y); }
      ctx.stroke();
    }
    for (let i = 0; i < N; i++) {
      const p = pos[i], a = p.a;
      const c = ink.map((v, k) => Math.round(v + (accent[k] - v) * a));
      const alpha = (1 - cur.dim * 0.78 * (1 - a)) * (1 - 0.6 * p.s * (1 - a));
      ctx.fillStyle = `rgba(${c.join(",")},${alpha.toFixed(3)})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, rad * (1 + a * 0.15), 0, 6.283); ctx.fill();
    }
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);

  return { set(s) { Object.assign(st, s); } };
}
