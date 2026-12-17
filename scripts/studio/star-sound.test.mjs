import assert from "node:assert/strict";
import test from "node:test";

import { starScore } from "../../src/scripts/star-sound.ts";

test("star tones ascend, follow placement, and resolve only on the fifth star", () => {
  const sequence = Array.from({ length: 5 }, (_, i) => starScore(i, 0));
  assert.ok(sequence.every((notes, i) => !i || notes[0].hz > sequence[i - 1][0].hz));
  assert.ok(sequence[0][0].pan < 0 && starScore(0, 240)[0].pan > 0);
  assert.ok(sequence[4].length > sequence[3].length);
  assert.deepEqual(starScore(5, 120), []);
  const voices = sequence.flat();
  // Upper bound even if every voice peaks at once during rapid taps.
  assert.ok(voices.reduce((sum, voice) => sum + voice.volume, 0) < .65);
  assert.ok(voices.every(v => v.attack > 0 && v.attack < v.duration && v.delay + v.duration < 4));
});
