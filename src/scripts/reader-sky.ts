import { light, positions, sites, starLimit, tones } from "@/data/constellation";
import { starSound } from "@/scripts/star-sound";

type View = { sky: number[]; used: number };
type Point = { x: number; y: number };
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

// Join each visible star to its closest neighbour on the left. The four ink
// stars give even a new article a small, distinctive starting constellation.
function connect(group: SVGGElement, points: Point[], visible: number[]) {
  const lines = new Map(Array.from(group.children, line => [line.id, line]));
  const ordered = visible.sort((a, b) => points[a].x - points[b].x);
  for (const [i, index] of ordered.entries()) {
    if (!i) continue;
    const end = points[index];
    const nearest = ordered.slice(0, i).reduce((a, b) => distance(points[a], end) < distance(points[b], end) ? a : b);
    const id = `thread-${nearest}-${index}`;
    if (lines.delete(id)) continue;
    const start = points[nearest];
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line.id = id;
    line.setAttribute("pathLength", "1");
    line.setAttribute("x1", String(start.x));
    line.setAttribute("y1", String(start.y));
    line.setAttribute("x2", String(end.x));
    line.setAttribute("y2", String(end.y));
    group.append(line);
  }
  for (const line of lines.values()) line.remove();
}

class ReaderSky extends HTMLElement {
  private lifecycle?: AbortController;

  connectedCallback() {
    this.lifecycle = new AbortController();
    const { signal } = this.lifecycle;
    const page = this.dataset.page!;
    const points = positions(page);
    const play = starSound(this.querySelector<HTMLButtonElement>("[data-sound]")!, signal);
    const button = this.querySelector<HTMLButtonElement>("[data-sky]")!;
    const svg = button.querySelector("svg")!;
    const threads = svg.querySelector<SVGGElement>(".threads")!;
    const stars = svg.querySelectorAll<SVGGElement>("[data-point]");
    const marks = this.querySelectorAll(".mark");
    const action = this.querySelector("[data-action]")!;
    const status = this.querySelector("[role=status]")!;
    let saved: View | undefined;
    let pending: number[] = [];
    let writing = false;
    let failed = false;
    let sky: number[] = Array(sites).fill(0);

    function draw(animate = false) {
      const used = saved?.used ?? 0;
      sky = pending.reduce((prev, slot, i) => light(prev, slot, used + i), saved?.sky ?? Array(sites).fill(0));
      const visible: number[] = [];
      stars.forEach((star, index) => {
        const tone = sky[index];
        if (!tone && ![9, 19, 12, 22].includes(index)) {
          delete star.dataset.tone;
          return;
        }
        visible.push(index);
        if (star.dataset.tone === String(tone)) return;
        star.dataset.tone = String(tone);
        star.style.color = tones[tone - 1] ?? "";
        if (animate) star.classList.add("arrived");
      });
      connect(threads, points, visible);
      const total = used + pending.length;
      const left = starLimit - total;
      marks.forEach((mark, index) => mark.classList.toggle("used", index < total));
      button.setAttribute("aria-disabled", String(!failed && (!saved || !left)));
      action.textContent = failed ? "Try again" : left ? "Add a star" : writing ? "Saving…" : "Thank you";
      button.setAttribute("aria-label", failed ? "Retry constellation" : left ? "Add a star to the shared constellation" : "All five stars placed");
      status.textContent = failed ? "Couldn’t sync the constellation." : !saved ? "Loading the sky…" :
        !left ? writing ? "Saving your stars…" : "Your stars are part of this sky." :
        `You have ${left} ${left === 1 ? "star" : "stars"} to give.`;
    }

    const sync = async () => {
      if (writing) return;
      writing = true;
      failed = false;
      const batch = pending.slice();
      try {
        const key = `sky:${page}`;
        const reader = localStorage.getItem(key) || crypto.randomUUID();
        localStorage.setItem(key, reader);
        const response = await fetch(`/api/constellation?page=${encodeURIComponent(page)}`, {
          method: batch.length ? "POST" : "GET",
          headers: { "X-Reader": reader, "Content-Type": "application/json" },
          body: batch.length ? JSON.stringify({ start: saved!.used, slots: batch }) : undefined,
          signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
          credentials: "omit",
        });
        // Static previews and the standalone editor don't run Netlify Functions.
        if (!saved && (response.status === 404 || !response.headers.get("content-type")?.includes("application/json"))) return;
        if (!response.ok) throw new Error();
        const result: View = await response.json();
        if (signal.aborted) return;
        saved = result;
        pending = pending.slice(batch.length, batch.length + starLimit - saved.used);
      } catch {
        if (signal.aborted) return;
        failed = true;
      }
      this.hidden = false;
      writing = false;
      if (!failed && pending.length) void sync();
      draw();
    };

    svg.addEventListener("animationend", event => {
      if (event.target instanceof Element) event.target.closest("[data-point]")?.classList.remove("arrived");
    }, { signal });
    button.addEventListener("click", event => {
      if (failed) { void sync(); return; }
      if (!saved || saved.used + pending.length >= starLimit) return;
      const matrix = svg.getScreenCTM();
      const point = event.detail && matrix ? new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse()) : null;
      const target = point && point.y >= 0 && point.y <= 120 ? point : { x: Math.random() * 240, y: Math.random() * 120 };
      const open = sky.includes(0);
      const choices = points.map((_, i) => i).filter(i => !open || !sky[i]);
      const slot = choices.reduce((a, b) => distance(points[a], target) < distance(points[b], target) ? a : b);
      play(saved.used + pending.length, points[slot].x);
      pending.push(slot);
      void sync();
      draw(true);
    }, { signal });
    void sync();
  }

  disconnectedCallback() { this.lifecycle?.abort(); }
}

customElements.define("reader-sky", ReaderSky);
