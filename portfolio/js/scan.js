// =========================================================
// Scan: one cloud of points that rebuilds itself room by room.
// =========================================================
import * as THREE from "three";
import { ROOMS, bakeRoom, ACCENT } from "./rooms.js";



const VERT = /* glsl */ `
  attribute vec3 aPosA; attribute vec3 aPosB;
  attribute vec3 aColA; attribute vec3 aColB;
  attribute vec3 aFlgA; attribute vec3 aFlgB;
  attribute vec4 aSeed;
  uniform float uT, uTime, uScale, uPush, uAspect;
  uniform vec2 uMouse;
  uniform vec2 uFog;
  uniform vec3 uAccent;
  varying vec3 vCol; varying float vFog;
  void main() {
    float d = aSeed.x;
    float t = smoothstep(d * 0.45, d * 0.45 + 0.55, uT);
    float mid = t * (1.0 - t) * 4.0;
    vec3 p = mix(aPosA, aPosB, t);
    // the storm between rooms
    float ph = aSeed.y * 6.2831;
    vec3 sw = vec3(sin(ph + uTime * 0.6 + p.y * 0.7), cos(ph * 1.7 + uTime * 0.45 + p.x * 0.3), sin(ph * 2.3 + uTime * 0.5 + p.z * 0.2));
    p += sw * mid * (0.8 + aSeed.z * 2.2);
    p.y += mid * (aSeed.w - 0.3) * 2.0;
    // dust drifts, everything breathes a little
    float dust = mix(aFlgA.y, aFlgB.y, t);
    p += vec3(sin(uTime * 0.15 + ph * 3.0), sin(uTime * 0.11 + ph * 5.0) * 0.6, cos(uTime * 0.13 + ph * 2.0)) * dust * 0.35;
    p += sw * 0.0025;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vec4 c = projectionMatrix * mv;
    // pointer pushes the scan aside
    vec2 ndc = c.xy / c.w;
    vec2 dd = ndc - uMouse; dd.x *= uAspect;
    float r = length(dd);
    float f = smoothstep(0.22, 0.0, r) * uPush;
    ndc += normalize(dd + 1e-5) * f * 0.06 * vec2(1.0 / uAspect, 1.0);
    c.xy = ndc * c.w;
    gl_Position = c;

    float acc = mix(aFlgA.x, aFlgB.x, t);
    float dsz = mix(aFlgA.z, aFlgB.z, t) * 0.1 * (0.85 + aSeed.z * 0.3) * (1.0 + acc * 0.1 + mid * 0.6);
    gl_PointSize = clamp(dsz * uScale / -mv.z, 1.0, 8.0);

    vec3 col = mix(aColA, aColB, t);
    col = mix(col, uAccent, acc * (0.08 + 0.08 * sin(uTime * 2.0 + ph)));
    col += mid * 0.08;
    col *= (1.0 - dust * 0.2) + f * 0.6;
    vCol = col;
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

export function createScan(canvas, { reduced = false, rooms, count, onReady } = {}) {
  let ready = false;
  const phone = matchMedia("(max-width: 760px)").matches;
  const q = new URLSearchParams(location.search);
  const N = +q.get("n") || count || (phone ? 220000 : 650000);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 200);

  // ---------- rooms are baked off the main thread, a few kept at a time ----------
  const cache = new Map(), pending = new Set();
  let worker = null;
  try {
    worker = new Worker(new URL("./bake-worker.js", import.meta.url), { type: "module" });
    worker.onmessage = (e) => { const { name, pos, col, flg } = e.data; pending.delete(name); cache.set(name, { pos, col, flg, used: performance.now() }); };
    worker.onerror = () => { worker = null; };
  } catch { worker = null; }
  function want(name) {
    if (!name || cache.has(name) || pending.has(name)) return;
    if (worker) { pending.add(name); worker.postMessage({ name, N }); }
    else cache.set(name, { ...bakeRoom(name, N), used: performance.now() });
  }
  function prune(keep) {
    if (cache.size <= 5) return;
    [...cache.entries()].filter(([n]) => !keep.includes(n)).sort((a, b) => a[1].used - b[1].used)
      .slice(0, cache.size - 5).forEach(([n]) => cache.delete(n));
  }

  const geo = new THREE.BufferGeometry();
  const attr = (name, size, bytes) => {
    const a = new THREE.BufferAttribute(bytes ? new Uint8Array(N * size) : new Float32Array(N * size), size, !!bytes);
    a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a;
  };
  const A = { pos: attr("aPosA", 3), col: attr("aColA", 3, 1), flg: attr("aFlgA", 3, 1) };
  const B = { pos: attr("aPosB", 3), col: attr("aColB", 3, 1), flg: attr("aFlgB", 3, 1) };
  geo.setAttribute("position", A.pos);
  const seed = new Uint8Array(N * 4);
  for (let i = 0; i < seed.length; i++) seed[i] = (Math.random() * 256) | 0;
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4, true));

  const uni = {
    uT: { value: 0 }, uTime: { value: 0 }, uScale: { value: 1 },
    uPush: { value: 0 }, uAspect: { value: 1 }, uMouse: { value: new THREE.Vector2(9, 9) },
    uFog: { value: new THREE.Vector2(6, 16) }, uBg: { value: new THREE.Color() }, uAccent: { value: new THREE.Color(...ACCENT) },
  };
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: uni });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);

  let pa = null, pb = null;
  function load(slot, name) {
    const d = cache.get(name);
    if (!d) { want(name); return false; }
    d.used = performance.now();
    slot.pos.array.set(d.pos); slot.col.array.set(d.col); slot.flg.array.set(d.flg);
    slot.pos.needsUpdate = slot.col.needsUpdate = slot.flg.needsUpdate = true;
    return true;
  }

  // ---------- size ----------
  let W = 1, H = 1;
  function resize() {
    W = innerWidth; H = innerHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.fov = W / H < 0.8 ? 66 : 50;
    camera.updateProjectionMatrix();
    uni.uScale.value = (H * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360));
    uni.uAspect.value = W / H;
  }
  addEventListener("resize", resize); resize();

  // ---------- pointer ----------
  const m = { x: 0, y: 0, sx: 0, sy: 0, on: 0 };
  addEventListener("pointermove", (e) => { m.x = (e.clientX / W) * 2 - 1; m.y = -(e.clientY / H) * 2 + 1; m.on = 1; uni.uMouse.value.set(m.x, m.y); }, { passive: true });
  document.addEventListener("pointerleave", () => (m.on = 0));

  // ---------- state from the story ----------
  const st = { a: rooms[0], b: rooms[0], t: 0, f: 0 };
  const cur = { t: 0, f: 0 };
  const tmp = { p: new THREE.Vector3(), l: new THREE.Vector3(), p2: new THREE.Vector3(), l2: new THREE.Vector3() };
  const bg = new THREE.Color();

  function camFor(name, f, outP, outL) {
    const c = ROOMS[name].cam;
    outP.set(...c.pos); outL.set(...c.look);
    // slow dolly into the room while you read
    outP.lerp(outL, 0.12 * f);
    if (W / H < 0.8) { outP.z += 1.1; outP.y += 0.2; outL.y -= 1.1; }
  }

  const clock = new THREE.Clock();
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05), time = clock.elapsedTime;
    const k = reduced ? 1 : 1 - Math.pow(0.0015, dt);
    cur.t += (st.t - cur.t) * k; cur.f += (st.f - cur.f) * k;
    m.sx += (m.x * m.on - m.sx) * 0.04; m.sy += (m.y * m.on - m.sy) * 0.04;
    uni.uPush.value += (m.on - uni.uPush.value) * 0.08;

    if (pa !== st.a && load(A, st.a)) { pa = st.a; if (!ready) { ready = true; onReady?.(); } }
    if (pb !== st.b && load(B, st.b)) pb = st.b;
    // look ahead: the rooms either side are baked before you get there
    const i = rooms.indexOf(st.a);
    [rooms[i], rooms[i + 1], rooms[i + 2], rooms[i - 1]].forEach(want);
    prune([pa, pb, rooms[i], rooms[i + 1], rooms[i + 2], rooms[i - 1]]);

    // until the next room is baked, hold this one
    const t = pb === st.b ? cur.t : 0;
    uni.uT.value = t; uni.uTime.value = reduced ? 0 : time;
    // camera: from room A's view to room B's view, with the pointer as a gentle hand
    camFor(st.a, cur.f, tmp.p, tmp.l);
    camFor(st.b, 0, tmp.p2, tmp.l2);
    const ct = t * t * (3 - 2 * t);
    tmp.p.lerp(tmp.p2, ct); tmp.l.lerp(tmp.l2, ct);
    tmp.p.x += m.sx * 0.35; tmp.p.y += m.sy * 0.18;
    if (!reduced) { tmp.p.y += Math.sin(time * 0.4) * 0.03; tmp.p.x += Math.sin(time * 0.27) * 0.04; }
    camera.position.copy(tmp.p); camera.lookAt(tmp.l);

    const ra = ROOMS[st.a], rb = ROOMS[st.b];
    bg.setRGB(ra.bg[0] + (rb.bg[0] - ra.bg[0]) * t, ra.bg[1] + (rb.bg[1] - ra.bg[1]) * t, ra.bg[2] + (rb.bg[2] - ra.bg[2]) * t);
    uni.uBg.value.copy(bg);
    renderer.setClearColor(bg);
    uni.uFog.value.set(ra.fog[0] + (rb.fog[0] - ra.fog[0]) * t, ra.fog[1] + (rb.fog[1] - ra.fog[1]) * t);
    document.documentElement.style.setProperty("--bg", `rgb(${Math.round(bg.r * 255)},${Math.round(bg.g * 255)},${Math.round(bg.b * 255)})`);

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  want(rooms[0]); want(rooms[1]);
  frame();

  return {
    set(s) { Object.assign(st, s); },
  };
}
