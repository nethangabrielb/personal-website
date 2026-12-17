import type { Point } from "./constellation";

export type SkyNode = { level: number; stars?: Point[] };
export type SkyFrame = { nodes: SkyNode[]; focus: number };
export type View = { frames: SkyFrame[]; mine: Point[]; dust: number[] };
type Pose = Point & { scale: number };

// Completion order is the persistent index. Folding contiguous groups of 12
// leaves every existing group intact when a new signature arrives. Send only
// the overview and the branch containing this reader, not the whole archive.
export function framesFor(drawings: Point[][], owner: number) {
  const frames: SkyFrame[] = [];

  function visit(start: number, end: number, level: number) {
    const frame: SkyFrame = { nodes: [], focus: -1 };
    frames.push(frame);
    let next;
    for (let index = start; index < end;) {
      while (12 ** level > end - index) level--;
      const stop = index + 12 ** level;
      if (index <= owner && owner < stop) {
        frame.focus = frame.nodes.length;
        if (level) next = { index, stop, level: level - 1 };
      }
      frame.nodes.push(level ? { level } : { level, stars: drawings[index] });
      index = stop;
    }
    if (next) visit(next.index, next.stop, next.level);
  }

  let level = 0;
  while (12 ** (level + 1) <= drawings.length) level++;
  visit(0, drawings.length, level);
  return frames;
}

// A golden-angle spiral keeps the field organic without randomising the
// return route. Leave enough margin for an entire 240 × 120 child scene.
export function orbit(index: number, count: number): Pose {
  if (count === 1) return { x: 120, y: 60, scale: .68 };
  const angle = index * Math.PI * (3 - Math.sqrt(5)) + .45;
  const scale = .63 / Math.sqrt(count);
  const radius = Math.sqrt((index + .36) / count) * (1 - scale);
  return {
    x: 120 + Math.cos(angle) * radius * 120,
    y: 60 + Math.sin(angle) * radius * 60,
    scale,
  };
}

// Both views share the same focal point throughout the zoom, including in reverse.
export function camera(slot: Pose, fraction: number) {
  const t = fraction * fraction * (3 - 2 * fraction);
  const scale = slot.scale ** (1 - t);
  const x = slot.x + (120 - slot.x) * t;
  const y = slot.y + (60 - slot.y) * t;
  const zoom = scale / slot.scale;
  return {
    wide: { x: x + (120 - slot.x) * zoom, y: y + (60 - slot.y) * zoom, scale: zoom },
    close: { x, y, scale },
  };
}

export function timing(depth: number) {
  const travel = Math.min(2650, 540 + 550 * depth);
  const arrivals = Array.from({length:depth}, (_, i) => i * travel / depth);
  const notes = Array.from({length:5}, (_, i) => travel + i * 190);
  return { travel, arrivals, notes, total: travel + 1120 };
}
