// =========================================================
// The story: scroll walks you from one room to the next.
// =========================================================
import { createScan } from "./scan.js";

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

// section id -> room in the scan
const ROOM_OF = { hello: "studio", lab: "lab", factory: "factory", bakery: "bakery", warehouse: "warehouse", printshop: "printshop", restaurant: "restaurant", live: "stage", next: "studioNight" };
const sections = $$(".scene");
const rooms = sections.map((s) => ROOM_OF[s.id]);

let scan = null;
const lift = () => document.body.classList.add("is-ready");
try { scan = createScan($("#stage"), { reduced, rooms, onReady: () => setTimeout(lift, reduced ? 0 : 300) }); }
catch (e) { console.warn("WebGL unavailable", e); document.body.classList.add("no-gl"); }

// ---------- guide ----------
$(".guide__list").innerHTML = sections.map((s, i) => `<li><a href="#${s.id}"><span class="guide__n">${String(i).padStart(2, "0")}</span><span class="guide__l">${s.dataset.label}</span></a></li>`).join("");
const guideLinks = $$(".guide__list a");

// ---------- smooth scroll ----------
let lenis = null;
if (!reduced && window.Lenis) {
  lenis = new window.Lenis({ lerp: 0.075, smoothWheel: true });
  (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })(performance.now());
}
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const t = $(a.getAttribute("href")); if (!t) return;
  e.preventDefault();
  lenis ? lenis.scrollTo(t, { duration: 2.2 }) : t.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
});

// ---------- scroll position as (scene index, local progress) ----------
function where() {
  const mid = innerHeight * 0.5;
  for (let i = 0; i < sections.length; i++) {
    const r = sections[i].getBoundingClientRect();
    if (r.top <= mid && r.bottom > mid) return [i, (mid - r.top) / r.height];
  }
  return sections[0].getBoundingClientRect().top > mid ? [0, 0] : [sections.length - 1, 0.999];
}
// hold the room while you read, then rebuild into the next one
const ease = (x) => { const t = Math.min(1, Math.max(0, (x - 0.6) / 0.4)); return t * t * (3 - 2 * t); };

// ---------- frame ----------
let active = -1;
const fill = $(".guide__fill"), roomLabel = $("[data-room]");
function frame() {
  const [i, f] = where();
  const last = i === sections.length - 1;
  const t = last ? 0 : ease(f);
  scan?.set({ a: rooms[i], b: rooms[Math.min(rooms.length - 1, i + 1)], t, f: Math.min(1, f / 0.6) });

  if (i !== active) {
    active = i;
    sections.forEach((s, k) => s.classList.toggle("is-active", k === i));
    guideLinks.forEach((l, k) => { l.classList.toggle("is-active", k === i); l.classList.toggle("is-past", k < i); });
    roomLabel.textContent = sections[i].dataset.room;
  }
  sections[i].classList.toggle("is-leaving", !last && f > 0.66);
  document.body.classList.toggle("is-moving", !last && f > 0.62 && f < 0.98);
  // "Notice it. Measure it. Make it real." then "The door's open."
  sections[sections.length - 1].classList.toggle("is-revealed", last && f > 0.34);

  const total = document.documentElement.scrollHeight - innerHeight || 1;
  fill.style.transform = `scaleY(${Math.min(1, scrollY / total)})`;
  requestAnimationFrame(frame);
}

// ---------- intro ----------
setTimeout(lift, scan ? 9000 : 0); // never leave the curtain down

// ---------- copy email + clock ----------
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-copy]"); if (!b) return;
  const lab = b.querySelector("small");
  try { await navigator.clipboard.writeText(b.dataset.copy); if (lab) lab.textContent = "Copied"; }
  catch { if (lab) lab.textContent = b.dataset.copy; }
});
const fmt = new Intl.DateTimeFormat("en-CA", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Toronto" });
const tick = () => $$("[data-clock]").forEach((c) => (c.textContent = fmt.format(new Date())));
tick(); setInterval(tick, 15000);

frame();
