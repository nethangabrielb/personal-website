import { tones } from "@/data/constellation";
import { camera, orbit, type SkyFrame, type SkyNode, timing, type View } from "@/data/journey";
import { journeyScore, type starSound } from "@/scripts/star-sound";

function element<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}) {
  const item = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attrs)) item.setAttribute(key, String(value));
  return item;
}

function pose({ x, y, scale }: ReturnType<typeof orbit>) {
  return `translate(${x} ${y}) scale(${scale}) translate(-120 -60)`;
}

// Draw a small spiral for a galaxy and a field of luminous knots for a cluster.
// Each has twelve lights; only the owner's branch needs fully rendered children.
function miniature(node: SkyNode, index: number, selected: boolean) {
  const group = element("g", { color: tones[(node.level + index) % tones.length], fill: "currentColor" });
  if (node.stars) {
    group.append(element("polyline", {
      points: node.stars.map(p => `${p.x},${p.y}`).join(" "), fill: "none", stroke: "currentColor",
      "stroke-width": 1, "stroke-opacity": .65, "vector-effect": "non-scaling-stroke",
    }));
    node.stars.forEach(({x, y}, i) => {
      const fill = selected ? tones[i] : "currentColor";
      group.append(element("circle", {cx:x, cy:y, r:9, fill, opacity:.12}), element("circle", {cx:x, cy:y, r:5, fill}));
    });
    return group;
  }
  const spiral = node.level === 1;
  const tilt = Math.sin(index * 13.9 + node.level) * 19;
  const centre = element("g", {transform: `translate(120 60) rotate(${tilt}) scale(${index % 2 ? -1 : 1} 1)`});
  group.append(centre);
  if (spiral) {
    for (const angle of [0,180]) {
      centre.append(element("path", { d: "M0 0 C-12 -22 -72 -4 -48 19 S60 39 92 -4",
        transform: `rotate(${angle})`, fill: "none", stroke: "currentColor", "stroke-width": 2.4, opacity: .48 }));
    }
  }
  for (let i = 0; i < 12; i++) {
    const angle = spiral ? (i % 2) * Math.PI + 3.8 - Math.floor(i / 2) * .71 : i * 2.4 + index * 1.7;
    const distance = spiral ? 22 + Math.floor(i / 2) * 13 : 90 * Math.sqrt((i + .5) / 12);
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance * (.42 + .07 * Math.sin(index));
    const cloud = element("g", { transform: `translate(${x} ${y})`, fill: spiral ? "currentColor" : tones[(i + index) % tones.length] });
    const size = (spiral ? 4 : 5.5) + Math.cos(i * 2.1 + index);
    cloud.append(element("circle", {r: size * 2.7, opacity: .14}), element("circle", {r: size}));
    if (node.level > 2) cloud.append(element("circle", {cx:8, cy:-6, r:2.7}));
    centre.append(cloud);
  }
  centre.append(element("circle", {r:21,opacity:.1}), element("circle", {r:11,opacity:.22}),
    element("path", {d:"M0 -14 Q2 -2 12 0 Q2 2 0 14 Q-2 2 -12 0 Q-2 -2 0 -14"}));
  return group;
}

function scene({ nodes, focus }: SkyFrame) {
  const layer = element("g");
  const siblings = element("g", { opacity: .72 });
  const beacon = element("circle", { fill: "none", stroke: "currentColor", "stroke-width": .75, opacity: 0 });
  layer.append(siblings);
  nodes.forEach((node, i) => {
    const selected = i === focus;
    const slot = orbit(i, nodes.length);
    const drawing = miniature(node, i, selected);
    drawing.setAttribute("transform", pose(slot));
    (selected ? layer : siblings).append(drawing);
    if (selected) {
      beacon.setAttribute("cx", String(slot.x));
      beacon.setAttribute("cy", String(slot.y));
      layer.append(beacon);
    }
  });
  return { layer, siblings, beacon, slot: orbit(Math.max(0,focus), Math.max(1,nodes.length)) };
}

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const names = ["Your constellation", "Your galaxy", "Your galaxy cluster", "Your supercluster"];

export function renderCosmos(button: HTMLButtonElement, status: Element, view: View,
  sound: ReturnType<typeof starSound>, signal: AbortSignal, justCompleted: boolean) {
  const layers = view.frames.map(scene);
  const sky = button.querySelector<SVGGElement>("[data-cosmos]")!;
  sky.replaceChildren(...layers.map(frame => frame.layer));
  if (view.frames[0].focus < 0) return;

  button.setAttribute("aria-describedby", status.id);
  button.removeAttribute("aria-keyshortcuts");
  const dust = button.querySelector<SVGGElement>("[data-field]")!;
  const mine = button.querySelector<SVGGElement>("[data-mine]")!;
  const stars = mine.querySelectorAll<SVGGElement>("[data-point]");
  const lines = mine.querySelectorAll("line");
  const action = button.querySelector("[data-action]")!;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const depth = layers.length;
  const plan = timing(depth);
  let frame = 0;
  let inward = false;

  // The outgoing and incoming scenes share a camera. Reversing time follows
  // the exact same positions back out rather than jumping to the overview.
  function paint(position: number, replay = Infinity) {
    const index = Math.min(Math.floor(position), depth - 1);
    const t = position - index;
    const { slot, siblings, beacon } = layers[index];
    const { wide, close } = camera(slot, t);
    const blend = clamp((t - .25) / .65);
    layers.forEach(({layer, siblings, beacon}, i) => {
      layer.style.display = i === index || i === index + 1 ? "" : "none";
      if (i !== index + 1) return;
      siblings.style.opacity = ".72";
      beacon.style.opacity = "0";
      layer.setAttribute("transform", pose(close));
      layer.style.opacity = String(blend);
    });
    const layer = layers[index].layer;
    layer.setAttribute("transform", pose(wide));
    layer.style.opacity = String(1 - blend);
    siblings.style.opacity = String(.72 * (1 - clamp(t * 2)));
    beacon.setAttribute("r", String((30 + t * 90) * slot.scale));
    beacon.style.opacity = String(Math.sin(Math.PI * clamp(t * 2)) * .42);
    const drift = Math.sin(t * Math.PI) * .12;
    dust.setAttribute("transform", pose({ x:120 + (120-slot.x)*drift, y:60 + (60-slot.y)*drift, scale:1 + drift }));
    mine.setAttribute("transform", pose(close));
    mine.style.opacity = String(index === depth - 1 ? blend : 0);
    stars.forEach((star, i) => {
      const elapsed = replay - plan.notes[i];
      const glow = Math.sin(Math.PI * clamp(elapsed / 320));
      star.style.opacity = String(.18 + .82 * clamp((elapsed + 40) / 100));
      star.style.filter = glow > .001 ? `drop-shadow(0 0 ${glow * 4}px currentColor)` : "";
      if (i) {
        const line = lines[i-1];
        line.style.strokeDasharray = "1";
        line.style.strokeDashoffset = String(1 - clamp((elapsed + 175) / 175));
      }
    });
    return names[view.frames[index].nodes[view.frames[index].focus].level] ?? "Your cosmos";
  }

  function finish() {
    cancelAnimationFrame(frame);
    frame = 0;
    paint(inward ? depth : 0);
    button.removeAttribute("aria-keyshortcuts");
    action.textContent = inward ? "Return to cosmos" : "Find my stars";
    status.textContent = inward ? "These are your five stars." : "Your constellation is part of this sky.";
    status.removeAttribute("aria-busy");
  }

  function skip() {
    if (!frame) return;
    sound.silence();
    finish();
  }

  function fly(enter: boolean, settling = false) {
    inward = enter;
    if (!settling) sound.silence();
    if (motion.matches) {
      if (enter) sound.play(journeyScore(view.mine, plan.notes.map(t => t - plan.travel), []));
      finish();
      return;
    }
    const duration = settling ? 1250 : enter ? plan.total : plan.travel;
    const start = performance.now() + (settling ? 500 : 0);
    if (enter) sound.play(journeyScore(view.mine, plan.notes, plan.arrivals));
    action.textContent = "Skip journey";
    button.setAttribute("aria-keyshortcuts", "Escape");
    status.setAttribute("aria-busy", "true");
    const tick = (now: number) => {
      const elapsed = Math.max(0, now - start);
      if (elapsed >= duration) return finish();
      const position = depth * (enter ? clamp(elapsed / plan.travel) : 1 - elapsed / duration);
      const stage = paint(position, enter ? elapsed : Infinity);
      const label = settling ? "Joining the cosmos…" : stage;
      if (status.textContent !== label) status.textContent = label;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }

  signal.addEventListener("abort", () => cancelAnimationFrame(frame), { once: true });
  motion.addEventListener("change", skip, {signal});
  window.addEventListener("pagehide", skip, {signal});
  button.addEventListener("keydown", event => { if (event.key === "Escape") skip(); }, {signal});
  if (justCompleted) {
    paint(depth);
    fly(false, true);
  } else finish();
  return () => frame ? skip() : fly(!inward);
}
