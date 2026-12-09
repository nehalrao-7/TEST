// =========================================================
// The story. Scrolling walks you forward: you stop in each room long
// enough to read, then head for the door at the far end and step into
// the next one. Words arrive slowly and leave gently.
// =========================================================
import { createWorld } from "./world.js";

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const body = document.body;

const ORDER = ["studio", "lab", "factory", "bakery", "warehouse", "printshop", "restaurant", "stage", "studioNight"];
const rooms = $$(".room");
const LAST = rooms.length - 1;
const pad = (n) => String(n).padStart(2, "0");

// ---------- set the words up to arrive one at a time ----------
rooms.forEach((room) => {
  const head = $(".head", room);
  head.innerHTML = head.textContent.trim().split(/\s+/).map((w) => `<span class="w"><span>${w}</span></span>`).join(" ");
  let t = 0.25, k = 0;
  const at = (el, d) => { el.style.setProperty("--d", `${t.toFixed(2)}s`); el.style.setProperty("--o", `${(k++ * 0.03).toFixed(2)}s`); t += d; };
  at($(".kicker", room), 0.45);
  $$(".w", head).forEach((w) => at(w, 0.1));
  t += 0.6;
  $$(".story p", room).forEach((p) => at(p, Math.max(1.0, p.textContent.length * 0.028)));
  const stat = $(".stat", room); if (stat) at(stat, 0.5);
  const contact = $(".contact", room); if (contact) at(contact, 0.5);
  room.dataset.total = t.toFixed(2);
});

// ---------- guide ----------
$(".guide__list").innerHTML = rooms.map((r, i) => `<li><button type="button" data-go="${i}"><span class="guide__n">${pad(i)}</span><span class="guide__l">${r.dataset.label}</span></button></li>`).join("");
const guide = $$(".guide__list button");

// ---------- showing and hiding a room's words ----------
let active = -1, canGoT = 0, lockUntil = 0;
const here = $("[data-here]"), num = $("[data-num]"), fill = $(".rail__fill"), tag = $(".door"), tagTo = $("[data-door-to]"), nextTo = $("[data-to]");
function show(i) {
  const r = rooms[i];
  r.classList.remove("is-out"); r.classList.add("is-on"); r.setAttribute("aria-hidden", "false");
  guide.forEach((g, k) => { g.classList.toggle("is-active", k === i); g.classList.toggle("is-past", k < i); });
  here.textContent = r.dataset.room;
  num.textContent = `${pad(i)} / ${pad(LAST)}`;
  const nx = rooms[i + 1];
  body.classList.toggle("is-last", !nx);
  nextTo.textContent = tagTo.textContent = nx ? nx.dataset.room : "";
  body.classList.remove("is-walking", "can-go");
  clearTimeout(canGoT);
  canGoT = setTimeout(() => body.classList.add("can-go"), reduced ? 0 : (+r.dataset.total + 0.3) * 1000);
  lockUntil = performance.now() + 750; // let a long fling settle here instead of carrying on
  countUp(r);
}
function hide(i) {
  const r = rooms[i];
  r.classList.remove("is-on"); r.classList.add("is-out"); r.setAttribute("aria-hidden", "true");
  clearTimeout(canGoT);
  body.classList.remove("can-go"); body.classList.add("is-walking", "has-walked");
}

// ---------- the world ----------
let world = null, lastS = 0;
const HOLD = 0.3;
function onFrame({ S, door }) {
  // you are "in" a room from just before you arrive until you start walking out
  let a = -1;
  for (let i = 0; i <= LAST; i++) if (S > i - 0.05 && (i === LAST || S < i + HOLD * 0.55)) { a = i; break; }
  if (a !== active) { if (active >= 0) hide(active); if (a >= 0) show(a); active = a; }
  if (a < 0) {
    const to = S > lastS ? Math.ceil(S) : Math.floor(S);
    here.textContent = `Walking to ${rooms[Math.max(0, Math.min(LAST, to))].dataset.room.toLowerCase()}`;
  }
  lastS = S;
  fill.style.transform = `scaleX(${Math.max(0, Math.min(1, S / LAST)).toFixed(4)})`;
  if (door && a >= 0 && a < LAST) { tag.style.transform = `translate3d(${Math.max(190, Math.min(innerWidth - 150, door.x)).toFixed(1)}px, ${Math.max(110, door.y).toFixed(1)}px, 0)`; tag.classList.add("is-there"); }
  else tag.classList.remove("is-there");
}
try {
  world = createWorld($("#stage"), { order: ORDER, reduced, onReady: () => setTimeout(() => body.classList.add("is-ready"), 200), onFrame });
} catch (e) {
  console.warn("WebGL unavailable", e);
  body.classList.add("no-gl", "is-ready"); show(0); active = 0;
}
setTimeout(() => body.classList.add("is-ready"), 15000);

// ---------- getting around ----------
const step = (d) => { if (world) world.go(Math.round(world.T) + d); };
addEventListener("wheel", (e) => {
  e.preventDefault();
  if (!world || performance.now() < lockUntil) return;
  const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? innerHeight : 1;
  const d = (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * unit;
  world.nudge(Math.max(-120, Math.min(120, d)) / 1100);
}, { passive: false });
addEventListener("keydown", (e) => {
  if (["ArrowRight", "ArrowDown", "PageDown", " "].includes(e.key) || (e.key === "Enter" && !e.target.closest("button, a"))) { e.preventDefault(); step(1); }
  if (["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key)) { e.preventDefault(); step(-1); }
  if (e.key === "Home") world?.go(0);
  if (e.key === "End") world?.go(LAST);
});
let ty = null;
addEventListener("touchstart", (e) => { ty = [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true });
addEventListener("touchmove", (e) => {
  if (!ty || !world) return;
  const x = e.touches[0].clientX, y = e.touches[0].clientY, dx = ty[0] - x, dy = ty[1] - y;
  ty = [x, y];
  if (performance.now() < lockUntil) return;
  world.nudge((Math.abs(dy) >= Math.abs(dx) ? dy : dx) / 520);
}, { passive: true });
addEventListener("touchend", () => { ty = null; }, { passive: true });
document.addEventListener("click", (e) => {
  const g = e.target.closest("[data-go]"); if (g) world?.go(+g.dataset.go);
  if (e.target.closest("[data-next]")) step(1);
  if (e.target.closest("[data-prev]")) step(-1);
});

// ---------- a quiet cursor ----------
if (matchMedia("(pointer: fine)").matches && !reduced) {
  const c = $(".cursor"), p = { x: -100, y: -100, sx: -100, sy: -100 };
  addEventListener("pointermove", (e) => { p.x = e.clientX; p.y = e.clientY; c.classList.toggle("is-link", !!e.target.closest("a, button")); }, { passive: true });
  (function loop() { p.sx += (p.x - p.sx) * 0.2; p.sy += (p.y - p.sy) * 0.2; c.style.transform = `translate3d(${p.sx}px, ${p.sy}px, 0)`; requestAnimationFrame(loop); })();
  body.classList.add("has-cursor");
}

// ---------- numbers count up when they arrive ----------
function countUp(room) {
  const b = $(".stat b", room); if (!b) return;
  const full = b.dataset.full || (b.dataset.full = b.textContent);
  const nums = full.match(/[\d,]+/g);
  if (!nums || nums.length !== 1 || reduced) { b.textContent = full; return; }
  const target = +nums[0].replace(/,/g, ""), [pre, post] = full.split(nums[0]);
  const delay = parseFloat($(".stat", room).style.getPropertyValue("--d")) * 1000 || 0;
  b.textContent = pre + "0" + post;
  const t0 = performance.now() + delay;
  (function tick(now) {
    const k = Math.min(1, Math.max(0, (now - t0) / 1500)), e = 1 - Math.pow(1 - k, 3);
    b.textContent = pre + Math.round(target * e).toLocaleString("en-CA") + post;
    if (k < 1 && room.classList.contains("is-on")) requestAnimationFrame(tick); else b.textContent = full;
  })(performance.now());
}

// ---------- copy email + clock ----------
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-copy]"); if (!b) return;
  const lab = b.querySelector("small");
  try { await navigator.clipboard.writeText(b.dataset.copy); if (lab) lab.textContent = "Copied. Talk soon."; }
  catch { if (lab) lab.textContent = b.dataset.copy; }
});
const fmt = new Intl.DateTimeFormat("en-CA", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Toronto" });
const tick = () => $$("[data-clock]").forEach((c) => (c.textContent = fmt.format(new Date())));
tick(); setInterval(tick, 15000);
