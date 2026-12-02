/**
 * The ecosystem map's live layer — a framework-free port of
 * components/sections/homepage/EcosystemMapLive.tsx, with the same behaviour and markup:
 * hover (or tap) a light to see the city; while nobody is pointing, the map slowly tours the
 * community's cities and draws each one's line to the HQ. Under reduced motion there is no tour
 * (hover and tap still work, and the CSS drops the animations).
 */
import { CITIES, HQ, MAP_GRID } from "../../../../lib/ecosystem-cities.generated";

const { cols, rows } = MAP_GRID;
const HQ_INDEX = CITIES.findIndex(([, , x, y]) => x === HQ[0] && y === HQ[1]);
const SVG_NS = "http://www.w3.org/2000/svg";

/** Where the idle tour starts — recognisable hubs on every continent — before the rest of the cities. */
const OPENING = ["London", "Bengaluru", "Lagos", "Paris", "Singapore", "Nairobi", "Berlin", "New York", "Tallinn", "Amman", "Stockholm", "Tokyo", "Zurich", "São Paulo", "Tashkent", "Sydney"];

/** The cities the idle tour visits: the opening hubs, then every other city of size 2+, spread across the map. */
const TOUR = (() => {
  const index = (name: string) => CITIES.findIndex((c) => c[0] === name);
  const first = OPENING.map(index).filter((i) => i >= 0);
  const rest = CITIES.flatMap((c, i) => (c[4] >= 2 && i !== HQ_INDEX && !first.includes(i) ? [i] : []));
  // Alternate west and east so consecutive stops are far apart.
  rest.sort((a, b) => CITIES[a][2] - CITIES[b][2]);
  const spread: number[] = [];
  for (let l = 0, r = rest.length - 1; l <= r; l++, r--) spread.push(rest[l], ...(l < r ? [rest[r]] : []));
  return [...first, ...spread];
})();

const TOUR_MS = 2600;

const pct = (v: number, of: number) => `${((v + 0.5) / of) * 100}%`;

/** A gentle arc from a city to the HQ, bowed north like a flight path. */
function arc(x1: number, y1: number, x2: number, y2: number) {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2 - Math.abs(x2 - x1) * 0.18 - 1.5;
  return `M${x1 + 0.5} ${y1 + 0.5}Q${mx + 0.5} ${my + 0.5} ${x2 + 0.5} ${y2 + 0.5}`;
}

/** Nearest city to a point on the grid, within `reach` dots. */
function nearest(gx: number, gy: number, reach: number) {
  let best = -1;
  let bestD = reach * reach;
  CITIES.forEach(([, , x, y], i) => {
    const d = (x + 0.5 - gx) ** 2 + (y + 0.5 - gy) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

function svgEl(tag: string, attrs: Record<string, string>) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

/** Wire one live layer (the empty `[data-eco-live]` box over the map). */
export function mountEcosystemMapLive(el: HTMLElement) {
  const frame = () => el.closest(".eco-map-frame")?.getBoundingClientRect();
  let pointing = false;
  let resume = 0;
  let active = -1;
  let tipEl: HTMLSpanElement | null = null;

  /** Draw city `i` (the Next.js component re-renders with fresh keys, so every animation restarts). */
  const setActive = (i: number) => {
    let side: "left" | "mid" | "right" = "mid";
    const f = frame();
    if (f) {
      const r = el.getBoundingClientRect();
      const sx = r.left + ((CITIES[i][2] + 0.5) / cols) * r.width;
      side = sx - f.left < 110 ? "left" : f.right - sx < 110 ? "right" : "mid";
    }
    // Same city: React keeps the elements (same keys) and only updates which way the label opens.
    if (i === active) {
      if (tipEl) tipEl.dataset.x = side;
      return;
    }
    active = i;
    tipEl = null;
    el.replaceChildren();
    if (i === HQ_INDEX) return;
    const [name, country, x, y] = CITIES[i];

    const svg = svgEl("svg", { viewBox: `0 0 ${cols} ${rows}`, class: "pointer-events-none absolute inset-0 h-full w-full overflow-visible" });
    if (Math.hypot(x - HQ[0], y - HQ[1]) > 3) svg.append(svgEl("path", { d: arc(x, y, HQ[0], HQ[1]), pathLength: "1", class: "eco-arc" }));
    const g = svgEl("g", { transform: `translate(${x + 0.5} ${y + 0.5})` });
    g.append(svgEl("circle", { r: "2.2", class: "eco-ring" }), svgEl("circle", { r: "0.62", class: "fill-white" }));
    svg.append(g);

    const tip = document.createElement("span");
    tip.className = "eco-tip";
    tip.dataset.x = side;
    tip.dataset.y = y < rows * 0.42 ? "below" : "above";
    tip.style.left = pct(x, cols);
    tip.style.top = pct(y, rows);
    const city = document.createElement("span");
    city.className = "font-semibold text-white";
    city.textContent = name;
    const land = document.createElement("span");
    land.className = "text-white/55";
    land.textContent = country;
    tip.append(city, land);
    el.append(svg, tip);
    tipEl = tip;

    // Keep the label inside the map's frame (and so on screen), however close to the edge the dot is.
    const fr = frame();
    if (!fr) return;
    tip.style.marginLeft = "0px";
    const t = tip.getBoundingClientRect();
    const pad = 8;
    const shift = t.left < fr.left + pad ? fr.left + pad - t.left : t.right > fr.right - pad ? fr.right - pad - t.right : 0;
    tip.style.marginLeft = `${shift}px`;
  };

  const pick = (clientX: number, clientY: number, reach: number) => {
    const r = el.getBoundingClientRect();
    return nearest(((clientX - r.left) / r.width) * cols, ((clientY - r.top) / r.height) * rows, reach);
  };

  el.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    const i = pick(e.clientX, e.clientY, 3.2);
    pointing = i >= 0;
    if (i >= 0) setActive(i);
  });
  el.addEventListener("pointerleave", () => {
    pointing = false;
  });
  // Taps (touch) — a slightly larger target, and it pauses the tour on that city.
  el.addEventListener("click", (e) => {
    const i = pick(e.clientX, e.clientY, 5);
    if (i >= 0) {
      pointing = true;
      setActive(i);
      // Each tap restarts the pause, so an earlier tap's timer cannot hand the map back to the tour.
      window.clearTimeout(resume);
      resume = window.setTimeout(() => (pointing = false), TOUR_MS * 2);
    }
  });

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let visible = false;
  let k = 0;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0.25 }).observe(el);
  const tick = () => {
    if (pointing || !visible || document.hidden) return;
    const r = el.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    // On phones the map is wider than the screen: only visit cities in view.
    for (let n = 0; n < TOUR.length; n++) {
      const i = TOUR[k++ % TOUR.length];
      const sx = r.left + ((CITIES[i][2] + 0.5) / cols) * r.width;
      if (sx > 72 && sx < vw - 72) {
        setActive(i);
        return;
      }
    }
  };
  window.setTimeout(tick, 900);
  window.setInterval(tick, TOUR_MS);
}
