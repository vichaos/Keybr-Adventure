import assert from "node:assert/strict";
import { test } from "node:test";
import {
  newSaveId,
  readProgress,
  recordRound,
  startRound,
  typeKey,
} from "./game.mjs";

test("a mistake keeps the current letter and the next correct key recovers", () => {
  let round = startRound("at");
  round = typeKey(round, "x", 100);
  assert.equal(round.index, 0);
  assert.equal(round.mistake, true);
  round = typeKey(round, "A", 400);
  assert.equal(round.index, 1);
  assert.equal(round.mistake, false);
  assert.deepEqual(round.steps[0], {
    codePoint: 97,
    timeToType: 300,
    typo: true,
  });
});

test("finishing earns one star regardless of time or mistakes", () => {
  let round = typeKey(startRound("a"), "z", 10);
  round = typeKey(round, "a", 20_000);
  const progress = recordRound(readProgress(null), round);
  assert.equal(progress.stars, 1);
  assert.deepEqual(readProgress(JSON.stringify(progress)), progress);
});

test("an unfinished round cannot earn a star", () => {
  const progress = readProgress(null);
  assert.equal(recordRound(progress, startRound("at")), progress);
});

test("bad saved progress starts a fresh game", () => {
  for (const value of ["{", "null", '{"stars":1,"history":[[null]]}']) {
    assert.deepEqual(readProgress(value), { stars: 0, history: [] });
  }
});

test("save IDs can be generated without the secure-context randomUUID API", () => {
  const httpCrypto = { getRandomValues: crypto.getRandomValues.bind(crypto) };
  const first = newSaveId(httpCrypto);
  assert.match(
    first,
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
  );
  assert.notEqual(newSaveId(httpCrypto), first);
});
