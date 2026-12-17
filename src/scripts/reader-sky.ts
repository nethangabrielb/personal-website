import { place, type Point, starLimit, tones } from "@/data/constellation";
import type { View } from "@/data/journey";
import { renderCosmos } from "@/scripts/sky-journey";
import { starScore, starSound } from "@/scripts/star-sound";

class ReaderSky extends HTMLElement {
  private lifecycle?: AbortController;

  connectedCallback() {
    this.lifecycle = new AbortController();
    const { signal } = this.lifecycle;
    const page = this.dataset.page!;
    const sound = starSound(this.querySelector<HTMLButtonElement>("[data-sound]")!, signal);
    const button = this.querySelector<HTMLButtonElement>("[data-sky]")!;
    const svg = button.querySelector("svg")!;
    const mine = svg.querySelector<SVGGElement>("[data-mine]")!;
    const stars = mine.querySelectorAll<SVGGElement>("[data-point]");
    const lines = mine.querySelectorAll("line");
    const cursor = svg.querySelector<SVGCircleElement>("[data-cursor]")!;
    const marks = this.querySelectorAll<HTMLElement>(".mark");
    const action = this.querySelector("[data-action]")!;
    const status = this.querySelector("[role=status]")!;
    let saved: View | undefined;
    let pending: Point[] = [];
    let writing = false;
    let failed = false;
    let journey: (() => void) | undefined;
    let aim: Point | undefined;
    const drawing = () => [...(saved?.mine ?? []), ...pending];

    function draw(animate = false) {
      const path = drawing();
      const left = starLimit - path.length;
      const done = saved?.mine.length === starLimit;
      stars.forEach((star, i) => {
        const point = path[i];
        const visible = point ? "visible" : "hidden";
        marks[i].style.backgroundColor = point ? tones[i] : "";
        star.setAttribute("visibility", visible);
        if (i) lines[i - 1].setAttribute("visibility", visible);
        if (!point) return;
        star.style.color = tones[i];
        star.setAttribute("transform", `translate(${point.x} ${point.y})`);
        if (animate && i === path.length - 1) star.classList.add("arrived");
        if (!i) return;
        const line = lines[i - 1];
        line.setAttribute("x1", String(path[i - 1].x));
        line.setAttribute("y1", String(path[i - 1].y));
        line.setAttribute("x2", String(point.x));
        line.setAttribute("y2", String(point.y));
        if (animate && i === path.length - 1) line.classList.add("arrived");
      });
      button.dataset.state = done ? "settled" : "placing";
      button.setAttribute("aria-disabled", String(!failed && (!saved || (!left && !done))));
      if (done) return;
      action.textContent = failed ? "Try again" :
        !left ? "Saving…" : path.length ? "Add a star" : "Leave a constellation";
      status.textContent = failed ? "Couldn’t save your sky. Retry to sync." :
        !left ? "Saving your constellation…" : !path.length ? "Mark the cosmos with five stars." :
        `${left} ${left === 1 ? "star" : "stars"} left to place.`;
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
        const response = await fetch(`/api/constellation?v=3&page=${encodeURIComponent(page)}`, {
          method: batch.length ? "POST" : "GET",
          headers: { "X-Reader": reader, "Content-Type": "application/json" },
          body: batch.length ? JSON.stringify({ start: saved!.mine.length, points: batch }) : undefined,
          signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
          credentials: "omit",
        });
        if (!saved && (response.status === 404 || !response.headers.get("content-type")?.includes("application/json"))) return;
        if (!response.ok) throw new Error();
        const result: View = await response.json();
        if (signal.aborted) return;
        if (!result.frames?.length) throw new Error("Missing sky frames");
        svg.querySelectorAll<SVGCircleElement>("[data-dust]").forEach((dot, i) => {
          dot.style.color = tones[result.dust[i] - 1] ?? "";
        });
        if (batch.length && result.mine.length === starLimit) mine.classList.add("complete");
        // A retry may acknowledge an earlier write or a second tab's path.
        // Recheck any taps made during the request against that saved prefix.
        const unconfirmed = drawing().slice(result.mine.length);
        saved = result;
        pending = [];
        for (const point of unconfirmed) pending.push(place(point, drawing()));
      } catch {
        if (signal.aborted) return;
        failed = true;
      }
      this.hidden = false;
      writing = false;
      if (!failed && pending.length) void sync();
      draw();
      if (saved && !failed) journey = renderCosmos(button, status, saved, sound, signal, batch.length > 0);
    };

    function aimAt(point?: Point) {
      aim = point;
      cursor.setAttribute("visibility", point ? "visible" : "hidden");
      if (point) cursor.setAttribute("transform", `translate(${point.x} ${point.y})`);
    }
    button.setAttribute("aria-keyshortcuts", "ArrowUp ArrowDown ArrowLeft ArrowRight Enter Space");
    button.addEventListener("keydown", event => {
      if (!saved || failed || drawing().length === starLimit) return;
      const steps: Record<string, number[]> = { ArrowUp: [0, -8], ArrowDown: [0, 8], ArrowLeft: [-8, 0], ArrowRight: [8, 0] };
      if (event.key === "Escape") aimAt();
      const step = steps[event.key];
      if (!step) return;
      event.preventDefault();
      aimAt(place({ x: (aim?.x ?? 120) + step[0], y: (aim?.y ?? 60) + step[1] }, []));
    }, { signal });
    button.addEventListener("blur", () => aimAt(), { signal });
    button.addEventListener("click", event => {
      if (failed) { void sync(); return; }
      if (!saved) return;
      if (saved.mine.length === starLimit) return journey?.();
      const path = drawing();
      if (path.length >= starLimit) return;
      const matrix = svg.getScreenCTM();
      const point = event.detail && matrix ? new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse()) : aim;
      const target = point && point.y >= 0 && point.y <= 120 ? point : { x: 16 + Math.random() * 208, y: 12 + Math.random() * 96 };
      const star = place(target, path);
      aimAt();
      sound.play(starScore(path.length, star.x));
      pending.push(star);
      void sync();
      draw(true);
    }, { signal });
    // Local rehearsal never calls the Blobs endpoint or changes a reader ID.
    if (import.meta.env.DEV && new URLSearchParams(location.search).get("cosmos") === "demo") {
      void import("@/scripts/sky-demo").then(({ demoSky }) => {
        if (signal.aborted) return;
        saved = demoSky();
        const heading = this.querySelector("h2")!;
        heading.textContent = "Cosmos preview";
        this.hidden = false;
        draw();
        journey = renderCosmos(button, status, saved, sound, signal, false);
      });
      return;
    }
    void sync();
  }

  disconnectedCallback() { this.lifecycle?.abort(); }
}

customElements.define("reader-sky", ReaderSky);
