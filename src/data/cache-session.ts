// A made-up agent session, billed the way prompt caching works: the unchanged start of a
// request costs `reread`, and everything after the first change costs full price.
export const requests = 90;
const instructions = 12000;
const recent = 8; // requests VCTX always leaves in place
const trimAfter = 3; // requests before "trim every time" drops a result
const noteSize = 0.12; // what a folded request still takes up

export const plans = ["keep", "trim", "vctx"] as const;
export type Plan = typeof plans[number];
export interface Step { prompt: number; cached: number; bill: number; folded: number }
export type Session = Record<Plan, Step[]>;
/** Request number → the earlier request whose result it needs again. */
export type Recalls = Record<number, number>;

const history = (() => {
  let seed = 5;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  return Array.from({ length: requests }, () => ({
    said: 150 + Math.floor(random() * 250),
    result: Math.floor(200 + random() * random() * 3600),
  }));
})();

export const resultSize = (request: number) => history[request].result;

function sum(from: number, to: number, size: (request: number) => number) {
  let total = 0;
  for (let i = from; i < to; i++) total += size(i);
  return total;
}

export function simulate(reread: number, recalls: Recalls = {}): Session {
  const session: Session = { keep: [], trim: [], vctx: [] };
  const bill: Record<Plan, number> = { keep: 0, trim: 0, vctx: 0 };
  const full = (i: number) => history[i].said + history[i].result;
  const recalled = (i: number) => full(i) + (recalls[i] === undefined ? 0 : resultSize(recalls[i]));
  const send = (plan: Plan, prompt: number, cached: number, folded = 0) => {
    bill[plan] += reread * cached + prompt - cached;
    session[plan].push({ prompt, cached, bill: bill[plan], folded });
  };

  let folded = 0;
  let sinceFold = 0;
  let notes = 0;
  for (let n = 1; n <= requests; n++) {
    const everything = instructions + sum(0, n, full);
    send("keep", everything, n > 1 ? everything - full(n - 1) : 0);

    // Trim: each request replaces one more old result with a short placeholder.
    const trimmed = Math.max(0, n - trimAfter);
    const small = (i: number) => history[i].said + 30;
    const unchanged = trimmed
      ? instructions + sum(0, trimmed - 1, small) + history[trimmed - 1].said
      : instructions + sum(0, n - 1, full);
    send("trim", instructions + sum(0, trimmed, small) + sum(trimmed, n, full), n > 1 ? unchanged : 0);

    // VCTX: fold old requests together, once the expected saving covers rewriting what follows them.
    sinceFold++;
    const edge = Math.max(folded, n - recent);
    const cold = sum(folded, edge, recalled);
    const hot = sum(edge, n, recalled);
    const note = Math.ceil(cold * noteSize);
    const front = instructions + notes;
    const fold = cold > 0 && reread * (cold - note) * sinceFold / 2 >= (1 - reread) * (note + hot);
    if (fold) {
      notes += note;
      folded = edge;
      sinceFold = 0;
    }
    const prompt = instructions + notes + sum(folded, n, recalled);
    send("vctx", prompt, fold ? front : n > 1 ? prompt - recalled(n - 1) : 0, folded);
  }
  return session;
}

const last = (session: Session, plan: Plan) => session[plan][requests - 1];

/** Final cost as a percentage of keeping everything. */
export const cost = (session: Session, plan: Plan) =>
  Math.round(last(session, plan).bill / last(session, "keep").bill * 100);

/** The next request that could need something VCTX has already put away, and the largest such result. */
export function nextRecall(session: Session, recalls: Recalls): { request: number; source: number } | undefined {
  const used = Object.values(recalls);
  const previous = Math.max(0, ...Object.keys(recalls).map(Number));
  for (let request = Math.max(40, previous + 6); request < requests; request++) {
    let source = -1;
    for (let i = 0; i < session.vctx[request - 1].folded; i++) {
      if (!used.includes(i) && (source < 0 || resultSize(i) > resultSize(source))) source = i;
    }
    if (source >= 0) return { request, source };
  }
}

export function summary(session: Session) {
  const sent = (plan: Plan) => session[plan].reduce((total, { prompt }) => total + prompt, 0);
  const less = Math.round((1 - sent("trim") / sent("keep")) * 100);
  const trim = cost(session, "trim");
  const vctx = cost(session, "vctx");
  const trimming = trim > 102 ? `Trimming sends ${less}% less text and still costs ${trim - 100}% more.`
    : trim >= 98 ? `Trimming sends ${less}% less text and saves ${trim < 100 ? "almost " : ""}nothing.`
    : `At this price, trimming works: it costs ${100 - trim}% less.`;
  return `${trimming} ${vctx < 100 ? `VCTX costs ${100 - vctx}% less.`
    : vctx === 100 ? "VCTX breaks even." : `VCTX costs ${vctx - 100}% more.`}`;
}
