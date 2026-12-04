import assert from "node:assert/strict";
import { test } from "node:test";
import {
  newSaveId,
  practiceLetters,
  readProgress,
  recordRound,
  recordRoundResult,
  roundStats,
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
    assert.deepEqual(readProgress(value), {
      stars: 0,
      history: [],
      letterCount: 3,
      recentRounds: [],
    });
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

test("eight qualifying rounds within the last ten unlock exactly one letter", () => {
  const steps = (timeToType, errors = 0) =>
    Array.from({ length: 11 }, (_, index) => ({
      codePoint: 97,
      timeToType: index === 0 ? 0 : timeToType,
      typo: index < errors,
    }));
  const accurate = steps(1_500, 1);
  const inaccurate = steps(1_000, 2);
  const slow = steps(1_501);
  assert.deepEqual(roundStats(accurate), { accuracy: 10 / 11, wpm: 8 });
  const apply = (progress, round) =>
    recordRoundResult(progress, round, progress.letterCount);
  let progress = readProgress(null);
  assert.equal(practiceLetters(progress.letterCount), "asd");
  for (const round of [
    accurate,
    inaccurate,
    slow,
    inaccurate,
    ...Array(6).fill(accurate),
  ]) {
    progress = apply(progress, round);
    assert.equal(progress.letterCount, 3);
  }
  assert.equal(progress.stars, 10);
  assert.deepEqual(readProgress(JSON.stringify(progress)), progress);
  progress = apply(progress, accurate);
  assert.equal(progress.letterCount, 3);
  assert.equal(progress.recentRounds.length, 10);
  progress = apply(progress, accurate);
  assert.equal(practiceLetters(progress.letterCount), "asde");
  assert.deepEqual(progress.recentRounds, []);
  progress = recordRoundResult(progress, accurate, 3);
  assert.equal(progress.letterCount, 4);
  assert.deepEqual(progress.recentRounds, []);
});

test("previously unlocked letters carry over to the new rules", () => {
  const oldSave = readProgress('{"stars":6,"history":[]}');
  assert.equal(practiceLetters(oldSave.letterCount), "asden");
  assert.equal(oldSave.stars, 6);
  assert.deepEqual(oldSave.recentRounds, []);
});
