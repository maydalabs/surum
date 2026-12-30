import { test } from "node:test";
import assert from "node:assert/strict";
import { init, reduce, paths, current, previous } from "../lib/model.ts";

const probe = (attempt, result = "ok", release = current) => ({
  kind: "probe",
  attempt,
  result,
  release,
});
const built = { kind: "built" };
const timeout = { kind: "timeout" };
const retry = { kind: "retry" };
const swap = { kind: "switch" };
const spike = { kind: "spike" };
const rollback = { kind: "rollback" };
const play = (events) => events.reduce(reduce, init);

test("Build, verification and traffic switch are separate decisions", () => {
  assert.equal(reduce(init, probe(1)), init);
  const checking = reduce(init, built);
  assert.equal(reduce(checking, swap), checking);
  const ready = reduce(checking, probe(1));
  assert.equal(ready.phase, "ready");
  assert.equal(ready.active, previous);
  assert.equal(ready.switches, 0);
  assert.equal(reduce(ready, swap).active, current);
});

test("Success and failure for other versions cannot validate this release", () => {
  const stale = play(paths.late.slice(0, 2));
  assert.equal(stale.phase, "stale");
  assert.equal(stale.ignored, 1);
  assert.equal(reduce(stale, swap), stale);
  const other = reduce(stale, probe(1, "bad", 17));
  assert.equal(other.phase, "stale");
  assert.equal(other.ignored, 2);
  assert.equal(reduce(other, probe(1)).phase, "ready");
});

test("A failed check keeps v41 in service even if a success arrives later", () => {
  const failed = play(paths.failed);
  assert.equal(failed.phase, "failed");
  assert.equal(failed.active, previous);
  for (const event of [probe(1), retry, swap, rollback])
    assert.equal(reduce(failed, event), failed);
});

test("Timeout requires a fresh attempt before accepting a response", () => {
  const waiting = play([built, timeout]);
  assert.equal(waiting.phase, "unknown");
  assert.equal(reduce(waiting, probe(1)), waiting);
  assert.equal(reduce(waiting, probe(2)), waiting);
  assert.equal(reduce(waiting, swap), waiting);
  const checking = reduce(waiting, retry);
  assert.equal(checking.attempt, 2);
  assert.equal(reduce(checking, retry), checking);
  assert.equal(reduce(checking, timeout), checking);
  assert.equal(
    reduce(checking, { kind: "timeout", attempt: 2 }).phase,
    "unknown",
  );
});

test("On v42 only the active attempt can pass or fail a check", () => {
  const checking = play(paths.lost.slice(0, 3));
  for (const attempt of [1, 3]) {
    for (const result of ["ok", "bad"]) {
      const mismatch = reduce(checking, probe(attempt, result));
      assert.equal(mismatch.phase, "expired");
      assert.equal(mismatch.ignored, 1);
      assert.equal(reduce(mismatch, swap), mismatch);
      assert.equal(reduce(mismatch, probe(2)).phase, "ready");
      assert.equal(reduce(mismatch, probe(2, "bad")).phase, "failed");
    }
  }
});

test("Only an incident on the live release enables rollback", () => {
  const pending = play([built, probe(1)]);
  assert.equal(reduce(pending, spike), pending);
  assert.equal(reduce(pending, rollback), pending);
  const live = reduce(pending, swap);
  assert.equal(reduce(live, rollback), live);
  const alert = reduce(live, spike);
  assert.equal(alert.phase, "degraded");
  assert.equal(alert.active, current);
  assert.equal(alert.switches, 1);
  assert.equal(reduce(alert, swap), alert);
  const rolled = reduce(alert, rollback);
  assert.equal(rolled.phase, "rolled");
  assert.equal(rolled.active, previous);
  assert.equal(rolled.switches, 2);
});

test("A rolled-back release cannot re-enter service through a replay", () => {
  const rolled = play(paths.rollback);
  for (const ev of Object.values(paths).flat())
    assert.equal(reduce(rolled, ev), rolled);
});

test("All five paths tolerate duplicated events without extra traffic changes", () => {
  const expected = {
    healthy: ["live", current, 1],
    late: ["live", current, 1],
    lost: ["live", current, 1],
    failed: ["failed", previous, 0],
    rollback: ["rolled", previous, 2],
  };
  for (const [mode, end] of Object.entries(expected)) {
    const events = paths[mode];
    for (const replay of [events, events.flatMap((e) => [e, e])]) {
      const { phase, active, switches } = play(replay);
      assert.deepEqual([phase, active, switches], end, mode);
    }
  }
});

test("All 1,771,561 six-event sequences preserve verification and routing invariants", () => {
  const events = [
    built,
    swap,
    probe(1, "ok", previous),
    probe(1),
    probe(1, "bad"),
    probe(2),
    probe(2, "bad"),
    timeout,
    retry,
    spike,
    rollback,
  ];
  let count = 0;
  function walk(s, depth) {
    if (depth === 0) {
      count++;
      return;
    }
    for (const e of events) {
      const n = reduce(s, e);
      if (n.active !== s.active) {
        assert.equal(n.switches, s.switches + 1);
        if (n.active === current) {
          assert.equal(e.kind, "switch");
          assert.equal(s.phase, "ready");
        } else {
          assert.equal(n.active, previous);
          assert.equal(e.kind, "rollback");
          assert.equal(s.phase, "degraded");
        }
      } else {
        assert.equal(n.switches, s.switches);
      }
      if (n.phase === "ready" && s.phase !== "ready")
        assert.ok(
          e.kind === "probe" &&
            e.result === "ok" &&
            e.release === current &&
            e.attempt === s.attempt,
        );
      assert.ok(n.switches <= 2);
      walk(n, depth - 1);
    }
  }
  walk(init, 6);
  assert.equal(count, 1771561);
});
