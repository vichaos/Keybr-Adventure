import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { appendProgress } from "./game.mjs";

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

  function progress(profileId) {
    const row = getProfile.get(profileId);
    return row ? JSON.parse(row.progress) : null;
  }

  function save(profileId, saveId, update) {
    db.exec("BEGIN IMMEDIATE");
    try {
      let current = progress(profileId);
      if (!current) {
        db.exec("ROLLBACK");
        return null;
      }
      const previous = getSave.get(saveId);
      if (!previous) {
        current = update(current);
        insertSave.run(saveId, profileId);
        updateProfile.run(JSON.stringify(current), profileId);
      } else if (previous.profile_id !== profileId) {
        db.exec("ROLLBACK");
        return null;
      }
      db.exec("COMMIT");
      return current;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  return {
    list() {
      return listProfiles.all().map(({ id, name }) => ({ id, name }));
    },
    create(name) {
      const id = randomUUID();
      insertProfile.run(id, name);
      return { id, name };
    },
    progress,
    saveRound(profileId, saveId, steps) {
      return save(profileId, saveId, (current) =>
        appendProgress(current, { stars: 1, history: [steps] }),
      );
    },
    importProgress(profileId, saveId, legacy) {
      return save(profileId, saveId, (current) =>
        appendProgress(legacy, current),
      );
    },
    close() {
      db.close();
    },
  };
}
