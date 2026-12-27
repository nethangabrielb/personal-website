import type { Point } from "./constellation";

type Shape = [x: number, y: number][][];

// Each project's constellation hints at what it does, in a 96 × 64 field.
const shapes: Record<string, Shape> = {
  // The letter pi.
  "pi-vctx": [[[16, 20], [36, 15], [62, 15], [82, 11]], [[36, 15], [30, 52]], [[62, 15], [63, 44], [74, 52]]],
  // One session split between two models, then joined again.
  "pi-orchestrate": [[[12, 32], [46, 12], [84, 32], [50, 52], [12, 32]]],
  // A change and everything it reaches.
  "diff-radius": [[[18, 12], [46, 33], [82, 18]], [[14, 48], [46, 33], [74, 54]], [[46, 33], [52, 6]]],
  // An anvil.
  "qwen4-ad107-forge": [[[10, 16], [84, 16], [60, 32], [68, 52], [30, 52], [38, 32], [10, 16]]],
  // Angle brackets.
  devlog: [[[34, 12], [12, 32], [34, 52]], [[62, 12], [84, 32], [62, 52]]],
  // A pair of scales.
  "calibrate-ai": [[[18, 22], [48, 12], [78, 18]], [[48, 12], [48, 54]], [[18, 22], [8, 42], [28, 42], [18, 22]], [[78, 18], [68, 38], [88, 38], [78, 18]]],
  // A bird in flight.
  chirper: [[[8, 20], [34, 32], [48, 8], [58, 30], [86, 24], [62, 44], [40, 54], [34, 32]]],
  // A beetle.
  "leet-bug": [[[48, 10], [66, 24], [64, 44], [48, 56], [32, 44], [30, 24], [48, 10]], [[66, 24], [84, 14]], [[30, 24], [12, 14]], [[64, 44], [82, 52]], [[32, 44], [14, 52]]],
};

// A project without its own drawing still gets an N, for Nethan.
const fallback: Shape = [[[24, 52], [28, 12], [66, 50], [72, 10]]];

export function projectStars(slug: string) {
  const lines = (shapes[slug] ?? fallback).map((line) => line.map(([x, y]): Point => ({ x, y })));
  const stars = [...new Map(lines.flat().map((star) => [`${star.x},${star.y}`, star])).values()];
  return { lines, stars };
}
