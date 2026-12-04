import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { hashSecret } from "./access.mjs";
import {
  mergeImportedProgress,
  readProgress,
  recordRoundResult,
} from "./game.mjs";
import { chapterIndexFor } from "./story.mjs";

export function openProfiles(filename) {
  const db = new DatabaseSync(filename);
  db.exec(`
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      progress TEXT NOT NULL DEFAULT '{"stars":0,"history":[]}'
    ) STRICT;
    CREATE TABLE IF NOT EXISTS saves (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL REFERENCES profiles(id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS credentials (
      account TEXT PRIMARY KEY,
      hash TEXT NOT NULL,
      revision INTEGER NOT NULL DEFAULT 1
    ) STRICT;
    CREATE TABLE IF NOT EXISTS garden_placements (
      profile_id TEXT NOT NULL REFERENCES profiles(id),
      chapter INTEGER NOT NULL,
      slot INTEGER NOT NULL,
      PRIMARY KEY (profile_id, chapter),
      UNIQUE (profile_id, slot)
    ) STRICT;
  `);
  const listProfiles = db.prepare(
    "SELECT id, name FROM profiles ORDER BY rowid",
  );
  const insertProfile = db.prepare(
    "INSERT INTO profiles (id, name) VALUES (?, ?)",
  );
  const getProfile = db.prepare("SELECT progress FROM profiles WHERE id = ?");
  const getSave = db.prepare("SELECT profile_id FROM saves WHERE id = ?");
  const insertSave = db.prepare(
    "INSERT INTO saves (id, profile_id) VALUES (?, ?)",
  );
  const updateProfile = db.prepare(
    "UPDATE profiles SET progress = ? WHERE id = ?",
  );

  const getCredential = db.prepare(
    "SELECT hash, revision FROM credentials WHERE account = ?",
  );
  const putCredential = db.prepare(`
    INSERT INTO credentials (account, hash) VALUES (?, ?)
    ON CONFLICT (account) DO UPDATE SET hash = excluded.hash, revision = credentials.revision + 1
  `);
  const expireCredential = db.prepare(
    "UPDATE credentials SET revision = revision + 1 WHERE account = ?",
  );
  const clearPlacements = db.prepare(
    "DELETE FROM garden_placements WHERE profile_id = ?",
  );
  const clearSaves = db.prepare("DELETE FROM saves WHERE profile_id = ?");

  const listPlacements = db.prepare(
    "SELECT chapter, slot FROM garden_placements WHERE profile_id = ? ORDER BY chapter",
  );
  const putPlacement = db.prepare(`
    INSERT INTO garden_placements (profile_id, chapter, slot)
    SELECT ?, ?, ?
    WHERE NOT EXISTS (
      SELECT 1 FROM garden_placements WHERE profile_id = ? AND slot = ? AND chapter <> ?
    )
    ON CONFLICT (profile_id, chapter) DO UPDATE SET slot = excluded.slot
  `);

  function progress(profileId) {
    const row = getProfile.get(profileId);
    return row ? readProgress(row.progress) : null;
  }

  function transaction(task) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = task();
      db.exec("COMMIT");
      return result;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  function save(profileId, saveId, update) {
    return transaction(() => {
      let current = progress(profileId);
      if (!current) return null;
      const previous = getSave.get(saveId);
      if (!previous) {
        current = update(current);
        insertSave.run(saveId, profileId);
        updateProfile.run(JSON.stringify(current), profileId);
      } else if (previous.profile_id !== profileId) {
        return null;
      }
      return current;
    });
  }

  return {
    list() {
      return listProfiles.all().map(({ id, name }) => ({ id, name }));
    },
    create(name, pin) {
      const id = randomUUID();
      const hash = pin === undefined ? null : hashSecret(pin);
      transaction(() => {
        insertProfile.run(id, name);
        if (hash) putCredential.run(id, hash);
      });
      return { id, name };
    },
    credential(account) {
      return getCredential.get(account);
    },
    setCredential(account, secret) {
      if (account !== "admin" && !getProfile.get(account)) return false;
      putCredential.run(account, hashSecret(secret));
      return true;
    },
    resetProgress(profileId) {
      return transaction(() => {
        if (!getProfile.get(profileId)) return false;
        updateProfile.run(JSON.stringify(readProgress(null)), profileId);
        clearPlacements.run(profileId);
        clearSaves.run(profileId);
        expireCredential.run(profileId);
        return true;
      });
    },
    progress,
    garden(profileId) {
      if (!getProfile.get(profileId)) return null;
      return listPlacements
        .all(profileId)
        .map(({ chapter, slot }) => ({ chapter, slot }));
    },
    placeFriend(profileId, chapter, slot) {
      const current = progress(profileId);
      if (!current) return "missing";
      if (chapter > chapterIndexFor(current.stars)) return "locked";
      const result = putPlacement.run(
        profileId,
        chapter,
        slot,
        profileId,
        slot,
        chapter,
      );
      return result.changes === 0 ? "occupied" : "saved";
    },
    saveRound(profileId, saveId, steps, letterCount) {
      return save(profileId, saveId, (current) =>
        recordRoundResult(current, steps, letterCount),
      );
    },
    importProgress(profileId, saveId, legacy) {
      return save(profileId, saveId, (current) =>
        mergeImportedProgress(legacy, current),
      );
    },
    close() {
      db.close();
    },
  };
}
