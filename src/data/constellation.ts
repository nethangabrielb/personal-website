export const starLimit = 5;
export const tones = ["#4469c4", "#8058ba", "#c2643c", "#117e83", "#bb5084"];
export const sites = 32;

// A fixed set of slightly irregular positions keeps the drawing legible even
// after years of contributions. Each article gets a different arrangement.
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
