// =========================================================
// World: the rooms in a line, one behind the other. Each room's way out
// is a door in its far wall, and the next room is right behind it.
// Walls, floors and ceilings are solid, lit surfaces. Everything inside a
// room is made of points, and builds itself as you walk in.
//
// Scroll position is a number S: S = 2 means standing in room 2.
// Between two whole numbers the camera first lingers (so you can read),
// then walks to the far door, through it, and into the next room.
// =========================================================
import * as THREE from "three";
import { ROOMS, roomBox, bakeRoom } from "./rooms.js";

THREE.ColorManagement.enabled = false;

const DOOR = { w: 1.5, h: 2.5 };
const GAP = 2.4;            // corridor length between rooms
const EYE = 1.62;
const HOLD = 0.3;           // share of each step spent lingering in the room

// where each room is entered (front wall) and left (back wall), in room x.
// "out" are waypoints on the way to the far door, to walk around things.
const DOORS = {
  studio:      { entry: 2.4, exit: 3.7 },
  lab:         { entry: 0.6, exit: 5.1 },
  factory:     { entry: 0.4, exit: 0 },
  bakery:      { entry: 2.6, exit: 2.2 },
  warehouse:   { entry: 0.6, exit: 0, out: [[-1.0, 1.9, -8]] },
  printshop:   { entry: 2.2, exit: -0.6 },
  restaurant:  { entry: -1.6, exit: -5.8 },
  stage:       { entry: 0, exit: 14.5, out: [[0, 3.4, 4], [14.5, 3.0, -4]] },
  studioNight: { entry: 2.4, exit: 3.7 },
};

const VERT = /* glsl */ `
  attribute vec3 aCol; attribute vec3 aFlg; attribute vec4 aSeed;
  uniform float uBuild, uTime, uScale, uPush, uAspect;
  uniform vec2 uMouse, uFog;
  varying vec3 vCol; varying float vFog;
  void main() {
    float ph = aSeed.y * 6.2831;
    float b = smoothstep(aSeed.x * 0.55, aSeed.x * 0.55 + 0.45, uBuild);
    float u = 1.0 - b;
    vec3 p = position;
    // before it is built, every point is somewhere in the air of the room
    vec3 scatter = (aSeed.wzy - 0.5) * vec3(9.0, 5.0, 9.0) + vec3(0.0, 1.5, 0.0);
    p += scatter * u * u + vec3(sin(ph + uTime), cos(ph * 1.3 + uTime * 0.8), sin(ph * 2.0 + uTime * 0.6)) * u * 0.5;
    float dust = aFlg.y;
    p += vec3(sin(uTime * 0.15 + ph * 3.0), sin(uTime * 0.11 + ph * 5.0) * 0.6, cos(uTime * 0.13 + ph * 2.0)) * dust * 0.3;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vec4 c = projectionMatrix * mv;
    vec2 ndc = c.xy / c.w;
    vec2 dd = ndc - uMouse; dd.x *= uAspect;
    float f = smoothstep(0.2, 0.0, length(dd)) * uPush;
    ndc += normalize(dd + 1e-5) * f * 0.05 * vec2(1.0 / uAspect, 1.0);
    c.xy = ndc * c.w;
    gl_Position = c;

    float sz = aFlg.z * 0.1 * (0.85 + aSeed.z * 0.3) * (1.0 + u * 1.6);
    gl_PointSize = clamp(sz * uScale / -mv.z, 1.0, 6.0);
    vCol = aCol * (1.0 + f * 0.5) + u * 0.12;
    vFog = smoothstep(uFog.x, uFog.y, -mv.z);
  }`;
const FRAG = /* glsl */ `
  uniform vec3 uBg;
  varying vec3 vCol; varying float vFog;
  void main() {
    vec2 q = gl_PointCoord - 0.5;
    if (dot(q, q) > 0.25) discard;
    gl_FragColor = vec4(mix(vCol, uBg, vFog), 1.0);
  }`;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sm = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const smoother = (x) => { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };

export function createWorld(canvas, { order, reduced = false, onReady, onFrame }) {
  const phone = matchMedia("(max-width: 760px)").matches;
  const q = new URLSearchParams(location.search);
  const N = +q.get("n") || (phone ? 170000 : 480000);
  const texScale = phone ? 0.5 : 1;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x000000, 10, 60);
  const camera = new THREE.PerspectiveCamera(52, 1, 0.05, 300);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const shared = {
    uTime: { value: 0 }, uScale: { value: 1 }, uPush: { value: 0 }, uAspect: { value: 1 },
    uMouse: { value: new THREE.Vector2(9, 9) }, uFog: { value: new THREE.Vector2(10, 60) }, uBg: { value: new THREE.Vector3() },
  };

  // ---------- lay the rooms out in a line, each door opening onto the next ----------
  const R = order.map((name, i) => ({ name, i, box: roomBox(name), def: ROOMS[name], door: DOORS[name], group: new THREE.Group(), state: "empty", build: 0, building: false }));
  const last = R.length - 1;
  R.forEach((r, i) => {
    r.ox = 0; r.oz = 0;
    if (i > 0) {
      const a = R[i - 1];
      r.ox = a.ox + a.door.exit - r.door.entry;
      r.oz = a.oz + a.box.z0 - GAP - r.box.z1;
    }
    r.group.position.set(r.ox, 0, r.oz); r.group.visible = false;
    scene.add(r.group);
  });
  const G = (r, p) => new THREE.Vector3(p[0] + r.ox, p[1], p[2] + r.oz);

  // corridors, door frames, and a thin orange line around every way out
  const mat = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });
  const corridorWall = mat(0.12, 0.115, 0.11), corridorFloor = mat(0.07, 0.068, 0.065), strip = mat(1, 0.93, 0.84), frameMat = mat(0.05, 0.05, 0.05), accent = mat(1, 0.31, 0.18);
  const add = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); scene.add(o); return o; };
  for (let i = 0; i < last; i++) {
    const a = R[i], b = R[i + 1], x = a.ox + a.door.exit, za = a.oz + a.box.z0, zb = b.oz + b.box.z1, L = za - zb + 0.02, cz = (za + zb) / 2;
    add(DOOR.w, 0.02, L, corridorFloor, x, -0.01, cz);
    add(DOOR.w, 0.02, L, corridorWall, x, DOOR.h + 0.01, cz);
    add(0.02, DOOR.h, L, corridorWall, x - DOOR.w / 2, DOOR.h / 2, cz);
    add(0.02, DOOR.h, L, corridorWall, x + DOOR.w / 2, DOOR.h / 2, cz);
    add(0.06, 0.012, L * 0.85, strip, x, DOOR.h - 0.01, cz);
    for (const z of [za, zb]) {
      add(0.1, DOOR.h + 0.1, 0.14, frameMat, x - DOOR.w / 2 - 0.05, (DOOR.h + 0.1) / 2, z);
      add(0.1, DOOR.h + 0.1, 0.14, frameMat, x + DOOR.w / 2 + 0.05, (DOOR.h + 0.1) / 2, z);
      add(DOOR.w + 0.2, 0.1, 0.14, frameMat, x, DOOR.h + 0.05, z);
    }
    // the way out, outlined
    const t = 0.025, zf = za + 0.08;
    add(t, DOOR.h + 0.1, t, accent, x - DOOR.w / 2 - 0.11, (DOOR.h + 0.1) / 2, zf);
    add(t, DOOR.h + 0.1, t, accent, x + DOOR.w / 2 + 0.11, (DOOR.h + 0.1) / 2, zf);
    add(DOOR.w + 0.245, t, t, accent, x, DOOR.h + 0.11, zf);
  }

  // ---------- turning baked data into a room ----------
  function quadGeo(o, u, v, a0, a1, b0, b1) {
    const pos = [], uv = [];
    const pt = (a, b) => { pos.push(o[0] + a * u[0] + b * v[0], o[1] + a * u[1] + b * v[1], o[2] + a * u[2] + b * v[2]); uv.push(a, b); };
    pt(a0, b0); pt(a1, b0); pt(a1, b1); pt(a0, b0); pt(a1, b1); pt(a0, b1);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    return g;
  }
  function addRoom(r, d) {
    for (const s of d.surf) {
      const tex = new THREE.DataTexture(s.data, s.tw, s.th, THREE.RGBAFormat);
      tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = maxAniso; tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
      const m = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
      // cut the doorways: out through the back wall, in through the front
      const hole = s.key === "back" && r.i < last ? r.door.exit : s.key === "front" && r.i > 0 ? r.door.entry : null;
      const pieces = [];
      if (hole !== null) {
        const wd = r.box.x1 - r.box.x0, a0 = (hole - DOOR.w / 2 - r.box.x0) / wd, a1 = (hole + DOOR.w / 2 - r.box.x0) / wd, b1 = DOOR.h / r.box.h;
        pieces.push([0, a0, 0, 1], [a1, 1, 0, 1], [a0, a1, b1, 1]);
      } else pieces.push([0, 1, 0, 1]);
      for (const [a0, a1, b0, b1] of pieces) r.group.add(new THREE.Mesh(quadGeo(s.o, s.u, s.v, a0, a1, b0, b1), m));
      (r.textures ||= []).push(tex, m);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(d.pos, 3));
    g.setAttribute("aCol", new THREE.BufferAttribute(d.col, 3, true));
    g.setAttribute("aFlg", new THREE.BufferAttribute(d.flg, 3, true));
    const seed = new Uint8Array((d.pos.length / 3) * 4);
    for (let i = 0; i < seed.length; i++) seed[i] = (Math.random() * 256) | 0;
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4, true));
    const pm = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...shared, uBuild: { value: r.build } } });
    const pts = new THREE.Points(g, pm);
    pts.frustumCulled = false;
    r.group.add(pts);
    r.points = pts;
    r.state = "ready";
  }
  function dropRoom(r) {
    r.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material?.dispose) o.material.dispose(); });
    r.group.clear();
    (r.textures || []).forEach((t) => t.dispose()); r.textures = [];
    r.points = null; r.state = "empty"; r.build = 0; r.building = false;
  }

  // ---------- baking happens in a worker, a couple of rooms ahead ----------
  let worker = null;
  function want(i) {
    const r = R[i]; if (!r || r.state !== "empty") return;
    r.state = "baking";
    if (worker) worker.postMessage({ name: r.name, N, texScale });
    else setTimeout(() => addRoom(r, bakeRoom(r.name, N, texScale)), 0);
  }
  try {
    worker = new Worker(new URL("./bake-worker.js", import.meta.url), { type: "module" });
    worker.onmessage = (e) => { const r = R.find((x) => x.name === e.data.name && x.state === "baking"); if (r) addRoom(r, e.data); };
    worker.onerror = () => { worker = null; R.forEach((r) => { if (r.state === "baking") { r.state = "empty"; want(r.i); } }); };
  } catch { worker = null; }

  // ---------- size and pointer ----------
  let W = 1, H = 1, segs = [];
  function resize() {
    W = innerWidth; H = innerHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.fov = W / H < 0.8 ? 68 : 52; camera.updateProjectionMatrix();
    shared.uScale.value = (H * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360));
    shared.uAspect.value = W / H;
    segs = [];
  }
  addEventListener("resize", resize); resize();
  const m = { x: 0, y: 0, sx: 0, sy: 0, on: 0 };
  addEventListener("pointermove", (e) => { m.x = (e.clientX / W) * 2 - 1; m.y = -(e.clientY / H) * 2 + 1; m.on = e.pointerType === "mouse" ? 1 : 0; shared.uMouse.value.set(m.x, m.y); }, { passive: true });
  document.addEventListener("pointerleave", () => (m.on = 0));

  // ---------- where you stand in each room, and the walk to the next ----------
  function view(r) {
    const c = r.def.cam, p = G(r, c.pos), l = G(r, c.look);
    if (W / H < 0.8) { p.z = Math.min(p.z + 1.2, r.oz + r.box.z1 - 0.45); l.y -= 0.3; }
    return { p, l };
  }
  function seg(i) {
    if (segs[i]) return segs[i];
    const A = R[i], B = R[i + 1], va = view(A), vb = view(B), x = A.ox + A.door.exit;
    const za = A.oz + A.box.z0, zb = B.oz + B.box.z1;
    const pts = [va.p.clone(), ...(A.door.out || []).map((v) => G(A, v))];
    pts.push(new THREE.Vector3(x, EYE, za + 1.6), new THREE.Vector3(x, EYE, za + 0.2), new THREE.Vector3(x, EYE, zb - 0.2));
    if (vb.p.z < zb - 1.5) pts.push(new THREE.Vector3(x, EYE, zb - 1.0));
    pts.push(vb.p.clone());
    const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal", 0.5);
    curve.arcLengthDivisions = 400;
    const len = curve.getLength();
    return (segs[i] = { curve, len, dur: clamp(len / 4.6, 3, 7), la: va.l, lb: vb.l });
  }
  const K0 = 0.03; // how far the camera creeps toward the door while you read
  const ahead = new THREE.Vector3();
  function place(S, out) {
    if (S < 0) { // the opening glide
      const v = view(R[0]), k = sm(-S / 0.3);
      out.pos.copy(v.p); out.pos.x += 0.3 * k; out.pos.y += 0.25 * k; out.pos.z += 1.3 * k; out.look.copy(v.l);
      out.a = 0; out.b = 0; out.t = 0; return;
    }
    const i = Math.min(Math.floor(S), last), u = S - i;
    if (i >= last) { const v = view(R[last]); out.pos.copy(v.p); out.look.copy(v.l); out.a = out.b = last; out.t = 0; return; }
    const sg = seg(i);
    const walk = clamp((u - HOLD) / (1 - HOLD), 0, 1);
    const k = u <= HOLD ? K0 * sm(u / HOLD) : K0 + (1 - K0) * smoother(walk);
    sg.curve.getPointAt(clamp(k, 0, 1), out.pos);
    sg.curve.getPointAt(clamp(k + 0.06, 0, 1), ahead);
    ahead.y -= 0.08;
    out.look.copy(sg.la).lerp(ahead, sm(walk / 0.22)).lerp(sg.lb, sm((walk - 0.72) / 0.28));
    out.a = i; out.b = i + 1; out.t = sm((walk - 0.35) / 0.35);
  }

  // ---------- scroll position, with a soft limit on walking speed ----------
  let S = -0.3, T = -0.3, vel = 0, started = false, snapAt = 0, snapDir = 1, rush = 1;
  const readyUpTo = () => { let j = clamp(Math.floor(S), 0, last); while (j < last && R[j + 1].state === "ready") j++; return j; };
  function capT(t) {
    if (!started) return -0.3;
    return clamp(t, 0, Math.min(last, readyUpTo() + HOLD * 0.6));
  }
  function nudge(d) {
    if (!started) return;
    T = clamp(T + d, Math.ceil(S - 1e-3) - 1, Math.floor(S + 1e-3) + 1);
    T = capT(T); rush = 1;
    snapAt = performance.now() + 220; snapDir = Math.sign(d) || snapDir;
  }
  function snap() {
    const base = Math.floor(T), u = T - base;
    if (u < 1e-3) return;
    T = capT(snapDir > 0 ? (u > 0.14 ? base + 1 : base) : (u < 0.86 ? base : base + 1));
  }
  function go(i) {
    if (!started) return;
    i = clamp(Math.round(i), 0, last);
    rush = Math.abs(i - S) > 1.2 ? 2.6 : 1;
    T = capT(i); snapAt = 0; snapDir = Math.sign(i - S) || 1;
  }

  // ---------- frame ----------
  const clock = new THREE.Clock(), bg = new THREE.Color(), cur = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
  const doorV = new THREE.Vector3();
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05), time = clock.elapsedTime, now = performance.now();
    shared.uTime.value = reduced ? 0 : time;
    m.sx += (m.x * m.on - m.sx) * 0.04; m.sy += (m.y * m.on - m.sy) * 0.04;
    shared.uPush.value += (m.on - shared.uPush.value) * 0.06;

    if (!started && R[0].state === "ready") {
      started = true; R[0].building = true; T = 0;
      onReady?.();
    }
    if (snapAt && now > snapAt) { snapAt = 0; snap(); }
    T = capT(T);

    // move S toward T, never faster than a calm walk
    const i0 = clamp(Math.floor(S), 0, last - 1), u0 = S - Math.floor(S);
    const vmax = (reduced ? 4 : 1) * rush * (S < 0 ? 0.22 : u0 < HOLD - 0.02 || S >= last ? 0.7 : (1 - HOLD) / seg(i0).dur);
    const desired = clamp((T - S) * 3, -vmax, vmax);
    vel += (desired - vel) * (1 - Math.exp(-dt * 5));
    S += vel * dt;
    if (Math.abs(T - S) < 2e-4 && Math.abs(vel) < 0.01) { S = T; vel = 0; rush = 1; }

    // bake ahead, build what you walk into, let go of what is far behind
    const at = clamp(Math.floor(S), 0, last);
    if (started) for (let j = at - 1; j <= at + 3; j++) want(j);
    R.forEach((r) => {
      if (r.state === "ready" && Math.abs(r.i - at) > 3) dropRoom(r);
      if (r.points && (r.i <= at || S > r.i - 1 + HOLD * 0.5)) r.building = true;
      if (r.building && r.points && r.build < 1) { r.build = Math.min(1, r.build + dt / (reduced ? 0.01 : 3.2)); r.points.material.uniforms.uBuild.value = r.build; }
      r.group.visible = r.state === "ready" && r.i >= at - 1 && r.i <= at + 2;
    });

    place(S, cur);
    // fog and background follow the room you are in
    const A = R[cur.a], B = R[cur.b], t = cur.t;
    const ca = A.def.bg, cb = B.def.bg;
    bg.setRGB(ca[0] + (cb[0] - ca[0]) * t, ca[1] + (cb[1] - ca[1]) * t, ca[2] + (cb[2] - ca[2]) * t);
    const fa = A.def.fog, fb = B.def.fog;
    const near = (fa[0] + (fb[0] - fa[0]) * t) * 1.6, far = (fa[1] + (fb[1] - fa[1]) * t) * 2.2;
    scene.fog.color.copy(bg); scene.fog.near = near; scene.fog.far = far;
    shared.uFog.value.set(near, far); shared.uBg.value.set(bg.r, bg.g, bg.b);
    renderer.setClearColor(bg);

    camera.position.copy(cur.pos);
    camera.position.x += m.sx * 0.22; camera.position.y += m.sy * 0.1;
    if (!reduced) { camera.position.y += Math.sin(time * 0.5) * 0.01; cur.look.x += Math.sin(time * 0.13) * 0.12; }
    camera.lookAt(cur.look);
    renderer.render(scene, camera);

    // where the way out is on screen, for the label that sits on it
    let door = null;
    if (started && at < last && S >= 0) {
      const r = R[at];
      doorV.set(r.ox + r.door.exit, DOOR.h + 0.3, r.oz + r.box.z0).project(camera);
      if (doorV.z < 1 && Math.abs(doorV.x) < 0.9 && Math.abs(doorV.y) < 0.9) door = { x: (doorV.x * 0.5 + 0.5) * W, y: (-doorV.y * 0.5 + 0.5) * H };
    }
    onFrame?.({ S, T, door, started });
    requestAnimationFrame(frame);
  }
  if (q.has("debug")) window.__w = { R, get S() { return S; }, get T() { return T; } };
  want(0);
  frame();

  return { nudge, go, get S() { return S; }, get T() { return T; }, count: R.length, HOLD };
}
