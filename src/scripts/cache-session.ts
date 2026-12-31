import { cost, nextRecall, plans, type Recalls, requests, resultSize, type Session, simulate, summary } from "@/data/cache-session";

const names = { keep: "keep", trim: "trim", vctx: "VCTX" };
const millisecondsPerRequest = 55;
const format = (value: number) => Math.round(value).toLocaleString("en-US");

class CacheSession extends HTMLElement {
  private lifecycle?: AbortController;

  connectedCallback() {
    this.lifecycle = new AbortController();
    const { signal } = this.lifecycle;
    const find = <T extends Element>(name: string) => this.querySelector<T>(`[data-${name}]`)!;
    const run = find<HTMLButtonElement>("run");
    const recall = find<HTMLButtonElement>("recall");
    const price = this.querySelector("input")!;
    const priceLabel = find("price");
    const reading = find("reading");
    const outcome = find("outcome");
    const views = plans.map(plan => ({
      plan,
      canvas: this.querySelector<HTMLCanvasElement>(`canvas[data-plan=${plan}]`)!,
      bar: this.querySelector<HTMLElement>(`[data-cost=${plan}] i`)!,
      percent: this.querySelector(`[data-cost=${plan}] b`)!,
    }));
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const theme = getComputedStyle(document.documentElement);
    const color = (name: string) => theme.getPropertyValue(`--${name}`);
    const [ground, pale, blue, ink] = ["ground", "pale", "blue", "ink"].map(color);

    let recalls: Recalls = {};
    let session: Session;
    let message = "";
    let shown = requests;
    let pointed = 0;
    let timer = 0;

    const calculate = () => {
      session = simulate(Number(price.value) / 100, recalls);
      priceLabel.textContent = `${price.value}%`;
      price.setAttribute("aria-valuetext", `${price.value}% of full price`);
    };

    const draw = () => {
      const tallest = session.keep[requests - 1].prompt;
      const total = session.keep[requests - 1].bill;
      const largest = Math.max(...plans.map(plan => session[plan][requests - 1].bill));
      const density = window.devicePixelRatio || 1;
      for (const { plan, canvas, bar, percent } of views) {
        const { clientWidth: width, clientHeight: height } = canvas;
        const paint = canvas.getContext("2d")!;
        canvas.width = width * density;
        canvas.height = height * density;
        paint.scale(density, density);
        const fill = (style: string, x: number, y: number, w: number, h: number) => {
          paint.fillStyle = style;
          paint.fillRect(x, y, w, h);
        };
        fill(ground, 0, 0, width, height);
        const slot = width / requests;
        const thick = slot - (slot > 4 ? 1 : .5);
        session[plan].slice(0, shown).forEach(({ prompt, cached }, i) => {
          const top = prompt / tallest * height;
          const cheap = cached / tallest * height;
          fill(pale, i * slot, height - cheap, thick, cheap);
          fill(blue, i * slot, height - top, thick, top - cheap);
          if (plan !== "vctx" || recalls[i] === undefined) return;
          // An arrow marks a request that brought something back.
          const middle = i * slot + slot / 2;
          paint.fillStyle = ink;
          paint.beginPath();
          paint.moveTo(middle, height - top - 3);
          paint.lineTo(middle - 5, height - top - 12);
          paint.lineTo(middle + 5, height - top - 12);
          paint.fill();
        });
        if (pointed) fill(ink, (pointed - .5) * slot - .5, 0, 1, height);
        const { bill } = session[plan][shown - 1];
        bar.style.width = `${bill / largest * 100}%`;
        percent.textContent = `${Math.round(bill / total * 100)}%`;
      }
      reading.textContent = pointed
        ? `Request ${pointed}: ${plans.map(plan => `${names[plan]} sends ${format(session[plan][pointed - 1].prompt)}`).join(", ")} tokens`
        : `Request ${shown} of ${requests}`;
    };

    const finish = () => {
      clearInterval(timer);
      timer = 0;
      shown = requests;
      run.textContent = "Run it again";
      draw();
      outcome.textContent = message || summary(session);
      recall.disabled = !nextRecall(session, recalls);
      for (const { plan, canvas } of views) {
        canvas.setAttribute("aria-label", `Prompt size over ${requests} requests. The last one is ${format(session[plan][requests - 1].prompt)} tokens. Total cost is ${cost(session, plan)}% of keeping everything.`);
      }
    };

    const reset = () => {
      recalls = {};
      message = "";
      calculate();
    };

    const play = () => {
      clearInterval(timer);
      reset();
      if (still.matches) return finish();
      shown = 1;
      outcome.textContent = "";
      recall.disabled = true;
      draw();
      const start = performance.now();
      timer = window.setInterval(() => {
        const next = 1 + Math.floor((performance.now() - start) / millisecondsPerRequest);
        if (next >= requests) finish();
        else if (next !== shown) {
          shown = next;
          draw();
        }
      }, 16);
    };

    run.addEventListener("click", play, { signal });
    price.addEventListener("input", () => { reset(); finish(); }, { signal });
    recall.addEventListener("click", () => {
      const found = nextRecall(session, recalls);
      if (!found) return;
      const { request, source } = found;
      const before = cost(session, "vctx");
      recalls = { ...recalls, [request]: source };
      calculate();
      const after = cost(session, "vctx");
      message = `Request ${request + 1} needed the result from request ${source + 1}, so VCTX brought back all ${format(resultSize(source))} tokens, word for word. ${after === before ? "The total barely moved." : `That took its total from ${before}% to ${after}%.`}`;
      finish();
    }, { signal });
    for (const { canvas } of views) {
      const leave = () => { pointed = 0; draw(); };
      canvas.addEventListener("pointermove", event => {
        const box = canvas.getBoundingClientRect();
        const next = Math.max(1, Math.min(shown, Math.ceil((event.clientX - box.left) / box.width * requests)));
        if (next === pointed) return;
        pointed = next;
        draw();
      }, { signal });
      canvas.addEventListener("pointerleave", leave, { signal });
      canvas.addEventListener("pointercancel", leave, { signal });
    }

    calculate();
    // Runs by itself the first time the costs come into view.
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      if (!timer && shown === 1) play();
    }, { threshold: .5 });
    if (still.matches) finish();
    else {
      shown = 1;
      recall.disabled = true;
      draw();
      seen.observe(find("costs"));
    }
    const resize = new ResizeObserver(draw);
    resize.observe(this);

    signal.addEventListener("abort", () => {
      clearInterval(timer);
      seen.disconnect();
      resize.disconnect();
    }, { once: true });
  }

  disconnectedCallback() { this.lifecycle?.abort(); }
}

customElements.define("cache-session", CacheSession);
