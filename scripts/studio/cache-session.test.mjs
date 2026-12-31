import assert from "node:assert/strict";
import test from "node:test";

import { cost, nextRecall, plans, requests, simulate, summary } from "../../src/data/cache-session.ts";

test("the homepage session backs up what the page says about trimming", () => {
  const session = simulate(.05);
  assert.deepEqual(plans.map(plan => cost(session, plan)), [100, 102, 74]);
  assert.equal(summary(session), "Trimming sends 61% less text and saves nothing. VCTX costs 26% less.");
});

test("every request is billed for its cached and new text, at any price on the slider", () => {
  for (let price = 2; price <= 20; price++) {
    const session = simulate(price / 100);
    for (const plan of plans) {
      assert.equal(session[plan].length, requests);
      let bill = 0;
      for (const step of session[plan]) {
        assert.ok(step.cached >= 0 && step.cached <= step.prompt);
        bill += price / 100 * step.cached + step.prompt - step.cached;
        assert.ok(Math.abs(step.bill - bill) < .001);
      }
    }
  }
});

test("old results can be brought back once each, until nothing is left to ask for", () => {
  let recalls = {};
  let session = simulate(.05);
  for (let found; (found = nextRecall(session, recalls)); session = simulate(.05, recalls)) {
    assert.ok(!Object.values(recalls).includes(found.source));
    assert.ok(found.source < session.vctx[found.request - 1].folded);
    recalls = { ...recalls, [found.request]: found.source };
  }
  assert.ok(Object.keys(recalls).length > 3);
  assert.ok(cost(session, "vctx") > cost(simulate(.05), "vctx"));
});
