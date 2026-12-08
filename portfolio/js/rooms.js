// =========================================================
// Rooms: every place Nehal has worked, built from surfaces
// and baked into coloured points (a laser scan, by hand).
// =========================================================
const TAU = Math.PI * 2;

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (x, y = 0, z = 0) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const fr = (x) => x - Math.floor(x);
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const vary = (c, amt, h) => mul(c, 1 - amt + 2 * amt * h);

export const ACCENT = [1, 0.31, 0.18];

// ---------- surface textures ----------
const wood = (base) => (P) => {
  const pl = Math.floor(P.x / 0.19), seg = Math.floor(P.z / 1.7 + hash(pl) * 3);
  const h = hash(pl, seg);
  return mul(vary(base, 0.16, h), 0.93 + 0.07 * Math.sin(P.z * 38 + h * 30));
};
const concrete = (base, k = 0.08) => (P) => mul(vary(base, k, hash(Math.floor(P.x * 1.3), Math.floor(P.z * 1.3))), 0.94 + 0.12 * hash(P.x * 91, P.z * 91));
const checker = (s, a, b) => (P) => ((Math.floor(P.x / s) + Math.floor(P.z / s)) & 1 ? a : b);
const tile = (s, c, grout, horiz) => (P) => {
  const a = horiz ? P.x : (Math.abs(P.nx) > 0.5 ? P.z : P.x), b = horiz ? P.z : P.y;
  return fr(a / s) < 0.06 || fr(b / s) < 0.06 ? grout : vary(c, 0.04, hash(Math.floor(a / s), Math.floor(b / s)));
};
const brick = (P) => {
  const a = Math.abs(P.nx) > 0.5 ? P.z : P.x, row = Math.floor(P.y / 0.076), off = (row & 1) * 0.11;
  if (fr(P.y / 0.076) < 0.14 || fr((a + off) / 0.22) < 0.05) return [0.55, 0.52, 0.48];
  return vary([0.5, 0.27, 0.2], 0.2, hash(row, Math.floor((a + off) / 0.22)));
};
// smooth value noise, for plaster and concrete that is never perfectly flat
const vnoise = (x, y) => {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
};
const inRect = (x, y, r) => x > r[0] && x < r[1] && y > r[2] && y < r[3];

// ---------- builder ----------
class Builder {
  constructor(seed) {
    this.r = mulberry32(seed);
    this.s = []; this.L = [];
    this.sky = [0.3, 0.3, 0.32]; this.gnd = [0.12, 0.11, 0.1];
  }
  add(area, fn, col, o = {}) { if (area > 0) this.s.push({ a: area * (o.w ?? 1), w: o.w ?? 1, size: o.size ?? 1, fn, col, emit: o.emit || 0, acc: o.acc ? 1 : 0 }); }
  light(x, y, z, c, i = 1, range = 4) { this.L.push({ x, y, z, c, i, r2: range * range }); }

  quad(o, u, v, n, col, opt) {
    const lu = Math.hypot(...u), lv = Math.hypot(...v);
    this.add(lu * lv, (r, P) => {
      const a = r(), b = r();
      P.x = o[0] + a * u[0] + b * v[0]; P.y = o[1] + a * u[1] + b * v[1]; P.z = o[2] + a * u[2] + b * v[2];
      P.nx = n[0]; P.ny = n[1]; P.nz = n[2]; P.u = a; P.v = b;
    }, col, opt);
  }
  // box: centre x/z, bottom y. faces T B F K R L (top, bottom, front +z, back -z, right +x, left -x)
  box(x, y, z, w, h, d, col, o = {}) {
    const hw = w / 2, hd = d / 2, ry = o.ry || 0, c = Math.cos(ry), s = Math.sin(ry);
    const rot = (v) => [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
    const F = {
      T: [[-hw, h, -hd], [w, 0, 0], [0, 0, d], [0, 1, 0]],
      B: [[-hw, 0, -hd], [w, 0, 0], [0, 0, d], [0, -1, 0]],
      F: [[-hw, 0, hd], [w, 0, 0], [0, h, 0], [0, 0, 1]],
      K: [[-hw, 0, -hd], [w, 0, 0], [0, h, 0], [0, 0, -1]],
      R: [[hw, 0, -hd], [0, 0, d], [0, h, 0], [1, 0, 0]],
      L: [[-hw, 0, -hd], [0, 0, d], [0, h, 0], [-1, 0, 0]],
    };
    for (const k of o.faces || "TFKRL") {
      const [oo, u, v, n] = F[k], p = rot(oo);
      this.quad([x + p[0], y + p[1], z + p[2]], rot(u), rot(v), rot(n), (o.top && k === "T") ? o.top : (o.front && k === "F") ? o.front : col, o);
    }
  }
  // cylinder: axis y (base at y) or x / z (centred)
  cyl(x, y, z, R, h, col, o = {}) {
    const ax = o.axis || "y";
    this.add(TAU * R * h, (r, P) => {
      const t = r() * TAU, l = r() * h, cs = Math.cos(t), sn = Math.sin(t);
      if (ax === "y") { P.x = x + R * cs; P.y = y + l; P.z = z + R * sn; P.nx = cs; P.ny = 0; P.nz = sn; }
      else if (ax === "x") { P.x = x - h / 2 + l; P.y = y + R * cs; P.z = z + R * sn; P.nx = 0; P.ny = cs; P.nz = sn; }
      else { P.x = x + R * cs; P.y = y + R * sn; P.z = z - h / 2 + l; P.nx = cs; P.ny = sn; P.nz = 0; }
      P.u = t / TAU; P.v = l / h;
    }, col, o);
    if (o.caps) {
      const ends = o.caps === "top" ? [1] : [0, 1];
      for (const e of ends) this.add(Math.PI * R * R, (r, P) => {
        const t = r() * TAU, q = Math.sqrt(r()) * R, a = q * Math.cos(t), b = q * Math.sin(t), sg = e ? 1 : -1;
        if (ax === "y") { P.x = x + a; P.y = y + e * h; P.z = z + b; P.nx = 0; P.ny = sg; P.nz = 0; }
        else if (ax === "x") { P.x = x + sg * h / 2; P.y = y + a; P.z = z + b; P.nx = sg; P.ny = 0; P.nz = 0; }
        else { P.x = x + a; P.y = y + b; P.z = z + sg * h / 2; P.nx = 0; P.ny = 0; P.nz = sg; }
        P.u = q / R; P.v = t / TAU;
      }, o.capCol || col, o);
    }
  }
  disc(x, y, z, R, col, o = {}) {
    this.add(Math.PI * R * R, (r, P) => {
      const t = r() * TAU, q = Math.sqrt(r()) * R;
      P.x = x + q * Math.cos(t); P.y = y; P.z = z + q * Math.sin(t); P.nx = 0; P.ny = 1; P.nz = 0; P.u = q / R; P.v = t / TAU;
    }, col, o);
  }
  sphere(x, y, z, R, col, o = {}) {
    const half = o.half;
    this.add((half ? 2 : 4) * Math.PI * R * R, (r, P) => {
      let ny = 2 * r() - 1; if (half === "top") ny = Math.abs(ny); if (half === "bottom") ny = -Math.abs(ny);
      const t = r() * TAU, q = Math.sqrt(1 - ny * ny), sx = o.sx || 1, sy = o.sy || 1, sz = o.sz || 1;
      P.nx = q * Math.cos(t); P.ny = ny; P.nz = q * Math.sin(t);
      P.x = x + R * P.nx * sx; P.y = y + R * ny * sy; P.z = z + R * P.nz * sz; P.u = t / TAU; P.v = ny;
    }, col, o);
  }
  cone(ax, ay, az, bx, by, bz, R, col, o = {}) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz);
    const k = [dx / L, dy / L, dz / L];
    let e1 = Math.abs(k[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    e1 = [k[1] * e1[2] - k[2] * e1[1], k[2] * e1[0] - k[0] * e1[2], k[0] * e1[1] - k[1] * e1[0]];
    const l1 = Math.hypot(...e1); e1 = e1.map((v) => v / l1);
    const e2 = [k[1] * e1[2] - k[2] * e1[1], k[2] * e1[0] - k[0] * e1[2], k[0] * e1[1] - k[1] * e1[0]];
    const fill = o.fill || 0;
    this.add(Math.PI * R * Math.hypot(L, R), (r, P) => {
      const t = Math.sqrt(r()), th = r() * TAU, rr = R * t * (fill ? Math.sqrt(r()) : 1), c = Math.cos(th), s = Math.sin(th);
      P.nx = e1[0] * c + e2[0] * s; P.ny = e1[1] * c + e2[1] * s; P.nz = e1[2] * c + e2[2] * s;
      P.x = ax + dx * t + P.nx * rr; P.y = ay + dy * t + P.ny * rr; P.z = az + dz * t + P.nz * rr; P.u = t; P.v = th / TAU;
    }, col, o);
  }
  // a person, about 1.75 m
  person(x, z, ry, shirt, o = {}) {
    const c = Math.cos(ry), s = Math.sin(ry), at = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c];
    const skin = o.skin || vary([0.55, 0.38, 0.28], 0.25, this.r()), pants = o.pants || [0.13, 0.13, 0.15];
    const sc = o.scale || 1, W = o.w;
    if (!o.noLegs) for (const sx of [-0.1, 0.1]) { const [px, pz] = at(sx * sc, 0); this.cyl(px, 0, pz, 0.075 * sc, 0.82 * sc, pants, { w: W }); }
    this.box(x, 0.8 * sc, z, 0.42 * sc, 0.6 * sc, 0.24 * sc, shirt, { ry, faces: "TFKRL", w: W });
    for (const sx of [-0.27, 0.27]) {
      const [px, pz] = at(sx * sc, o.reach ? 0.18 : 0);
      if (o.armsUp && sx > 0) this.cyl(px, 1.38 * sc, pz, 0.05 * sc, 0.62 * sc, shirt, { w: W });
      else this.cyl(px, 0.86 * sc, pz, 0.05 * sc, 0.56 * sc, shirt, { w: W });
    }
    this.sphere(x, 1.6 * sc, z, 0.115 * sc, skin, { w: W });
    this.sphere(x, 1.63 * sc, z, 0.122 * sc, o.hair || [0.06, 0.05, 0.05], { half: "top", w: W });
  }
  // the room itself: solid surfaces, baked into lit textures (not points)
  shell(x0, x1, h, z0, z1, { floor, wall, back, left, right, front, ceil = [0.6, 0.6, 0.6] }) {
    this.bounds = { x0, x1, h, z0, z1 };
    this.surf = [
      { key: "floor", o: [x0, 0, z0], u: [x1 - x0, 0, 0], v: [0, 0, z1 - z0], n: [0, 1, 0], col: floor },
      { key: "ceil", o: [x0, h, z0], u: [x1 - x0, 0, 0], v: [0, 0, z1 - z0], n: [0, -1, 0], col: ceil },
      { key: "back", o: [x0, 0, z0], u: [x1 - x0, 0, 0], v: [0, h, 0], n: [0, 0, 1], col: back || wall },
      { key: "front", o: [x0, 0, z1], u: [x1 - x0, 0, 0], v: [0, h, 0], n: [0, 0, -1], col: front || wall },
      { key: "left", o: [x0, 0, z0], u: [0, 0, z1 - z0], v: [0, h, 0], n: [1, 0, 0], col: left || wall },
      { key: "right", o: [x1, 0, z0], u: [0, 0, z1 - z0], v: [0, h, 0], n: [-1, 0, 0], col: right || wall },
    ];
  }
  lit(P) {
    const amb = this.sky, gnd = this.gnd, hk = P.ny * 0.5 + 0.5;
    let lr = gnd[0] + (amb[0] - gnd[0]) * hk, lg = gnd[1] + (amb[1] - gnd[1]) * hk, lb = gnd[2] + (amb[2] - gnd[2]) * hk;
    for (const l of this.L) {
      const dx = l.x - P.x, dy = l.y - P.y, dz = l.z - P.z, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2) + 1e-6;
      const ndl = Math.max(0, (P.nx * dx + P.ny * dy + P.nz * dz) / d * 0.8 + 0.2), att = l.i / (1 + d2 / l.r2) * ndl;
      lr += l.c[0] * att; lg += l.c[1] * att; lb += l.c[2] * att;
    }
    return [lr, lg, lb];
  }
  // bake every wall, floor and ceiling into an RGBA texture with light, corners and contact shadows
  bakeSurfaces(texScale = 1) {
    const B = this.bounds, P = {}, out = [];
    const G = this.grid;
    const shadow = (x, z) => {
      if (!G) return 0;
      const gx = (x - B.x0) / G.cs - 0.5, gz = (z - B.z0) / G.cs - 0.5, ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz;
      const at = (a, c) => (a < 0 || c < 0 || a >= G.w || c >= G.h ? 0 : G.g[c * G.w + a]);
      return (at(ix, iz) * (1 - fx) + at(ix + 1, iz) * fx) * (1 - fz) + (at(ix, iz + 1) * (1 - fx) + at(ix + 1, iz + 1) * fx) * fz;
    };
    const sm = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
    for (const sf of this.surf) {
      const Lu = Math.hypot(...sf.u), Lv = Math.hypot(...sf.v);
      const cap = (sf.key === "floor" ? 2048 : sf.key === "ceil" ? 512 : 1024) * texScale;
      const ppm = Math.min(84 * texScale, cap / Math.max(Lu, Lv));
      const tw = Math.max(8, Math.round(Lu * ppm)), th = Math.max(8, Math.round(Lv * ppm));
      const data = new Uint8Array(tw * th * 4);
      P.nx = sf.n[0]; P.ny = sf.n[1]; P.nz = sf.n[2];
      const wallAxis = Math.abs(sf.n[0]) > 0.5 ? "z" : "x";
      for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
        const a = (i + 0.5) / tw, b = (j + 0.5) / th;
        P.x = sf.o[0] + a * sf.u[0] + b * sf.v[0]; P.y = sf.o[1] + a * sf.u[1] + b * sf.v[1]; P.z = sf.o[2] + a * sf.u[2] + b * sf.v[2]; P.u = a; P.v = b;
        let c = typeof sf.col === "function" ? sf.col(P, Math.random) : sf.col;
        if (!c) c = [0.5, 0.5, 0.5];
        let R, Gc, Bc;
        if (c[3]) { R = c[0]; Gc = c[1]; Bc = c[2]; }
        else {
          const l = this.lit(P);
          let ao = 1;
          if (sf.key === "floor") {
            const dw = Math.min(P.x - B.x0, B.x1 - P.x, P.z - B.z0, B.z1 - P.z);
            ao = (0.58 + 0.42 * sm(dw / 1.4)) * (1 - 0.6 * Math.min(1, shadow(P.x, P.z)));
          } else if (sf.key === "ceil") {
            ao = 0.7 + 0.3 * sm(Math.min(P.x - B.x0, B.x1 - P.x, P.z - B.z0, B.z1 - P.z) / 1.5);
          } else {
            const dc = wallAxis === "z" ? Math.min(P.z - B.z0, B.z1 - P.z) : Math.min(P.x - B.x0, B.x1 - P.x);
            ao = (0.6 + 0.4 * sm(P.y / 0.9)) * (0.82 + 0.18 * sm((B.h - P.y) / 0.9)) * (0.7 + 0.3 * sm(dc / 1.2));
          }
          const h1 = sf.key === "floor" || sf.key === "ceil" ? P.x + P.z * 0.7 : (wallAxis === "z" ? P.z : P.x);
          const h2 = sf.key === "floor" || sf.key === "ceil" ? P.z - P.x * 0.4 : P.y;
          const mott = 0.93 + 0.1 * (0.6 * vnoise(h1 * 0.9, h2 * 0.9) + 0.4 * vnoise(h1 * 4.1 + 7, h2 * 4.1)) + 0.02 * (hash(i, j) - 0.5);
          R = c[0] * l[0] * ao * mott; Gc = c[1] * l[1] * ao * mott; Bc = c[2] * l[2] * ao * mott;
        }
        const k = (j * tw + i) * 4;
        data[k] = Math.min(255, ((R * 1.2) / (1 + R * 0.2)) * 255);
        data[k + 1] = Math.min(255, ((Gc * 1.2) / (1 + Gc * 0.2)) * 255);
        data[k + 2] = Math.min(255, ((Bc * 1.2) / (1 + Bc * 0.2)) * 255);
        data[k + 3] = 255;
      }
      out.push({ key: sf.key, o: sf.o, u: sf.u, v: sf.v, n: sf.n, tw, th, data });
    }
    return out;
  }
  dust(share, x0, x1, y0, y1, z0, z1, col = [0.75, 0.72, 0.68]) { this.dustSpec = { share, x0, x1, y0, y1, z0, z1, col }; }

  // ---------- bake into N points ----------
  bake(N) {
    const r = this.r, P = {}, dustN = this.dustSpec ? Math.round(N * this.dustSpec.share) : 0, M = N - dustN;
    const W = this.s.reduce((a, s) => a + s.a, 0);
    const cap = Math.ceil(M * 1.08) + 64;
    const pos = new Float32Array(cap * 3), col = new Float32Array(cap * 3), flg = new Float32Array(cap * 3);
    let k = 0;
    const amb = this.sky, gnd = this.gnd, L = this.L;
    const Bx = this.bounds, cs = 0.06, gw = Math.ceil((Bx.x1 - Bx.x0) / cs), gh = Math.ceil((Bx.z1 - Bx.z0) / cs), grid = new Float32Array(gw * gh);
    for (const s of this.s) {
      const want = (s.a / W) * M, n = Math.floor(want) + (r() < want % 1 ? 1 : 0);
      // dot size follows how densely this surface is sampled, so sparse walls still read as solid
      const dot = Math.min(0.05, Math.sqrt(W / (M * s.w)) * 0.8) * s.size;
      for (let j = 0; j < n && k < cap; j++) {
        let c = null;
        for (let tries = 0; tries < 6 && !c; tries++) { s.fn(r, P); c = typeof s.col === "function" ? s.col(P, r) : s.col; }
        if (!c) continue;
        let R, G, B;
        if (s.emit) { const g = s.emit * (0.9 + 0.2 * r()); R = c[0] * g; G = c[1] * g; B = c[2] * g; }
        else {
          const hk = P.ny * 0.5 + 0.5;
          let lr = gnd[0] + (amb[0] - gnd[0]) * hk, lg = gnd[1] + (amb[1] - gnd[1]) * hk, lb = gnd[2] + (amb[2] - gnd[2]) * hk;
          for (const l of L) {
            const dx = l.x - P.x, dy = l.y - P.y, dz = l.z - P.z, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2) + 1e-6;
            const ndl = Math.max(0, (P.nx * dx + P.ny * dy + P.nz * dz) / d * 0.8 + 0.2), att = l.i / (1 + d2 / l.r2) * ndl;
            lr += l.c[0] * att; lg += l.c[1] * att; lb += l.c[2] * att;
          }
          const ao = P.ny > 0.9 ? 1 : 0.62 + 0.38 * Math.min(1, P.y / 0.6), g = ao * (0.97 + 0.06 * r());
          R = c[0] * lr * g; G = c[1] * lg * g; B = c[2] * lb * g;
        }
        if (!s.emit && P.y < 1.6) {
          const gx = Math.floor((P.x - Bx.x0) / cs), gz = Math.floor((P.z - Bx.z0) / cs);
          if (gx >= 0 && gz >= 0 && gx < gw && gz < gh) grid[gz * gw + gx] += (1.6 - P.y) / 1.6;
        }
        // soft shoulder so highlights roll off instead of clipping
        pos[k * 3] = P.x; pos[k * 3 + 1] = P.y; pos[k * 3 + 2] = P.z;
        col[k * 3] = (R * 1.2) / (1 + R * 0.2); col[k * 3 + 1] = (G * 1.2) / (1 + G * 0.2); col[k * 3 + 2] = (B * 1.2) / (1 + B * 0.2);
        flg[k * 3] = s.acc; flg[k * 3 + 1] = 0; flg[k * 3 + 2] = dot;
        k++;
      }
    }
    // soften the occupancy grid into contact shadows
    for (let pass = 0; pass < 4; pass++) {
      const t = new Float32Array(grid.length), R = 3;
      for (let z = 0; z < gh; z++) for (let x = 0; x < gw; x++) { let a = 0; for (let d = -R; d <= R; d++) { const xx = x + d; if (xx >= 0 && xx < gw) a += grid[z * gw + xx]; } t[z * gw + x] = a / (2 * R + 1); }
      for (let z = 0; z < gh; z++) for (let x = 0; x < gw; x++) { let a = 0; for (let d = -R; d <= R; d++) { const zz = z + d; if (zz >= 0 && zz < gh) a += t[zz * gw + x]; } grid[z * gw + x] = a / (2 * R + 1); }
    }
    const nz = [...grid.filter((v) => v > 0.001)].sort((a, b) => a - b), ref = nz.length ? nz[Math.floor(nz.length * 0.93)] : 1;
    for (let i = 0; i < grid.length; i++) grid[i] = Math.pow(Math.min(1, grid[i] / ref), 0.8);
    this.grid = { g: grid, w: gw, h: gh, cs };
    // shuffle so the build-in animation scatters evenly
    for (let i = k - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      for (let q = 0; q < 3; q++) { let t = pos[i * 3 + q]; pos[i * 3 + q] = pos[j * 3 + q]; pos[j * 3 + q] = t; t = col[i * 3 + q]; col[i * 3 + q] = col[j * 3 + q]; col[j * 3 + q] = t; }
      for (let q = 0; q < 3; q++) { const t = flg[i * 3 + q]; flg[i * 3 + q] = flg[j * 3 + q]; flg[j * 3 + q] = t; }
    }
    const out = { pos: new Float32Array(N * 3), col: new Float32Array(N * 3), flg: new Float32Array(N * 3) };
    const take = Math.min(k, M);
    out.pos.set(pos.subarray(0, take * 3)); out.col.set(col.subarray(0, take * 3)); out.flg.set(flg.subarray(0, take * 3));
    for (let i = take; i < M; i++) { const j = Math.floor(r() * take); out.pos.set(pos.subarray(j * 3, j * 3 + 3), i * 3); out.col.set(col.subarray(j * 3, j * 3 + 3), i * 3); out.flg.set(flg.subarray(j * 3, j * 3 + 3), i * 3); }
    if (dustN) {
      const d = this.dustSpec;
      for (let i = M; i < N; i++) {
        out.pos[i * 3] = d.x0 + r() * (d.x1 - d.x0); out.pos[i * 3 + 1] = d.y0 + r() * (d.y1 - d.y0); out.pos[i * 3 + 2] = d.z0 + r() * (d.z1 - d.z0);
        const g = 0.25 + 0.35 * r(); out.col[i * 3] = d.col[0] * g; out.col[i * 3 + 1] = d.col[1] * g; out.col[i * 3 + 2] = d.col[2] * g;
        out.flg[i * 3 + 1] = 1; out.flg[i * 3 + 2] = 0.012 + r() * 0.012;
      }
    }
    // shuffle dust in too, so it is not all at the end of the buffer
    for (let i = N - 1; i > 0 && dustN; i--) {
      const j = Math.floor(r() * (i + 1));
      for (let q = 0; q < 3; q++) { let t = out.pos[i * 3 + q]; out.pos[i * 3 + q] = out.pos[j * 3 + q]; out.pos[j * 3 + q] = t; t = out.col[i * 3 + q]; out.col[i * 3 + q] = out.col[j * 3 + q]; out.col[j * 3 + q] = t; }
      for (let q = 0; q < 3; q++) { const t = out.flg[i * 3 + q]; out.flg[i * 3 + q] = out.flg[j * 3 + q]; out.flg[j * 3 + q] = t; }
    }
    return out;
  }
}

// =========================================================
// The rooms
// =========================================================
const WALL = [0.8, 0.78, 0.74], BLACK = [0.07, 0.07, 0.08], STEEL = [0.62, 0.64, 0.66], WHITE = [0.88, 0.87, 0.84];

function studio(b, night) {
  const X0 = -7, X1 = 7, H = 4.2, Z0 = -6, Z1 = 7, win = [-5.6, 1.6, 0.7, 3.7];
  b.sky = night ? [0.1, 0.1, 0.14] : [0.42, 0.41, 0.4]; b.gnd = night ? [0.04, 0.04, 0.05] : [0.16, 0.14, 0.12];
  const sky = (P) => {
    const t = (P.y - win[2]) / (win[3] - win[2]), bx = Math.floor(P.x * 2.2), top = win[2] + 0.25 + hash(bx) * 1.3;
    if (P.y < top) {
      if (night) return hash(Math.floor(P.x * 14), Math.floor(P.y * 16)) > 0.83 ? [1, 0.78, 0.5] : [0.05, 0.06, 0.09];
      return vary([0.5, 0.55, 0.62], 0.1, hash(bx));
    }
    return night ? mix([0.1, 0.1, 0.22], [0.02, 0.03, 0.07], t) : mix([1, 0.8, 0.6], [0.6, 0.72, 0.9], t);
  };
  b.shell(X0, X1, H, Z0, Z1, {
    floor: wood(night ? [0.36, 0.26, 0.18] : [0.5, 0.36, 0.24]), wall: WALL, ceil: [0.76, 0.75, 0.73],
    back: (P) => (inRect(P.x, P.y, win) ? [...sky(P), 1] : night && inRect(P.x, P.y, [3, 4.4, 0, 2.4]) ? [...mul(ACCENT, 1.15), 1] : WALL),
  });
  for (let x = win[0]; x <= win[1] + 0.01; x += (win[1] - win[0]) / 4) b.box(x, win[2], Z0 + 0.05, 0.06, win[3] - win[2], 0.06, BLACK);
  b.box(-2, 2.18, Z0 + 0.05, 7.3, 0.05, 0.06, BLACK);
  b.box(-2, 0.62, Z0 + 0.16, 7.4, 0.06, 0.32, WALL);
  // pinboard: sketches and swatches
  b.quad([X0 + 0.02, 1.2, -4.5], [0, 0, 5.5], [0, 1.6, 0], [1, 0, 0], (P) => vary([0.62, 0.47, 0.3], 0.1, hash(P.z * 60, P.y * 60)), { w: 1.2 });
  for (let i = 0; i < 16; i++) {
    const z = -4.3 + (i % 6) * 0.9 + hash(i) * 0.2, y = 1.35 + Math.floor(i / 6) * 0.5 + hash(i, 2) * 0.1, w = 0.42 + hash(i, 3) * 0.2, h = 0.3 + hash(i, 4) * 0.15;
    const acc = i === 4 || i === 9;
    b.quad([X0 + 0.04, y, z], [0, 0, w], [0, h, 0], [1, 0, 0], acc ? ACCENT : (P) => (Math.sin(P.u * 30 + i) * Math.sin(P.v * 20) > 0.6 ? [0.2, 0.2, 0.22] : [0.92, 0.9, 0.86]), { w: 2.5, acc });
  }
  // long desk
  b.box(-1.2, 0.72, -2, 3.4, 0.05, 1.0, [0.6, 0.45, 0.3], { faces: "TFKRLB", w: 3 });
  for (const [x, z] of [[-2.8, -2.4], [0.4, -2.4], [-2.8, -1.6], [0.4, -1.6]]) b.box(x, 0, z, 0.05, 0.72, 0.05, BLACK);
  for (const x of [-2, -0.5]) {
    b.box(x, 0.77, -2.3, 0.08, 0.25, 0.08, BLACK);
    b.box(x, 0.95, -2.32, 1.1, 0.64, 0.04, BLACK, { faces: "TKRL" });
    b.quad([x - 0.53, 0.98, -2.29], [1.06, 0, 0], [0, 0.58, 0], [0, 0, 1], (P) => {
      const cx = P.u - 0.5, cy = P.v - 0.5, rr = Math.hypot(cx * 1.8, cy);
      if (x < -1) return rr < 0.28 && rr > 0.22 ? ACCENT : fr(P.u * 10) < 0.05 || fr(P.v * 8) < 0.05 ? [0.25, 0.3, 0.38] : [0.1, 0.12, 0.16];
      return P.v > 0.2 && P.v < 0.8 && P.u > 0.1 && P.u < 0.9 ? (P.u < 0.5 ? [0.92, 0.9, 0.86] : vary([0.75, 0.6, 0.5], 0.2, hash(Math.floor(P.u * 8), Math.floor(P.v * 6)))) : [0.12, 0.12, 0.14];
    }, { emit: 1, w: 3 });
  }
  // the prototype on the desk
  b.sphere(-1.25, 0.92, -1.75, 0.13, ACCENT, { acc: 1, w: 4, sy: 0.8 });
  b.cyl(-1.25, 0.77, -1.75, 0.09, 0.08, ACCENT, { acc: 1, w: 4 });
  b.box(-0.2, 0.77, -1.75, 0.32, 0.01, 0.44, [0.92, 0.9, 0.86], { w: 3 });
  b.box(-2.4, 0.77, -1.8, 0.36, 0.02, 0.26, [0.15, 0.15, 0.17], { w: 3 });
  // chair
  b.box(-1.3, 0.45, -0.95, 0.5, 0.08, 0.5, BLACK, { w: 2 });
  b.box(-1.3, 0.55, -0.72, 0.5, 0.6, 0.06, BLACK, { w: 2 });
  b.cyl(-1.3, 0.05, -0.95, 0.03, 0.4, STEEL);
  // shelves on the right wall
  for (let i = 0; i < 4; i++) {
    const y = 0.5 + i * 0.75;
    b.box(X1 - 0.2, y, -1.5, 0.38, 0.035, 4.2, [0.6, 0.45, 0.3], { w: 2 });
    let z = -3.5;
    while (z < 0.5) {
      const w = 0.04 + hash(z * 9, i) * 0.06, h = 0.22 + hash(z, i) * 0.2;
      if (hash(z * 3, i * 7) > 0.15) b.box(X1 - 0.22, y + 0.035, z, 0.26, h, w, vary([[0.85, 0.82, 0.76], [0.2, 0.22, 0.26], [0.6, 0.2, 0.15], [0.3, 0.4, 0.35]][Math.floor(hash(z, i * 3) * 4)], 0.1, hash(z)), { w: 2, ry: 0 });
      z += w + 0.01 + (hash(z * 5) > 0.85 ? 0.3 : 0);
    }
  }
  // pendant lamps
  for (const x of [-2.2, -0.2]) {
    b.cyl(x, 2.6, -2, 0.006, H - 2.6, BLACK);
    b.sphere(x, 2.6, -2, 0.22, BLACK, { half: "top", w: 2 });
    b.disc(x, 2.59, -2, 0.2, [1, 0.85, 0.6], { emit: 1.2, w: 2 });
  }
  // plants and a rug
  for (const [x, z, s] of [[-5.6, -4.8, 1], [5.9, -4.6, 1.2], [-6, 1.6, 0.8]]) {
    b.cyl(x, 0, z, 0.22 * s, 0.4 * s, [0.75, 0.7, 0.64], { caps: "top", capCol: [0.25, 0.2, 0.15] });
    for (let i = 0; i < 9; i++) b.sphere(x + (hash(i, x) - 0.5) * 0.6 * s, 0.6 * s + hash(i, z) * 1.0 * s, z + (hash(i, s) - 0.5) * 0.6 * s, 0.18 * s, vary([0.22, 0.36, 0.2], 0.25, hash(i)), { w: 1.4 });
  }
  b.quad([-3.5, 0.005, -3], [4.6, 0, 0], [0, 0, 4.2], [0, 1, 0], (P) => (fr(P.u * 14) < 0.5 ? [0.72, 0.68, 0.6] : [0.62, 0.57, 0.5]), { w: 0.6 });
  // a big poster
  b.quad([3.2, 1.2, Z0 + 0.02], [1.4, 0, 0], [0, 1.9, 0], [0, 0, 1], (P) => (Math.hypot(P.u - 0.5, (P.v - 0.62) * 0.75) < 0.26 ? ACCENT : P.v < 0.18 ? [0.12, 0.12, 0.12] : [0.93, 0.91, 0.87]), { w: 1.5 });
  if (night) {
    b.quad([3, 0.003, Z0], [1.4, 0, 0], [0, 0, 3.2], [0, 1, 0], (P) => mul(ACCENT, 0.9 * (1 - P.v) ** 2), { emit: 1, acc: 1, w: 1.5 });
    b.light(3.7, 1.2, Z0 + 0.6, [1, 0.45, 0.25], 2.2, 3.5);
    b.light(-1.2, 2.4, -2, [1, 0.8, 0.55], 1.6, 2.2);
    b.dust(0.03, -6, 6, 0.2, 4, -6, 5);
  } else {
    b.light(-2, 2.6, -4.6, [0.85, 0.88, 1], 1.4, 5);
    b.light(-1.2, 2.4, -2, [1, 0.82, 0.6], 1.1, 2.4);
    b.light(3, 3.2, 2, [1, 0.95, 0.88], 0.8, 6);
    b.dust(0.02, -6, 6, 0.2, 4, -6, 5, [1, 0.9, 0.75]);
  }
}

function lab(b) {
  const X0 = -6, X1 = 6, H = 3.6, Z0 = -5, Z1 = 7;
  b.sky = [0.36, 0.38, 0.42]; b.gnd = [0.12, 0.13, 0.14];
  b.shell(X0, X1, H, Z0, Z1, {
    floor: concrete([0.36, 0.37, 0.39]), wall: [0.62, 0.64, 0.66], ceil: [0.5, 0.5, 0.52],
    back: (P) => (inRect(P.x, P.y, [-4.5, 4.5, 1.25, 2.9]) ? (fr(P.x / 0.05) < 0.3 && fr(P.y / 0.05) < 0.3 ? [0.2, 0.2, 0.2] : [0.78, 0.74, 0.66]) : [0.62, 0.64, 0.66]),
  });
  // bench
  b.box(0, 0.9, -4.2, 9.2, 0.06, 1.3, [0.55, 0.42, 0.3], { faces: "TFKRLB", w: 3 });
  b.box(0, 0.35, -4.2, 9, 0.03, 1.2, [0.3, 0.3, 0.32], { w: 1 });
  for (const x of [-4.4, 0, 4.4]) b.box(x, 0, -3.65, 0.06, 0.9, 0.06, STEEL);
  // tools on the pegboard
  for (let i = 0; i < 22; i++) b.box(-4.2 + i * 0.4 + hash(i) * 0.1, 1.5 + hash(i, 1) * 1.1, Z0 + 0.04, 0.04 + hash(i, 2) * 0.12, 0.12 + hash(i, 3) * 0.3, 0.03, [[0.8, 0.2, 0.15], BLACK, STEEL, [0.2, 0.35, 0.65]][i % 4], { w: 2 });
  // three printers
  const printer = (x, part) => {
    const y = 0.96;
    for (const [dx, dz] of [[-0.35, -0.3], [0.35, -0.3], [-0.35, 0.3], [0.35, 0.3]]) b.box(x + dx, y, -4.1 + dz, 0.04, 0.8, 0.04, BLACK, { w: 2 });
    b.box(x, y + 0.78, -4.1, 0.74, 0.04, 0.64, BLACK, { w: 2 });
    b.box(x, y, -4.1, 0.74, 0.08, 0.64, [0.18, 0.18, 0.2], { w: 2 });
    b.box(x, y + 0.1, -4.1, 0.54, 0.015, 0.5, [0.45, 0.48, 0.5], { w: 3 });
    b.box(x, y + 0.5, -4.1, 0.74, 0.03, 0.04, STEEL, { w: 2 });
    b.box(x + 0.08, y + 0.42, -4.1, 0.1, 0.12, 0.1, [0.15, 0.15, 0.17], { w: 3 });
    part(x, y + 0.115);
    b.cyl(x + 0.5, y + 0.35, -4.5, 0.12, 0.08, [[0.9, 0.9, 0.88], [0.2, 0.5, 0.8], ACCENT][Math.round(x / 2.6) + 1], { axis: "x", caps: 1, w: 3 });
  };
  printer(-2.6, (x, y) => { for (let i = 0; i < 9; i++) b.cyl(x, y + i * 0.025, -4.1, 0.12 - i * 0.004, 0.022, [0.88, 0.87, 0.84], { w: 3 }); });
  printer(0, (x, y) => { b.sphere(x, y, -4.1, 0.15, ACCENT, { half: "top", acc: 1, w: 5 }); b.cyl(x, y, -4.1, 0.15, 0.02, ACCENT, { acc: 1, w: 5 }); });
  printer(2.6, (x, y) => { b.box(x, y, -4.1, 0.24, 0.12, 0.18, [0.3, 0.32, 0.36], { w: 3 }); });
  // the humanoid housing on a side table
  b.box(2.2, 0.8, -1.9, 1.4, 0.05, 1.0, [0.55, 0.42, 0.3], { faces: "TFKRLB", w: 2 });
  for (const [dx, dz] of [[-0.6, -0.4], [0.6, -0.4], [-0.6, 0.4], [0.6, 0.4]]) b.box(2.2 + dx, 0, -1.9 + dz, 0.05, 0.8, 0.05, BLACK);
  const rx = 2.2, ry = 0.85, rz = -1.9;
  b.box(rx, ry, rz, 0.34, 0.06, 0.2, [0.9, 0.9, 0.88], { w: 4 });
  for (const s of [-0.09, 0.09]) b.cyl(rx + s, ry + 0.06, rz, 0.045, 0.32, [0.9, 0.9, 0.88], { w: 4, caps: 1 });
  b.box(rx, ry + 0.38, rz, 0.34, 0.36, 0.2, ACCENT, { acc: 1, w: 5 });
  for (const s of [-0.22, 0.22]) b.cyl(rx + s, ry + 0.42, rz, 0.04, 0.3, [0.9, 0.9, 0.88], { w: 4, caps: 1 });
  b.sphere(rx, ry + 0.86, rz, 0.13, [0.92, 0.92, 0.9], { w: 5 });
  b.box(rx, ry + 0.84, rz + 0.1, 0.16, 0.04, 0.03, [0.1, 0.1, 0.12], { w: 4 });
  // laptop with CAD
  b.box(2, 0.96, -3.6, 0.5, 0.02, 0.34, [0.6, 0.62, 0.64], { w: 3 });
  b.quad([1.75, 0.98, -3.78], [0.5, 0, 0], [0, 0.32, -0.05], [0, 0.15, 1], (P) => (Math.abs(Math.hypot(P.u - 0.5, P.v - 0.5) - 0.25) < 0.02 || fr(P.u * 12) < 0.04 ? [0.4, 0.75, 1] : [0.08, 0.1, 0.16]), { emit: 1, w: 4 });
  // shelf of finished parts
  for (let i = 0; i < 3; i++) {
    b.box(X1 - 0.3, 0.6 + i * 0.7, 0, 0.5, 0.03, 3, [0.4, 0.42, 0.45], { w: 2 });
    for (let j = 0; j < 7; j++) b.sphere(X1 - 0.3, 0.7 + i * 0.7, -1.2 + j * 0.4, 0.07 + hash(i, j) * 0.04, j % 3 ? [0.9, 0.9, 0.88] : [0.3, 0.32, 0.36], { w: 3, half: "top" });
  }
  // lights
  for (const x of [-3, 0, 3]) { b.box(x, H - 0.05, -2.5, 1.4, 0.04, 0.14, [0.95, 0.97, 1], { emit: 1.3, faces: "B", w: 2 }); b.light(x, H - 0.4, -2.5, [0.9, 0.95, 1], 0.9, 3); }
  b.light(0, 1.6, -3.2, [1, 0.9, 0.8], 0.6, 1.5);
  b.dust(0.015, -5, 5, 0.3, 3.3, -5, 5);
}

function factory(b) {
  const X0 = -10, X1 = 10, H = 6, Z0 = -30, Z1 = 8;
  b.sky = [0.34, 0.36, 0.38]; b.gnd = [0.1, 0.12, 0.11];
  b.shell(X0, X1, H, Z0, Z1, {
    floor: (P) => (Math.abs(Math.abs(P.x) - 1.4) < 0.06 || Math.abs(Math.abs(P.x) - 5.2) < 0.06 ? [0.85, 0.7, 0.15] : Math.abs(P.x) < 1.4 ? concrete([0.3, 0.31, 0.31])(P) : concrete([0.22, 0.38, 0.3], 0.05)(P)),
    wall: [0.62, 0.63, 0.62], ceil: [0.4, 0.42, 0.44], wF: 0.35, wW: 0.2, wC: 0.08,
  });
  // trusses and lamp rows
  for (let z = 6; z > Z0; z -= 3) {
    b.box(0, H - 0.6, z, 20, 0.12, 0.12, [0.5, 0.52, 0.55], { w: 1.2 });
    for (const x of [-5.2, 5.2]) b.box(x, H - 0.9, z, 3, 0.05, 0.22, [0.95, 0.98, 1], { emit: 1.5, faces: "B", w: 2.5 });
  }
  for (let z = 4; z > Z0; z -= 8) { b.light(-4, 4.4, z, [0.9, 0.95, 1], 1.3, 6); b.light(4, 4.4, z, [0.9, 0.95, 1], 1.3, 6); }
  for (let z = 6; z > Z0; z -= 6) for (const x of [-8.5, 8.5]) b.box(x, 0, z, 0.4, H, 0.4, [0.55, 0.56, 0.58], { w: 0.8 });
  // two assembly lines with people
  let n = 0;
  for (const lx of [-3.3, 3.3]) {
    b.box(lx, 0.78, -11, 0.8, 0.1, 30, [0.6, 0.62, 0.64], { w: 1.3 });
    b.box(lx, 0.88, -11, 0.66, 0.005, 30, [0.12, 0.12, 0.13], { faces: "T", w: 1.3 });
    for (let z = 3.5; z > -26; z -= 2.5) for (const dx of [-0.35, 0.35]) b.box(lx + dx, 0, z, 0.05, 0.78, 0.05, STEEL);
    for (let z = 3.6; z > -26; z -= 0.55) { b.box(lx, 0.885, z, 0.2, 0.1, 0.16, ACCENT, { acc: 1, w: 3 }); b.sphere(lx, 1.0, z, 0.07, ACCENT, { acc: 1, w: 3, half: "top" }); }
    for (const side of [-1, 1]) {
      // work tables on the outer side
      b.box(lx + side * 1.05, 0.76, -11, 0.7, 0.04, 30, [0.78, 0.78, 0.76], { w: 1 });
      for (let z = 3; z > -26; z -= 1.6) {
        n++;
        b.person(lx + side * 1.75, z + hash(n) * 0.3, side > 0 ? -Math.PI / 2 : Math.PI / 2, vary([0.25, 0.42, 0.66], 0.08, hash(n, 1)), { hair: hash(n, 2) > 0.5 ? [0.92, 0.92, 0.92] : [0.05, 0.05, 0.05], reach: 1, w: 1.6 });
        b.box(lx + side * 1.05, 0.8, z, 0.3, 0.05, 0.3, [0.9, 0.55, 0.2], { w: 2 });
      }
    }
  }
  // cartons on pallets along the walls
  for (let z = 4; z > -26; z -= 2.2) for (const x of [-8.8, 8.8]) {
    b.box(x, 0, z, 1.1, 0.14, 1.1, [0.5, 0.38, 0.25]);
    const lv = 1 + Math.floor(hash(x, z) * 3);
    for (let i = 0; i < lv; i++) b.box(x, 0.14 + i * 0.5, z, 1.0, 0.5, 1.0, vary([0.62, 0.46, 0.3], 0.1, hash(i, z)), { w: 1.2 });
  }
  b.dust(0.02, -9, 9, 0.5, 5.5, -28, 6);
}

function bakery(b) {
  const X0 = -8, X1 = 8, H = 5, Z0 = -13, Z1 = 7;
  b.sky = [0.45, 0.46, 0.47]; b.gnd = [0.15, 0.15, 0.15];
  b.shell(X0, X1, H, Z0, Z1, { floor: concrete([0.5, 0.5, 0.48], 0.05), wall: tile(0.3, [0.86, 0.87, 0.86], [0.6, 0.62, 0.62]), ceil: [0.55, 0.56, 0.57], wW: 0.35 });
  // oven tunnel with its glow
  b.box(-3.6, 0, -9.5, 6.4, 2.4, 3.2, STEEL, { w: 1.2 });
  b.quad([-6.6, 0.9, -7.88], [6, 0, 0], [0, 0.22, 0], [0, 0, 1], [1, 0.55, 0.2], { emit: 1.4, w: 3 });
  b.light(-3.6, 1.2, -7, [1, 0.6, 0.3], 1.4, 3);
  // main conveyor towards the camera, then a diverter to the right
  const loaf = (x, z, ry, bag) => {
    if (bag) { b.box(x, 0.98, z, 0.32, 0.13, 0.15, [0.9, 0.9, 0.88], { ry, w: 2.5 }); b.box(x, 0.98, z, 0.1, 0.132, 0.152, [0.75, 0.15, 0.12], { ry, w: 2.5 }); }
    else { b.box(x, 0.98, z, 0.3, 0.09, 0.14, [0.66, 0.42, 0.18], { ry, w: 2.5 }); b.cyl(x, 1.07, z, 0.07, 0.3, [0.58, 0.34, 0.13], { axis: ry ? "z" : "x", w: 2.5 }); }
  };
  b.box(-1, 0.85, -2.5, 0.8, 0.12, 10.5, STEEL, { w: 1.3 });
  b.box(-1, 0.97, -2.5, 0.66, 0.005, 10.5, [0.85, 0.86, 0.85], { faces: "T", w: 1.3 });
  for (let z = 2.5; z > -7.7; z -= 2) for (const dx of [-0.35, 0.35]) b.box(-1 + dx, 0, z, 0.05, 0.85, 0.05, STEEL);
  for (let z = -7.4; z < 2.6; z += 0.55) loaf(-1, z, 0, z > -2.4);
  // the diverter: the hero
  b.box(-0.55, 0.98, -2.2, 0.7, 0.18, 0.05, ACCENT, { ry: -0.6, acc: 1, w: 5 });
  b.cyl(0.05, 1.07, -2.6, 0.05, 0.6, ACCENT, { axis: "x", acc: 1, w: 5, caps: 1 });
  b.box(0.3, 0.9, -2.6, 0.18, 0.3, 0.18, [0.3, 0.3, 0.32], { w: 3 });
  b.box(1.9, 0.82, -2.4, 3.2, 0.12, 0.7, ACCENT, { acc: 1, w: 2.4 });
  for (let x = 0.7; x < 3.4; x += 0.55) loaf(x, -2.4, Math.PI / 2, false);
  b.box(3.9, 0, -2.4, 1.0, 0.85, 1.0, [0.3, 0.4, 0.62], { w: 1.4 });
  // second line and packing
  b.box(-4.6, 0.85, -1.5, 0.8, 0.12, 8, STEEL, { w: 1 });
  for (let z = 2; z > -5.3; z -= 0.6) loaf(-4.6, z, 0, true);
  for (let i = 0; i < 6; i++) b.box(-6.6, 0, -3 + i * 1.1, 0.9, 0.55 + hash(i) * 0.6, 0.9, [0.78, 0.68, 0.5], { w: 1.2 });
  // tanks and pipes
  for (let i = 0; i < 3; i++) { b.cyl(5.8, 0, -10 + i * 2.1, 0.85, 3.6, STEEL, { caps: "top", w: 1 }); b.sphere(5.8, 3.6, -10 + i * 2.1, 0.85, STEEL, { half: "top", sy: 0.35 }); }
  for (const y of [4.2, 4.5]) b.cyl(0, y, -6, 0.08, 16, [0.7, 0.72, 0.74], { axis: "x", w: 1.4 });
  b.cyl(5.8, 4.2, -3, 0.08, 14, [0.7, 0.72, 0.74], { axis: "z", w: 1.4 });
  // crew in white
  for (const [x, z, r] of [[-2.1, -0.5, Math.PI / 2], [0.1, 0.4, -Math.PI / 2], [-3.6, 1.5, -Math.PI / 2], [-5.6, -1, Math.PI / 2], [1.6, -3.6, 0]]) b.person(x, z, r, [0.92, 0.92, 0.9], { pants: [0.85, 0.85, 0.83], hair: [0.85, 0.88, 0.95], reach: 1, w: 1.6 });
  for (let z = 4; z > -12; z -= 4) for (const x of [-3, 3]) { b.box(x, H - 0.04, z, 1.6, 0.04, 0.3, [0.95, 0.97, 1], { emit: 1.4, faces: "B", w: 2 }); b.light(x, H - 0.6, z, [0.95, 0.97, 1], 1, 4); }
  b.dust(0.02, -7, 7, 0.4, 4.6, -12, 6, [1, 0.95, 0.85]);
}

function warehouse(b) {
  const X0 = -11, X1 = 11, H = 9, Z0 = -32, Z1 = 8;
  b.sky = [0.36, 0.37, 0.38]; b.gnd = [0.11, 0.11, 0.11];
  b.shell(X0, X1, H, Z0, Z1, {
    floor: (P) => (Math.abs(Math.abs(P.x) - 1.5) < 0.07 ? [0.9, 0.75, 0.1] : concrete([0.42, 0.42, 0.41], 0.05)(P)),
    wall: [0.58, 0.6, 0.6], ceil: [0.35, 0.36, 0.37], wF: 0.35, wW: 0.15, wC: 0.06,
  });
  const BLUE = [0.12, 0.28, 0.58], ORANGE = [0.86, 0.42, 0.1];
  for (const rx of [-8.4, -6.2, -2.8, 2.8, 6.2, 8.4]) {
    for (let z = 4; z > -28; z -= 2.8) {
      for (const dx of [-0.55, 0.55]) b.box(rx + dx, 0, z, 0.08, 7.2, 0.08, BLUE, { w: 1.3 });
      for (const y of [0.15, 2.2, 4.2, 6.2]) {
        for (const dx of [-0.55, 0.55]) b.box(rx + dx, y, z - 1.4, 0.08, 0.12, 2.8, ORANGE, { w: 1.3 });
        if (hash(rx, z, y) > 0.18) {
          b.box(rx, y + 0.12, z - 1.4, 1.0, 0.12, 1.1, [0.55, 0.42, 0.28], { w: 0.8 });
          const h = 0.8 + hash(z, y, rx) * 0.9, wrap = hash(y, rx, z) > 0.6;
          b.box(rx, y + 0.24, z - 1.4, 1.0, h, 1.1, wrap ? [0.82, 0.84, 0.86] : vary([0.66, 0.5, 0.34], 0.12, hash(z, y)), { w: 1.2 });
        }
      }
    }
  }
  // forklift
  b.box(0.2, 0.2, -8, 1.1, 1.0, 1.9, [0.95, 0.75, 0.1], { w: 2 });
  b.box(0.2, 1.2, -8.3, 1.0, 1.1, 0.06, BLACK, { faces: "TKF", w: 1 });
  for (const dx of [-0.45, 0.45]) b.box(0.2 + dx, 0, -7, 0.08, 2.6, 0.08, BLACK, { w: 2 });
  for (const dx of [-0.3, 0.3]) b.box(0.2 + dx, 0.12, -6.4, 0.1, 0.05, 1.2, STEEL, { w: 2 });
  for (const [dx, dz] of [[-0.55, -8.7], [0.95, -8.7], [-0.55, -7.4], [0.95, -7.4]]) b.cyl(dx, 0.22, dz, 0.22, 0.2, BLACK, { axis: "x", w: 2 });
  // the measured route, dotted across the floor
  for (let i = 0; i < 70; i++) {
    const t = i / 69, z = 5 - t * 20, x = Math.sin(t * 9) * 1.0 - 0.6;
    b.disc(x, 0.012, z, 0.07, ACCENT, { emit: 1.2, acc: 1, w: 9 });
  }
  b.person(-0.9, 2.2, 0.3, [0.95, 0.5, 0.15], { w: 3 });
  b.box(-0.75, 1.08, 2.45, 0.24, 0.32, 0.02, [0.9, 0.9, 0.86], { w: 4 });
  b.person(1.2, -14, Math.PI, [0.95, 0.85, 0.2], { w: 2 });
  for (let z = 6; z > Z0; z -= 5) for (const x of [-4.5, 0, 4.5]) { b.disc(x, H - 0.4, z, 0.35, [1, 0.97, 0.9], { emit: 1.5, w: 4 }); }
  for (let z = 4; z > Z0; z -= 9) for (const x of [-4.5, 4.5]) b.light(x, 7, z, [1, 0.96, 0.9], 1.3, 8);
  b.dust(0.015, -10, 10, 0.5, 8, -28, 6);
}

function printshop(b) {
  const X0 = -7, X1 = 7, H = 4.2, Z0 = -7, Z1 = 7;
  b.sky = [0.3, 0.28, 0.27]; b.gnd = [0.1, 0.09, 0.09];
  b.shell(X0, X1, H, Z0, Z1, { floor: concrete([0.27, 0.27, 0.27]), wall: brick, ceil: [0.2, 0.2, 0.21], wW: 0.45 });
  // DTG printers
  for (const x of [-4.4, -2.6]) {
    b.box(x, 0, -5.4, 1.2, 0.85, 0.95, [0.9, 0.9, 0.9], { w: 2 });
    b.box(x, 0.85, -5.4, 1.2, 0.35, 0.6, [0.82, 0.83, 0.84], { w: 2 });
    b.box(x, 0.9, -4.75, 0.5, 0.02, 0.6, BLACK, { w: 3 });
    b.box(x + 0.3, 1.0, -5.12, 0.4, 0.08, 0.02, [0.3, 0.6, 0.9], { emit: 1, faces: "F", w: 3 });
  }
  // wide DTF printer with film coming out
  b.box(1.6, 0, -5.8, 2.6, 1.1, 0.8, [0.22, 0.22, 0.24], { w: 2 });
  b.cyl(1.6, 1.2, -5.5, 0.08, 2.4, [0.9, 0.9, 0.9], { axis: "x", w: 2 });
  b.quad([0.5, 1.15, -5.38], [2.2, 0, 0], [0, -0.04, 1.3], [0, 1, 0.03], (P) => {
    const cx = fr(P.u * 5), cy = fr(P.v * 3);
    return Math.hypot(cx - 0.5, cy - 0.5) < 0.3 ? (Math.floor(P.u * 5 + P.v * 3) % 2 ? ACCENT : [0.12, 0.12, 0.14]) : [0.92, 0.92, 0.9];
  }, { w: 3 });
  // heat press on the centre table, the hero tee on it
  b.box(-0.6, 0.85, -1.6, 2.4, 0.05, 1.2, [0.55, 0.42, 0.3], { faces: "TFKRLB", w: 2 });
  for (const [dx, dz] of [[-1.1, -0.5], [1.1, -0.5], [-1.1, 0.5], [1.1, 0.5]]) b.box(-0.6 + dx, 0, -1.6 + dz, 0.06, 0.85, 0.06, BLACK);
  b.box(-1.3, 0.9, -1.8, 0.5, 0.12, 0.45, BLACK, { w: 3 });
  b.box(-1.3, 1.25, -1.95, 0.5, 0.1, 0.45, [0.3, 0.3, 0.32], { w: 3 });
  b.box(-1.3, 0.9, -2.1, 0.08, 0.45, 0.08, [0.3, 0.3, 0.32], { w: 3 });
  const tee = (P) => {
    const u = P.u - 0.5, v = P.v;
    const body = Math.abs(u) < 0.3 && v < 0.82, sleeve = v > 0.58 && v < 0.85 && Math.abs(u) < 0.5 && Math.abs(u) - 0.3 < (v - 0.58) * 1.0;
    const neck = v > 0.78 && Math.abs(u) < 0.1 && (v - 0.78) * 1.4 > 0.1 - Math.abs(u);
    if (!(body || sleeve) || neck || v > 0.88) return null;
    return Math.hypot(u, v - 0.5) < 0.17 ? ACCENT : null;
  };
  const teeOn = (base) => (P) => { const t = tee(P); return t === null ? (teeMask(P) ? base : null) : t; };
  const teeMask = (P) => {
    const u = P.u - 0.5, v = P.v;
    const body = Math.abs(u) < 0.3 && v < 0.82, sleeve = v > 0.58 && v < 0.85 && Math.abs(u) < 0.5 && Math.abs(u) - 0.3 < (v - 0.58) * 1.0;
    const neck = v > 0.78 && Math.abs(u) < 0.1 && (v - 0.78) * 1.4 > 0.1 - Math.abs(u);
    return (body || sleeve) && !neck && v <= 0.88;
  };
  b.quad([-0.1, 0.905, -1.2], [0.9, 0, 0], [0, 0, -0.95], [0, 1, 0], teeOn([0.08, 0.08, 0.09]), { w: 6, acc: 1 });
  // rack of hanging tees across the back right
  b.cyl(4.5, 1.9, -3.6, 0.025, 4, STEEL, { axis: "x", w: 2 });
  for (const dx of [-2, 2]) b.box(4.5 + dx, 0, -3.6, 0.05, 1.92, 0.05, STEEL);
  for (let i = 0; i < 13; i++) {
    const x = 2.7 + i * 0.29, c = [[0.08, 0.08, 0.09], [0.9, 0.9, 0.88], [0.45, 0.46, 0.48], [0.55, 0.12, 0.1]][Math.floor(hash(i, 4) * 4)];
    b.quad([x - 0.36, 1.0, -3.6 + i * 0.02], [0.72, 0, 0], [0, 0.88, 0], [0, 0, 1], (P) => (teeMask(P) ? (i % 4 === 1 && Math.hypot(P.u - 0.5, P.v - 0.5) < 0.12 ? ACCENT : c) : null), { w: 2.5 });
  }
  // folded stacks and shipping boxes
  b.box(4.6, 0.82, 0.4, 2.2, 0.05, 1.0, [0.55, 0.42, 0.3], { faces: "TFKRLB", w: 1.5 });
  for (let i = 0; i < 6; i++) { const x = 3.8 + (i % 3) * 0.7, z = 0.15 + Math.floor(i / 3) * 0.5; let y = 0.87; for (let j = 0; j < 4 + (i % 3); j++) { b.box(x, y, z, 0.5, 0.05, 0.38, vary([[0.08, 0.08, 0.09], [0.9, 0.9, 0.88], [0.45, 0.46, 0.48]][(i + j) % 3], 0.05, hash(i, j)), { w: 2 }); y += 0.052; } }
  for (let i = 0; i < 7; i++) b.box(-5.6 + (i % 3) * 0.75, Math.floor(i / 3) * 0.5, 1.2 + (i % 2) * 0.2, 0.7, 0.5, 0.6, vary([0.64, 0.48, 0.32], 0.1, hash(i)), { w: 1.2 });
  // posters on the brick
  for (let i = 0; i < 4; i++) b.quad([X0 + 0.02, 1.5, -4.5 + i * 1.3], [0, 0, 1.0], [0, 1.3, 0], [1, 0, 0], (P) => (Math.hypot(P.u - 0.5, P.v - 0.55) < 0.3 ? (i % 2 ? ACCENT : [0.92, 0.9, 0.86]) : i % 2 ? [0.1, 0.1, 0.1] : [0.2, 0.25, 0.5]), { w: 1.5 });
  b.person(-2.1, -1.3, Math.PI * 0.3, [0.1, 0.1, 0.11], { reach: 1, w: 2 });
  for (const [x, z] of [[-3.4, -4], [-0.6, -1.6], [3.4, -2.6], [4.4, 0.4]]) {
    b.cyl(x, 3.2, z, 0.006, H - 3.2, BLACK);
    b.cone(x, 3.2, z, x, 2.9, z, 0.3, [0.15, 0.15, 0.16], { w: 2 });
    b.disc(x, 2.9, z, 0.28, [1, 0.82, 0.55], { emit: 1.3, w: 2 });
    b.light(x, 2.6, z, [1, 0.82, 0.58], 1.2, 2.6);
  }
  b.dust(0.02, -6, 6, 0.3, 3.8, -6, 5, [1, 0.9, 0.75]);
}

function restaurant(b) {
  const X0 = -7, X1 = 7, H = 3.6, Z0 = -6, Z1 = 7;
  b.sky = [0.28, 0.24, 0.22]; b.gnd = [0.1, 0.08, 0.07];
  const wall = (P) => (P.y < 1.2 ? tile(0.15, [0.88, 0.84, 0.74], [0.7, 0.66, 0.58])(P) : P.y < 1.26 ? [0.2, 0.2, 0.2] : [0.46, 0.13, 0.1]);
  b.shell(X0, X1, H, Z0, Z1, { floor: checker(0.4, [0.12, 0.12, 0.12], [0.82, 0.8, 0.76]), wall, ceil: [0.18, 0.15, 0.14] });
  // counter
  b.box(-0.6, 0, -3.6, 7.2, 1.0, 0.85, (P) => (fr(P.x / 0.12) < 0.1 ? [0.3, 0.2, 0.13] : [0.52, 0.36, 0.22]), { w: 1.4 });
  b.box(-0.6, 1.0, -3.6, 7.4, 0.05, 0.95, STEEL, { w: 1.6 });
  // menu boards: the two best sellers lit in orange
  for (let i = 0; i < 3; i++) {
    const x = -3.6 + i * 2.4;
    b.quad([x - 1.05, 2.0, Z0 + 0.03], [2.1, 0, 0], [0, 1.2, 0], [0, 0, 1], (P) => {
      const row = Math.floor((1 - P.v) * 5), col = P.u < 0.35;
      const hot = i === 1 && (row === 1 || row === 2);
      if (col) return Math.hypot(fr(P.u / 0.35) - 0.5, fr((1 - P.v) * 5) - 0.5) < 0.38 ? (hot ? ACCENT : [0.9, 0.6, 0.25]) : [0.08, 0.07, 0.07];
      return fr((1 - P.v) * 5) > 0.35 && fr((1 - P.v) * 5) < 0.55 && P.u < 0.9 - hash(row, i) * 0.3 ? (hot ? ACCENT : [0.92, 0.9, 0.85]) : [0.08, 0.07, 0.07];
    }, { emit: 1.1, w: 2.2, acc: i === 1 });
  }
  // pizza oven
  b.sphere(4.7, 0.9, -4.4, 1.15, brick, { half: "top", w: 1.5 });
  b.cyl(4.7, 0, -4.4, 1.15, 0.9, brick, { w: 1.2 });
  b.quad([4.25, 0.95, -3.26], [0.9, 0, 0], [0, 0.5, 0], [0, 0, 1], (P) => (Math.hypot(P.u - 0.5, P.v * 0.9) < 0.5 ? mix([1, 0.85, 0.3], [1, 0.35, 0.1], P.v) : null), { emit: 1.6, w: 4 });
  b.cyl(4.7, 2, -4.6, 0.2, 1.6, STEEL);
  b.light(4.7, 1.2, -2.8, [1, 0.55, 0.25], 1.8, 2.8);
  // pizzas on the pass: tandoori and paneer, the hero
  const pizza = (x, z, R, acc) => {
    b.cyl(x, 1.055, z, R, 0.03, [0.78, 0.55, 0.28], { w: 4 });
    b.disc(x, 1.086, z, R * 0.9, (P) => (hash(Math.floor(P.x * 30), Math.floor(P.z * 30)) > 0.7 ? (acc ? ACCENT : [0.65, 0.18, 0.1]) : hash(Math.floor(P.x * 60), Math.floor(P.z * 60)) > 0.75 ? [0.95, 0.92, 0.82] : [0.93, 0.72, 0.35]), { w: 5, acc });
  };
  pizza(-1.4, -3.5, 0.3, 1); pizza(-0.6, -3.45, 0.3, 1); pizza(0.4, -3.55, 0.27, 0);
  for (let i = 0; i < 6; i++) b.box(-3.2, 1.05 + i * 0.05, -3.5, 0.5, 0.045, 0.5, [0.86, 0.8, 0.68], { w: 2 });
  // tables
  for (const [x, z] of [[-4.2, 0.6], [-1.2, 1.4], [2, 0.6], [4.6, 1.8]]) {
    b.disc(x, 0.74, z, 0.45, [0.92, 0.9, 0.86], { w: 2 });
    b.cyl(x, 0.7, z, 0.45, 0.04, [0.2, 0.2, 0.2], { w: 2 });
    b.cyl(x, 0, z, 0.04, 0.7, BLACK);
    for (const a of [0.5, 3.6]) { const cx = x + Math.cos(a) * 0.65, cz = z + Math.sin(a) * 0.65; b.box(cx, 0.44, cz, 0.38, 0.05, 0.38, [0.5, 0.15, 0.1], { w: 1.5 }); b.cyl(cx, 0, cz, 0.025, 0.44, BLACK); }
    b.disc(x + 0.1, 0.75, z, 0.18, [0.85, 0.6, 0.3], { w: 3 });
  }
  b.person(-1.8, 1.2, Math.PI * 0.6, [0.2, 0.3, 0.5], { w: 1.5 });
  b.person(1.8, 0.0, -Math.PI * 0.3, [0.7, 0.65, 0.55], { w: 1.5 });
  b.person(0.6, -4.6, 0, [0.1, 0.1, 0.1], { w: 1.5, reach: 1 });
  for (const x of [-4, -1.2, 1.6]) {
    b.cyl(x, 2.7, -1, 0.006, H - 2.7, BLACK);
    b.sphere(x, 2.6, -1, 0.17, [1, 0.8, 0.5], { emit: 1.4, w: 2 });
    b.light(x, 2.4, -1, [1, 0.75, 0.45], 1.2, 2.6);
  }
  b.light(0, 3, -3.2, [1, 0.85, 0.65], 0.8, 3);
  b.dust(0.015, -6, 6, 0.3, 3.3, -5, 5, [1, 0.85, 0.65]);
}

function stage(b) {
  const X0 = -18, X1 = 18, H = 14, Z0 = -13, Z1 = 16;
  b.sky = [0.06, 0.05, 0.07]; b.gnd = [0.02, 0.02, 0.03];
  b.shell(X0, X1, H, Z0, Z1, { floor: [0.1, 0.1, 0.11], wall: [0.06, 0.06, 0.07], ceil: [0.04, 0.04, 0.05], wF: 0.08, wW: 0.06, wC: 0.02 });
  // stage deck and LED wall
  b.box(0, 0, -8, 16, 1.5, 6, [0.12, 0.12, 0.13], { w: 1 });
  b.quad([-8, 2.2, -10.9], [16, 0, 0], [0, 7, 0], [0, 0, 1], (P) => {
    const s = 0.5 + 0.5 * Math.sin(P.u * 9 - P.v * 4), g = fr(P.u * 160) < 0.6 && fr(P.v * 70) < 0.6 ? 1 : 0.25;
    return mul(mix([1, 0.31, 0.18], [0.95, 0.18, 0.42], s), g * (0.55 + 0.45 * P.v));
  }, { emit: 1.7, w: 3.2, acc: 1 });
  // truss
  for (const x of [-8.6, 8.6]) for (const dz of [-0.3, 0.3]) b.box(x, 0, -6 + dz, 0.08, 10, 0.08, [0.6, 0.62, 0.64], { w: 2 });
  b.box(0, 10, -6, 17.4, 0.5, 0.5, [0.5, 0.52, 0.55], { faces: "TFKB", w: 1.2 });
  for (const x of [-11, 11]) b.box(x, 0, -6.5, 2, 5, 1.6, [0.06, 0.06, 0.07], { w: 1 });
  // performer
  b.person(0.3, -6.4, 0, [0.95, 0.85, 0.6], { armsUp: 1, w: 4, scale: 1.05 });
  for (const x of [-0.3]) b.cyl(x, 1.5, -6.4, 0.012, 1.1, BLACK, { w: 2 });
  // beams
  for (let i = 0; i < 9; i++) {
    const x = -7.6 + i * 1.9, tx = x * 0.6 + Math.sin(i * 2.1) * 4, tz = 2 + Math.cos(i * 1.7) * 6;
    b.cone(x, 9.9, -6, tx, 0, tz, 1.3, i % 3 === 1 ? mul(ACCENT, 0.55) : [0.42, 0.4, 0.38], { emit: 1, fill: 1, w: 0.35, size: 0.3, acc: i % 3 === 1 });
    b.disc(x, 9.85, -6, 0.15, [1, 0.95, 0.85], { emit: 1.5, w: 3 });
  }
  b.light(0, 6, -9.5, [1, 0.45, 0.3], 3.2, 10);
  b.light(-7, 9, -6, [0.8, 0.7, 1], 1.4, 10);
  b.light(7, 9, -6, [1, 0.8, 0.6], 1.4, 10);
  b.light(0, 8, 4, [0.6, 0.55, 0.7], 0.6, 12);
  // crowd
  let n = 0;
  for (let z = -3.5; z < 12; z += 0.62) for (let x = -14; x < 14; x += 0.58) {
    n++;
    const px = x + (hash(n) - 0.5) * 0.4, pz = z + (hash(n, 1) - 0.5) * 0.4;
    if (Math.abs(px) < 1.2 && pz > 6) continue;
    const sc = 0.92 + hash(n, 3) * 0.16;
    b.box(px, 1.0 * sc, pz, 0.42 * sc, 0.5 * sc, 0.24 * sc, vary([0.14, 0.14, 0.16], 0.4, hash(n, 2)), { ry: (hash(n, 4) - 0.5) * 0.6, faces: "TKRLF", w: 0.9 });
    b.sphere(px, 1.62 * sc, pz, 0.12 * sc, vary([0.3, 0.22, 0.18], 0.3, hash(n, 5)), { w: 0.9 });
    if (hash(n, 6) > 0.86) b.cyl(px + 0.22, 1.4 * sc, pz, 0.045, 0.62, [0.3, 0.24, 0.2], { w: 0.9 });
    if (hash(n, 7) > 0.985) b.box(px + 0.22, 2.02 * sc, pz, 0.07, 0.13, 0.01, [0.8, 0.9, 1], { emit: 1.6, w: 3 });
  }
  b.dust(0.05, -14, 14, 0.5, 12, -10, 12, [0.9, 0.8, 0.75]);
}

// ---------- registry ----------
export const ROOMS = {
  studio:     { build: (b) => studio(b, false), cam: { pos: [2.4, 1.75, 5.2], look: [-1.2, 1.1, -2.4] }, bg: [0.1, 0.095, 0.09], fog: [6, 16] },
  lab:        { build: lab,        cam: { pos: [0.6, 1.7, 3.6], look: [0.6, 1.05, -3.4] }, bg: [0.06, 0.065, 0.075], fog: [5, 14] },
  factory:    { build: factory,    cam: { pos: [0.4, 2.6, 7.2], look: [0, 1.3, -10] }, bg: [0.05, 0.06, 0.065], fog: [10, 36] },
  bakery:     { build: bakery,     cam: { pos: [2.6, 2.4, 5.4], look: [-0.6, 0.9, -4] }, bg: [0.08, 0.08, 0.08], fog: [7, 20] },
  warehouse:  { build: warehouse,  cam: { pos: [0.6, 2.3, 7.4], look: [0, 2.2, -12] }, bg: [0.05, 0.05, 0.055], fog: [10, 38] },
  printshop:  { build: printshop,  cam: { pos: [2.2, 1.8, 4.8], look: [0.6, 1.1, -3] }, bg: [0.07, 0.06, 0.055], fog: [6, 15] },
  restaurant: { build: restaurant, cam: { pos: [-1.6, 1.65, 4.6], look: [0.3, 1.2, -3.4] }, bg: [0.08, 0.05, 0.04], fog: [6, 15] },
  stage:      { via: [[15.5, 2.2, 12.8]], build: stage,      cam: { pos: [0, 2.3, 13.5], look: [0, 3.8, -8] }, bg: [0.02, 0.018, 0.025], fog: [12, 34] },
  studioNight:{ build: (b) => studio(b, true), cam: { pos: [2.4, 1.7, 5.6], look: [1.2, 1.2, -5] }, bg: [0.03, 0.03, 0.045], fog: [6, 16] },
};

// packed for the GPU: positions as floats, colour and flags as bytes
// a room's footprint, without baking anything
export function roomBox(name) {
  const b = new Builder(1);
  ROOMS[name].build(b);
  return b.bounds;
}

export function bakeRoom(name, N, texScale = 1, seed = 7) {
  const b = new Builder(seed + name.length * 101);
  ROOMS[name].build(b);
  const d = b.bake(N);
  const surf = b.bakeSurfaces(texScale);
  const col = new Uint8Array(N * 3), flg = new Uint8Array(N * 3);
  for (let i = 0; i < N * 3; i++) col[i] = Math.max(0, Math.min(255, Math.round(d.col[i] * 255)));
  for (let i = 0; i < N; i++) {
    flg[i * 3] = d.flg[i * 3] ? 255 : 0;
    flg[i * 3 + 1] = d.flg[i * 3 + 1] ? 255 : 0;
    flg[i * 3 + 2] = Math.min(255, Math.round((d.flg[i * 3 + 2] / 0.1) * 255));
  }
  return { pos: d.pos, col, flg, surf, box: b.bounds };
}
