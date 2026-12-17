export const starLimit = 5;
export const tones = ["#4469c4", "#8058ba", "#c2643c", "#117e83", "#bb5084"];
export const sites = 32;

export type Point = { x: number; y: number };

export function fits(point: Point, path: Point[]) {
  return Number.isInteger(point?.x) && Number.isInteger(point?.y) &&
    point.x >= 9 && point.x <= 231 && point.y >= 9 && point.y <= 111 &&
    path.every(other => Math.hypot(other.x - point.x, other.y - point.y) >= 14);
}

// A second tap on the same spot still creates a distinct, connected star.
export function place(target: Point, path: Point[]): Point {
  const point = {
    x: Math.max(9, Math.min(231, Math.round(target.x))),
    y: Math.max(9, Math.min(111, Math.round(target.y))),
  };
  if (fits(point, path)) return point;
  let closest = { x: 0, y: 0 };
  let distance = Infinity;
  for (let x = 10; x <= 230; x += 5) {
    for (let y = 10; y <= 110; y += 5) {
      const gap = Math.hypot(x - point.x, y - point.y);
      if (gap < distance && fits({ x, y }, path)) {
        closest = { x, y };
        distance = gap;
      }
    }
  }
  return closest;
}

// The previous shared grid is now the dust behind personal drawings.
export function positions(page: string) {
  let seed = 1;
  for (const char of page) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
  const jitter = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed / 4294967296 - .5) * 15;
  };
  return Array.from({ length: sites }, (_, index) => ({
    x: Math.round(15 + index % 8 * 30 + jitter()),
    y: Math.round(15 + Math.floor(index / 8) * 30 + jitter()),
  }));
}

export function light(sky: number[], site: number, turn: number) {
  // Two visitors can choose the same empty point before either save finishes.
  let index = site;
  if (sky[index] && sky.includes(0)) {
    while (sky[index]) index = (index + 1) % sites;
  }
  const next = sky.slice();
  next[index] = sky[index] ? sky[index] % tones.length + 1 : (turn + index) % tones.length + 1;
  return next;
}
