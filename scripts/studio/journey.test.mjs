import assert from "node:assert/strict";
import test from "node:test";

import { camera, orbit, timing } from "../../src/data/journey.ts";
import { journeyScore, starScore } from "../../src/scripts/star-sound.ts";

test("every child starts inside its parent, follows its centre and fills the same viewport", () => {
  for (let count = 1; count <= 44; count++) for (let i = 0; i < count; i++) {
    const slot = orbit(i, count);
    assert.ok(slot.x >= slot.scale * 120 && slot.x <= 240 - slot.scale * 120);
    assert.ok(slot.y >= slot.scale * 60 && slot.y <= 120 - slot.scale * 60);
    const start = camera(slot, 0);
    assert.deepEqual(start.wide, {x:120,y:60,scale:1});
    assert.deepEqual(start.close,slot);
    const end = camera(slot, 1);
    assert.deepEqual(end.close,{x:120,y:60,scale:1});
    for (const t of [.1,.35,.5,.8,1]) {
      const { wide, close } = camera(slot,t);
      assert.ok(Math.abs(wide.x + (slot.x-120)*wide.scale-close.x) < .001);
      assert.ok(Math.abs(wide.y + (slot.y-60)*wide.scale-close.y) < .001);
    }
  }
});

test("a longer journey stays under four seconds and replays the original five notes in order", () => {
  const stars = [203,31,184,97,150].map(x => ({x,y:50}));
  for (const depth of [1,2,3,4,8]) {
    const plan = timing(depth);
    assert.ok(plan.total >= 2000 && plan.total <= 4000);
    const score = journeyScore(stars,plan.notes,plan.arrivals);
    for (const [i,star] of stars.entries()) {
      const original = starScore(i,star.x)[0];
      assert.ok(score.some(v => v.hz === original.hz && v.pan === original.pan && v.delay === plan.notes[i]/1000));
    }
    assert.ok(score.reduce((sum,v) => sum+v.volume,0) < .75);
  }
  assert.ok(timing(1).total < timing(4).total);
});
