import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { fileURLToPath } from "node:url";
import { validAdminPassword } from "./access.mjs";
import { openProfiles } from "./profiles.mjs";

if (!process.stdin.isTTY) {
  console.error("Run this command from an interactive terminal.");
  process.exitCode = 1;
} else {
  const abort = new AbortController();
  const terminal = createInterface({
    input: process.stdin,
    output: new Writable({
      write(_chunk, _encoding, done) {
        done();
      },
    }),
    terminal: true,
  });
  terminal.on("SIGINT", () => abort.abort());
  try {
    process.stdout.write("New admin password (12–128 characters, hidden): ");
    const password = await terminal.question("", { signal: abort.signal });
    process.stdout.write("\nConfirm the admin password: ");
    const confirmation = await terminal.question("", { signal: abort.signal });
    process.stdout.write("\n");
    if (!validAdminPassword(password) || password !== confirmation) {
      console.error("The passwords must match and contain 12–128 characters.");
      process.exitCode = 1;
    } else {
      const dataDirectory =
        process.env.KEYBR_DATA_DIR ||
        fileURLToPath(new URL("../data/", import.meta.url));
      await mkdir(dataDirectory, { recursive: true });
      const profiles = openProfiles(resolve(dataDirectory, "adventure.sqlite"));
      try {
        profiles.setCredential("admin", password);
      } finally {
        profiles.close();
      }
      console.log("Admin password saved. Open /admin to sign in.");
    }
  } catch (error) {
    if (!abort.signal.aborted) throw error;
    console.log("\nCanceled.");
    process.exitCode = 1;
  } finally {
    terminal.close();
  }
}
