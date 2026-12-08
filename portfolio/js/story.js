// =========================================================
// The story: one room at a time. Scroll, swipe, keys or the button
// walk you through the next door. Words arrive slowly, so you can read.
// =========================================================
import { createWorld } from "./world.js";

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

const ORDER = ["studio", "lab", "factory", "bakery", "warehouse", "printshop", "restaurant", "stage", "studioNight"];
const rooms = $$(".room");
const lift = () => document.body.classList.add("is-ready");

// ---------- set the words up to arrive one at a time ----------
rooms.forEach((room) => {
  const head = $(".head", room);
  head.innerHTML = head.innerHTML.split(/(<br>|\s+)/).filter((w) => w && !/^\s+$/.test(w)).map((w) => (w === "<br>" ? w : `<span class="w"><span>${w}</span></span>`)).join(" ");
  let t = 0.2;
  const at = (el, d) => { el.style.setProperty("--d", `${t.toFixed(2)}s`); t += d; };
  at($(".kicker", room), 0.5);
  $$(".w", head).forEach((w) => at(w, 0.11));
  t += 0.7;
  $$(".story p", room).forEach((p) => at(p, Math.max(1.1, p.textContent.length * 0.03)));
  const stat = $(".stat", room); if (stat) at(stat, 0.6);
  const contact = $(".contact", room); if (contact) at(contact, 0.6);
  room.dataset.total = t.toFixed(2);
});

// ---------- guide ----------
$(".guide__list").innerHTML = rooms.map((r, i) => `<li><button type="button" data-go="${i}"><span class="guide__n">${String(i).padStart(2, "0")}</span><span class="guide__l">${r.dataset.label}</span></button></li>`).join("");
const guide = $$(".guide__list button");

// ---------- the world ----------
let world = null;
const show = (i) => {
  rooms.forEach((r, k) => { r.classList.toggle("is-on", k === i); r.setAttribute("aria-hidden", k === i ? "false" : "true"); });
  guide.forEach((g, k) => { g.classList.toggle("is-active", k === i); g.classList.toggle("is-past", k < i); });
  $("[data-here]").textContent = rooms[i].dataset.room;
  $("[data-num]").textContent = `${String(i).padStart(2, "0")} / ${String(rooms.length - 1).padStart(2, "0")}`;
  const nx = rooms[i + 1];
  document.body.classList.toggle("is-last", !nx);
  $("[data-to]").textContent = nx ? nx.dataset.room : "";
  document.body.classList.remove("is-walking");
  // the next-room button wakes up once the words have landed
  clearTimeout(show.t); document.body.classList.remove("can-go");
  show.t = setTimeout(() => document.body.classList.add("can-go"), reduced ? 0 : (+rooms[i].dataset.total + 0.4) * 1000);
  countUp(rooms[i]);
};
const hide = (a, b) => {
  rooms.forEach((r) => r.classList.remove("is-on"));
  document.body.classList.add("is-walking", "has-walked");
  $("[data-here]").textContent = `Walking to ${rooms[b].dataset.room.toLowerCase()}`;
};
try {
  world = createWorld($("#stage"), { order: ORDER, reduced, onReady: () => setTimeout(lift, 200), onArrive: show, onLeave: hide });
} catch (e) {
  console.warn("WebGL unavailable", e);
  document.body.classList.add("no-gl"); lift(); show(0);
}
setTimeout(() => { if (!document.body.classList.contains("is-ready")) { lift(); if (!world) show(0); } }, 12000);

// ---------- getting around ----------
const step = (d) => { if (!world) return; world.go(world.index + d); };
let wheelAcc = 0, wheelLock = 0;
addEventListener("wheel", (e) => {
  e.preventDefault();
  const now = performance.now();
  if (world?.moving || now < wheelLock) { wheelAcc = 0; return; }
  wheelAcc += e.deltaY + e.deltaX;
  if (Math.abs(wheelAcc) > 60) { step(Math.sign(wheelAcc)); wheelAcc = 0; wheelLock = now + 1200; }
}, { passive: false });
addEventListener("keydown", (e) => {
  if (["ArrowRight", "ArrowDown", "PageDown", " ", "Enter"].includes(e.key) && !e.target.closest("button, a")) { e.preventDefault(); step(1); }
  if (["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key)) { e.preventDefault(); step(-1); }
  if (e.key === "Home") world?.go(0);
  if (e.key === "End") world?.go(rooms.length - 1);
});
let touch = null;
addEventListener("touchstart", (e) => { touch = [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true });
addEventListener("touchend", (e) => {
  if (!touch) return;
  const dx = e.changedTouches[0].clientX - touch[0], dy = e.changedTouches[0].clientY - touch[1];
  if (Math.max(Math.abs(dx), Math.abs(dy)) > 50 && !world?.moving) step(Math.abs(dx) > Math.abs(dy) ? -Math.sign(dx) : -Math.sign(dy));
  touch = null;
}, { passive: true });
document.addEventListener("click", (e) => {
  const g = e.target.closest("[data-go]"); if (g) world?.go(+g.dataset.go);
  if (e.target.closest("[data-next]")) step(1);
  if (e.target.closest("[data-prev]")) step(-1);
});

// ---------- numbers count up when they arrive ----------
function countUp(room) {
  const b = $(".stat b", room); if (!b) return;
  const full = b.dataset.full || (b.dataset.full = b.textContent);
  const nums = full.match(/[\d,]+/g);
  if (!nums || nums.length !== 1 || reduced) { b.textContent = full; return; }
  const target = +nums[0].replace(/,/g, ""), [pre, post] = full.split(nums[0]);
  const delay = parseFloat(getComputedStyle($(".stat", room)).getPropertyValue("--d")) * 1000 || 0;
  b.textContent = pre + "0" + post;
  const t0 = performance.now() + delay;
  (function tick(now) {
    const k = Math.min(1, Math.max(0, (now - t0) / 1400)), e = 1 - Math.pow(1 - k, 3);
    b.textContent = pre + Math.round(target * e).toLocaleString("en-CA") + post;
    if (k < 1 && room.classList.contains("is-on")) requestAnimationFrame(tick); else if (k >= 1) b.textContent = full;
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
