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
      assert.deepEqual(store.progress(pip.id), { stars: 1, history: [steps] });
      assert.deepEqual(store.progress(luna.id), { stars: 0, history: [] });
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
    });
    const other = store.create("Luna");
    assert.equal(store.importProgress(other.id, importId, legacy), null);
  } finally {
    store.close();
  }
});
