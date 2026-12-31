// 138 blocks of 0.25 GiB make 34.5 GiB. 81 stay on disk (20.27 GiB), and memory and the card share the rest.
const blocks = [["to-disk", 81], ["to-ram", 49], ["to-gpu", 8]] as const;
const tokensPerSecond = 47;

// The same shuffle on every visit.
function random() {
  let seed = 11;
  return () => (seed = seed * 16807 % 2147483647) / 2147483647;
}

class ModelPacking extends HTMLElement {
  private lifecycle?: AbortController;

  connectedCallback() {
    this.lifecycle = new AbortController();
    const { signal } = this.lifecycle;
    const stage = this.querySelector<HTMLElement>(".stage")!;
    const button = this.querySelector("button")!;
    const line = this.querySelector("[data-line]")!;
    const bins = Array.from(stage.querySelectorAll<HTMLElement>(".bin"));
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const next = random();

    const slots = blocks.flatMap(([kind, count], bin) =>
      Array.from({ length: count }, (_, index) => ({ kind, bin, index })));
    for (let i = slots.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [slots[i], slots[j]] = [slots[j], slots[i]];
    }
    stage.querySelectorAll(".tile").forEach(tile => tile.remove());
    const tiles = slots.map(({ kind }) => {
      const tile = document.createElement("i");
      tile.className = `tile ${kind}`;
      tile.style.transitionDelay = `${(next() * .9).toFixed(2)}s`;
      stage.append(tile);
      return tile;
    });

    // Tokens average about four characters.
    const text = line.textContent!.trim();
    line.replaceChildren(...text.match(/.{1,4}/gu)!.map(chunk => {
      const token = document.createElement("span");
      token.textContent = chunk;
      return token;
    }));
    const tokens = Array.from(line.children);

    let packed = false;
    let timer = 0;
    let frame = 0;

    // Sizes are percentages, so the blocks stay in place if the page width changes.
    const place = () => {
      const origin = stage.getBoundingClientRect();
      if (!origin.width) return;
      const areas = bins.map(bin => {
        const box = bin.getBoundingClientRect();
        const style = getComputedStyle(bin);
        const columns = Number(style.getPropertyValue("--columns"));
        return {
          x: box.left - origin.left, y: box.top - origin.top, height: box.height,
          columns, rows: Number(style.getPropertyValue("--rows")), size: box.width / columns,
        };
      });
      const disk = areas[0];
      const size = disk.size;
      const wide = disk.rows === 8;
      tiles.forEach((tile, i) => {
        let x, y;
        if (packed) {
          const { bin, index } = slots[i];
          const area = areas[bin];
          x = area.x + index % area.columns * area.size;
          y = area.y + area.height - (Math.floor(index / area.columns) + 1) * area.size;
        } else if (wide) {
          x = disk.x + Math.floor(i / disk.rows) * size;
          y = disk.y + i % disk.rows * size;
        } else {
          x = disk.x + i % disk.columns * size;
          y = disk.y + disk.height - (Math.floor(i / disk.columns) + 1) * size;
        }
        tile.style.width = `${size / origin.width * 100}%`;
        tile.style.transform = `translate(${x / size * 100}%, ${y / size * 100}%)`;
      });
    };

    const show = (count: number) => tokens.forEach((token, i) => token.classList.toggle("unsaid", i >= count));
    const print = () => {
      const start = performance.now();
      const tick = (now: number) => {
        const count = Math.floor(Math.max(0, now - start) / 1000 * tokensPerSecond) + 1;
        show(count);
        if (count < tokens.length) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    };

    const pack = (value: boolean) => {
      packed = value;
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      stage.classList.add("live");
      stage.classList.toggle("packed", packed);
      place();
      button.textContent = packed ? "Unpack it" : "Make it fit";
      if (packed && !still.matches) {
        show(0);
        timer = window.setTimeout(print, 1900);
      } else show(tokens.length);
    };

    button.addEventListener("click", () => pack(!packed), { signal });
    const resize = new ResizeObserver(() => {
      stage.classList.remove("live");
      place();
    });
    resize.observe(stage);
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      timer = window.setTimeout(() => { if (!packed) pack(true); }, 700);
    }, { threshold: .55 });
    if (still.matches) pack(true);
    else {
      place();
      seen.observe(stage);
    }

    signal.addEventListener("abort", () => {
      resize.disconnect();
      seen.disconnect();
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    }, { once: true });
  }

  disconnectedCallback() { this.lifecycle?.abort(); }
}

customElements.define("model-packing", ModelPacking);
