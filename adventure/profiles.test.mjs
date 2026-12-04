import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { openProfiles } from "./profiles.mjs";

const steps = [{ codePoint: 97, timeToType: 250, typo: false }];

test("profiles keep separate scores and history after reopening SQLite", () => {
  const directory = mkdtempSync(join(tmpdir(), "keybr-profiles-"));
  const filename = join(directory, "adventure.sqlite");
  try {
    let store = openProfiles(filename);
    const pip = store.create("Pip");
    const luna = store.create("Luna");
    store.saveRound(pip.id, randomUUID(), steps);
    store.close();
    store = openProfiles(filename);
    try {
      assert.deepEqual(store.list(), [pip, luna]);
      assert.deepEqual(store.progress(pip.id), {
        stars: 1,
        history: [steps],
        letterCount: 3,
        recentRounds: [],
      });
      assert.deepEqual(store.progress(luna.id), {
        stars: 0,
        history: [],
        letterCount: 3,
        recentRounds: [],
      });
    } finally {
      store.close();
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("retrying a round or importing the same browser save cannot duplicate stars", () => {
  const store = openProfiles(":memory:");
  try {
    const { id } = store.create("Pip");
    const roundId = randomUUID();
    const importId = randomUUID();
    store.saveRound(id, roundId, steps);
    store.saveRound(id, roundId, steps);
    const legacy = { stars: 12, history: [steps] };
    store.importProgress(id, importId, legacy);
    assert.deepEqual(store.importProgress(id, importId, legacy), {
      stars: 13,
      history: [steps, steps],
      letterCount: 7,
      recentRounds: [],
    });
    const other = store.create("Luna");
    assert.equal(store.importProgress(other.id, importId, legacy), null);
  } finally {
    store.close();
  }
});

test("the qualification window and unlocked letters persist in SQLite", () => {
  const store = openProfiles(":memory:");
  try {
    const { id } = store.create("Pip");
    const good = Array.from({ length: 11 }, (_, index) => ({
      codePoint: 97,
      timeToType: index === 0 ? 0 : 1_000,
      typo: false,
    }));
    const first = randomUUID();
    store.saveRound(id, first, good, 3);
    store.saveRound(id, first, good, 3);
    assert.deepEqual(store.progress(id).recentRounds, [true]);
    for (let round = 2; round <= 7; round++) {
      store.saveRound(id, randomUUID(), good, 3);
      assert.equal(store.progress(id).letterCount, 3);
      assert.equal(store.progress(id).recentRounds.length, round);
    }
    store.saveRound(id, randomUUID(), good, 3);
    assert.equal(store.progress(id).letterCount, 4);
    store.saveRound(id, randomUUID(), good, 3);
    assert.deepEqual(store.progress(id).recentRounds, []);
    assert.equal(store.progress(id).stars, 9);
  } finally {
    store.close();
  }
});

test("garden friends unlock at their chapter and keep one spot after reopening SQLite", () => {
  const directory = mkdtempSync(join(tmpdir(), "keybr-garden-"));
  const filename = join(directory, "adventure.sqlite");
  try {
    let store = openProfiles(filename);
    const { id } = store.create("Pip");
    const other = store.create("Luna");
    assert.equal(store.placeFriend(id, 1, 1), "locked");
    assert.equal(store.placeFriend(id, 0, 0), "saved");
    for (let index = 0; index < 3; index++)
      store.saveRound(id, randomUUID(), steps);
    assert.equal(store.placeFriend(id, 1, 0), "occupied");
    assert.equal(store.placeFriend(id, 1, 1), "saved");
    assert.equal(store.placeFriend(id, 0, 2), "saved");
    assert.equal(store.placeFriend(id, 0, 2), "saved");
    store.close();
    store = openProfiles(filename);
    try {
      assert.deepEqual(store.garden(id), [
        { chapter: 0, slot: 2 },
        { chapter: 1, slot: 1 },
      ]);
      assert.deepEqual(store.garden(other.id), []);
      assert.equal(store.placeFriend(other.id, 1, 1), "locked");
    } finally {
      store.close();
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("chapter eggs are unique, retryable, and saved with the fusion", () => {
  const directory = mkdtempSync(join(tmpdir(), "keybr-eggs-"));
  const filename = join(directory, "adventure.sqlite");
  let store = openProfiles(filename);
  try {
    const { id } = store.create("Pip");
    const other = store.create("Other");
    assert.equal(store.openEgg(id, 0), null);
    assert.equal(store.fuseBrainrot(id), null);
    store.importProgress(id, randomUUID(), { stars: 147, history: [] });
    assert.equal(store.openEgg(id, 1), null);
    for (let egg = 0; egg < 24; egg++) {
      const opened = store.openEgg(id, egg);
      assert.equal(opened.characters.length, egg + 1);
      assert.deepEqual(store.openEgg(id, egg), opened);
    }
    const collection = store.fuseBrainrot(id);
    assert.equal(new Set(collection.characters).size, 24);
    assert.equal(collection.fused, true);
    store.close();
    store = openProfiles(filename);
    assert.deepEqual(store.brainrot(id), collection);
    assert.deepEqual(store.brainrot(other.id), {
      earned: 0,
      characters: [],
      fused: false,
    });
    store.resetProgress(id);
    assert.deepEqual(store.brainrot(id), {
      earned: 0,
      characters: [],
      fused: false,
    });
  } finally {
    store.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
