// =========================================================
// The story: scroll moves the dots from one everyday thing to the next.
// =========================================================
import { createDots } from "./dots.js";

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

let dots = null;
try { dots = createDots($("#stage"), { reduced }); } catch (e) { console.warn("Canvas unavailable", e); }

// Each scene: which shape the dots form, and the look around it.
const SCENES = [
  { id: "hello",   shape: "scatter", word: "NEHAL RAO", solid: true, dim: 1 },
  { id: "signal",  shape: "pizza",   word: "SIGNAL", offX: 0.16 },
  { id: "pattern", shape: "network", word: "PATTERN", offX: 0.16, lines: 1 },
  { id: "product", shape: "sound",   word: "PRODUCT", offX: 0.16, dark: 1 },
  { id: "scale",   shape: "shirt",   word: "", offX: 0.16, count: 1000000, prefix: "$" },
  { id: "culture", shape: "mic",     word: "", offX: 0.2, dark: 1 },
  { id: "bring",   shape: "bulb",    word: "", offX: 0.2, scale: 0.85 },
  { id: "record",  shape: "box",     word: "", offX: 0.2, scale: 0.85 },
  { id: "next",    shape: "dot",     word: "", offX: 0.18, dark: 1 },
];

const sections = $$(".scene");
const word = $(".word"), wordIn = $(".word__in");

// ---------- guide ----------
$(".guide__list").innerHTML = sections.map((s, i) => `<li><a href="#${s.id}"><span class="guide__n">${String(i).padStart(2, "0")}</span><span class="guide__l">${s.dataset.label}</span></a></li>`).join("");
const guideLinks = $$(".guide__list a");

// ---------- smooth scroll ----------
let lenis = null;
if (!reduced && window.Lenis) {
  lenis = new window.Lenis({ lerp: 0.08, smoothWheel: true });
  (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })(performance.now());
}
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const t = $(a.getAttribute("href")); if (!t) return;
  e.preventDefault();
  lenis ? lenis.scrollTo(t, { duration: 1.8 }) : t.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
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
const ease = (x) => { const t = Math.min(1, Math.max(0, (x - 0.62) / 0.38)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
// ---------- background: off-white or black ----------
const LIGHT = [244, 242, 238], DARK = [14, 14, 14];
function paint(d) {
  const c = LIGHT.map((v, i) => Math.round(lerp(v, DARK[i], d)));
  document.documentElement.style.setProperty("--bg", `rgb(${c.join(",")})`);
  document.body.classList.toggle("is-dark", d > 0.5);
}

// ---------- frame ----------
let active = -1;
const fill = $(".guide__fill");
const countEl = $("[data-count]");
function frame() {
  const [i, f] = where();
  const A = SCENES[i], B = SCENES[Math.min(SCENES.length - 1, i + 1)];
  const t = i < SCENES.length - 1 ? ease(f) : 0;
  const v = (k, d = 0) => lerp(A[k] ?? d, B[k] ?? d, t);
  dots?.set({ a: A.shape, b: B.shape, t, lines: v("lines"), dark: v("dark"), offX: v("offX"), scale: v("scale", 1), dim: v("dim") });
  paint(v("dark"));

  if (i !== active) {
    active = i;
    sections.forEach((s, k) => s.classList.toggle("is-active", k === i));
    guideLinks.forEach((l, k) => { l.classList.toggle("is-active", k === i); l.classList.toggle("is-past", k < i); });
    word.classList.remove("is-on");
    setTimeout(() => {
      wordIn.textContent = SCENES[i].word;
      word.classList.toggle("is-solid", !!SCENES[i].solid);
      word.classList.add("is-on");
    }, 220);
  }
  // production counter climbs with the scroll
  if (SCENES[i].count && countEl) countEl.textContent = (SCENES[i].prefix || "") + Math.round(Math.min(1, f * 1.4) * SCENES[i].count).toLocaleString();
  // "One more thing." then "I'm available."
  sections[sections.length - 1].classList.toggle("is-revealed", i === sections.length - 1 && f > 0.32);
  word.style.opacity = String(1 - ease(f) * 0.9);

  const total = document.documentElement.scrollHeight - innerHeight || 1;
  fill.style.transform = `scaleY(${Math.min(1, scrollY / total)})`;
  requestAnimationFrame(frame);
}

// ---------- intro ----------
setTimeout(() => document.body.classList.add("is-ready"), reduced ? 0 : 900);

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
