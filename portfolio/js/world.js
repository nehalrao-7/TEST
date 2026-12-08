// =========================================================
// World: the rooms, side by side, joined by doorways.
// Walls, floors and ceilings are solid, lit surfaces.
// Everything inside is made of points, and builds itself as you walk in.
// =========================================================
import * as THREE from "three";
import { ROOMS, roomBox, bakeRoom } from "./rooms.js";

THREE.ColorManagement.enabled = false;

const DOOR = { z: 5.5, w: 2.2, h: 2.6 };
const GAP = 1.8;            // corridor length between rooms
const EYE = 1.62;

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

const sm = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const smoother = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };

export function createWorld(canvas, { order, reduced = false, onReady, onArrive, onLeave }) {
  const phone = matchMedia("(max-width: 760px)").matches;
  const q = new URLSearchParams(location.search);
  const N = +q.get("n") || (phone ? 160000 : 480000);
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

  // ---------- lay the rooms out side by side, doors facing ----------
  const R = order.map((name, i) => ({ name, i, box: roomBox(name), def: ROOMS[name], group: new THREE.Group(), state: "empty", build: 0, building: false }));
  let x = 0;
  R.forEach((r, i) => {
    if (i > 0) x += R[i - 1].box.x1 + GAP - r.box.x0;
    r.ox = x; r.group.position.x = x; r.group.visible = false;
    scene.add(r.group);
  });
  const G = (r, p) => new THREE.Vector3(p[0] + r.ox, p[1], p[2]);

  // corridors and door frames are plain and quiet
  const corridorMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.11, 0.105, 0.1) });
  const corridorFloor = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.07, 0.068, 0.065) });
  const stripMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.95, 0.9, 0.82) });
  const frameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.05, 0.05) });
  for (let i = 0; i < R.length - 1; i++) {
    const a = R[i], b = R[i + 1], xa = a.ox + a.box.x1, xb = b.ox + b.box.x0, cx = (xa + xb) / 2, L = xb - xa + 0.02;
    const box = (w, h, d, mat, px, py, pz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(px, py, pz); scene.add(m); };
    box(L, 0.02, DOOR.w, corridorFloor, cx, -0.01, DOOR.z);
    box(L, 0.02, DOOR.w, corridorMat, cx, DOOR.h + 0.01, DOOR.z);
    box(L, DOOR.h, 0.02, corridorMat, cx, DOOR.h / 2, DOOR.z - DOOR.w / 2);
    box(L, DOOR.h, 0.02, corridorMat, cx, DOOR.h / 2, DOOR.z + DOOR.w / 2);
    box(L * 0.8, 0.012, 0.08, stripMat, cx, DOOR.h - 0.01, DOOR.z);
    for (const fx of [xa, xb]) {
      box(0.14, DOOR.h + 0.12, 0.1, frameMat, fx, (DOOR.h + 0.12) / 2, DOOR.z - DOOR.w / 2 - 0.05);
      box(0.14, DOOR.h + 0.12, 0.1, frameMat, fx, (DOOR.h + 0.12) / 2, DOOR.z + DOOR.w / 2 + 0.05);
      box(0.14, 0.12, DOOR.w + 0.2, frameMat, fx, DOOR.h + 0.06, DOOR.z);
    }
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
    // solid surfaces
    for (const s of d.surf) {
      const tex = new THREE.DataTexture(s.data, s.tw, s.th, THREE.RGBAFormat);
      tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = maxAniso; tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
      const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
      const pieces = [];
      const doorL = s.key === "left" && r.i > 0, doorR = s.key === "right" && r.i < R.length - 1;
      if (doorL || doorR) {
        const len = r.box.z1 - r.box.z0, a0 = (DOOR.z - DOOR.w / 2 - r.box.z0) / len, a1 = (DOOR.z + DOOR.w / 2 - r.box.z0) / len, b1 = DOOR.h / r.box.h;
        pieces.push([0, a0, 0, 1], [a1, 1, 0, 1], [a0, a1, b1, 1]);
      } else pieces.push([0, 1, 0, 1]);
      for (const [a0, a1, b0, b1] of pieces) r.group.add(new THREE.Mesh(quadGeo(s.o, s.u, s.v, a0, a1, b0, b1), mat));
      (r.textures ||= []).push(tex, mat);
    }
    // the objects, in points
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(d.pos, 3));
    g.setAttribute("aCol", new THREE.BufferAttribute(d.col, 3, true));
    g.setAttribute("aFlg", new THREE.BufferAttribute(d.flg, 3, true));
    const seed = new Uint8Array((d.pos.length / 3) * 4);
    for (let i = 0; i < seed.length; i++) seed[i] = (Math.random() * 256) | 0;
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4, true));
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...shared, uBuild: { value: r.build } } });
    const pts = new THREE.Points(g, mat);
    pts.frustumCulled = false;
    r.group.add(pts);
    r.points = pts;
    r.state = "ready";
  }
  function dropRoom(r) {
    r.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    r.group.clear();
    (r.textures || []).forEach((t) => t.dispose()); r.textures = [];
    r.points = null; r.state = "empty"; r.build = 0;
  }

  // ---------- baking happens in a worker, a couple of rooms ahead ----------
  let worker = null;
  try {
    worker = new Worker(new URL("./bake-worker.js", import.meta.url), { type: "module" });
    worker.onmessage = (e) => { const r = R.find((x) => x.name === e.data.name && x.state === "baking"); if (r) addRoom(r, e.data); };
    worker.onerror = () => { worker = null; };
  } catch { worker = null; }
  function want(i) {
    const r = R[i]; if (!r || r.state !== "empty") return;
    r.state = "baking";
    if (worker) worker.postMessage({ name: r.name, N, texScale });
    else setTimeout(() => addRoom(r, bakeRoom(r.name, N, texScale)), 0);
  }

  // ---------- size and pointer ----------
  let W = 1, H = 1;
  function resize() {
    W = innerWidth; H = innerHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.fov = W / H < 0.8 ? 70 : 52; camera.updateProjectionMatrix();
    shared.uScale.value = (H * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360));
    shared.uAspect.value = W / H;
  }
  addEventListener("resize", resize); resize();
  const m = { x: 0, y: 0, sx: 0, sy: 0, on: 0 };
  addEventListener("pointermove", (e) => { m.x = (e.clientX / W) * 2 - 1; m.y = -(e.clientY / H) * 2 + 1; m.on = e.pointerType === "mouse" ? 1 : 0; shared.uMouse.value.set(m.x, m.y); }, { passive: true });
  document.addEventListener("pointerleave", () => (m.on = 0));

  // ---------- where the camera stands in each room ----------
  function view(r) {
    const c = r.def.cam, p = G(r, c.pos), l = G(r, c.look);
    if (W / H < 0.8) { p.z = Math.min(p.z + 1.2, r.box.z1 - 0.45); l.y -= 0.9; }
    return { p, l };
  }
  function doorPoint(r, side, inset) { const xx = side > 0 ? r.box.x1 - inset : r.box.x0 + inset; return new THREE.Vector3(r.ox + xx, EYE, DOOR.z); }
  function viaPoints(r, side) { return (r.def.via || []).map((v) => G(r, [v[0] * side, v[1], v[2]])); }

  // ---------- the walk ----------
  let at = 0, target = 0, leg = null, dwell = 0, started = false;
  const look = new THREE.Vector3(), pos = new THREE.Vector3();
  function startLeg(a, b, quick) {
    const A = R[a], B = R[b], side = b > a ? 1 : -1;
    const va = view(A), vb = view(B);
    const pts = [pos.clone(), ...viaPoints(A, side), doorPoint(A, side, 1.6), doorPoint(A, side, -0.4), doorPoint(B, -side, -0.4), doorPoint(B, -side, 1.6), ...viaPoints(B, -side).reverse(), vb.p];
    leg = { a, b, curve: new THREE.CatmullRomCurve3(pts, false, "centripetal", 0.5), t: 0, dur: reduced ? 1.2 : quick ? 3.2 : 5.2, la: look.clone(), lb: vb.l };
    want(b); want(b + side); want(b + 2 * side);
    B.group.visible = true;
    onLeave?.(a, b);
  }
  function go(i) {
    i = Math.max(0, Math.min(R.length - 1, i));
    target = i;
    if (!leg && i !== at && R[at].state === "ready") startLeg(at, at + Math.sign(i - at), Math.abs(i - at) > 1);
  }

  const clock = new THREE.Clock(), bg = new THREE.Color(), tmp = new THREE.Vector3();
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05), time = clock.elapsedTime;
    shared.uTime.value = reduced ? 0 : time;
    m.sx += (m.x * m.on - m.sx) * 0.04; m.sy += (m.y * m.on - m.sy) * 0.04;
    shared.uPush.value += (m.on - shared.uPush.value) * 0.06;

    if (!started && R[0].state === "ready") {
      started = true; R[0].group.visible = true; R[0].building = true;
      const v = view(R[0]); pos.copy(v.p).add(new THREE.Vector3(0.6, 0.3, 2.2)); look.copy(v.l);
      onReady?.();
      setTimeout(() => onArrive?.(0), reduced ? 0 : 1600);
      want(1); want(2);
    }

    let fogA = R[at], fogB = R[at], fogT = 0;
    if (leg) {
      // wait at the door if the next room is still being baked
      const B = R[leg.b];
      const canGo = B.state === "ready" || leg.t < 0.4;
      if (canGo) leg.t = Math.min(1, leg.t + dt / leg.dur);
      const e = Math.min(1, Math.max(0, smoother(leg.t)));
      leg.curve.getPointAt(e, pos);
      const ahead = leg.curve.getPointAt(Math.min(1, e + 0.07), tmp).clone(); ahead.y = EYE - 0.05;
      const w1 = sm(e / 0.18), w2 = sm((e - 0.72) / 0.28);
      look.copy(leg.la).lerp(ahead, w1).lerp(leg.lb, w2);
      if (e > 0.42 && B.state === "ready") B.building = true;
      fogA = R[leg.a]; fogB = B; fogT = sm((e - 0.35) / 0.3);
      if (leg.t >= 1) {
        const prev = leg.a; at = leg.b; leg = null; dwell = 0;
        R.forEach((r) => { if (Math.abs(r.i - at) > 2 && r.state === "ready") dropRoom(r); });
        if (target !== at) startLeg(at, at + Math.sign(target - at), Math.abs(target - at) > 1);
        else onArrive?.(at, prev);
      }
    } else if (started) {
      // stand in the room, drift in very slowly while reading
      dwell = Math.min(1, dwell + dt / 30);
      const v = view(R[at]);
      tmp.copy(v.p).lerp(v.l, 0.07 * sm(dwell));
      pos.lerp(tmp, 1 - Math.pow(0.02, dt));
      look.lerp(v.l, 1 - Math.pow(0.02, dt));
    }

    // build animation
    R.forEach((r) => {
      if (r.building && r.points) { r.build = Math.min(1, r.build + dt / (reduced ? 0.01 : 3.4)); r.points.material.uniforms.uBuild.value = r.build; }
      r.group.visible = r.state === "ready" && (r.i === at || (leg && (r.i === leg.a || r.i === leg.b)) || Math.abs(r.i - at) === 1);
    });

    // fog and background follow the room you are in
    const ca = fogA.def.bg, cb = fogB.def.bg;
    bg.setRGB(ca[0] + (cb[0] - ca[0]) * fogT, ca[1] + (cb[1] - ca[1]) * fogT, ca[2] + (cb[2] - ca[2]) * fogT);
    const fa = fogA.def.fog, fb = fogB.def.fog;
    const near = (fa[0] + (fb[0] - fa[0]) * fogT) * 1.6, far = (fa[1] + (fb[1] - fa[1]) * fogT) * 2.2;
    scene.fog.color.copy(bg); scene.fog.near = near; scene.fog.far = far;
    shared.uFog.value.set(near, far); shared.uBg.value.set(bg.r, bg.g, bg.b);
    renderer.setClearColor(bg);

    camera.position.copy(pos);
    camera.position.x += m.sx * 0.25; camera.position.y += m.sy * 0.12;
    if (!reduced) camera.position.y += Math.sin(time * 0.5) * 0.012;
    camera.lookAt(look);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  if (q.has('debug')) window.__w = { R, get leg() { return leg; }, pos, look };
  want(0);
  frame();

  return {
    go, next: () => go(target + 1), prev: () => go(target - 1),
    get index() { return target; }, get moving() { return !!leg; }, count: R.length,
  };
}
