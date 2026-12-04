import { spawnSync } from "node:child_process";
import { copyFileSync, cpSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const output = join(root, "build", "adventure");
const entries = [
  ".dockerignore",
  ".editorconfig",
  ".env.example",
  ".gitattributes",
  ".github",
  ".gitignore",
  ".husky",
  ".lagerc.cjs",
  ".lintstagedrc.js",
  ".prettierignore",
  ".prettierrc.js",
  ".stylelintignore",
  ".stylelintrc.js",
  "adventure",
  "AGENTS.md",
  "assets",
  "build.sh",
  "docker-compose.yaml",
  "Dockerfile",
  "docs",
  "eslint.config.js",
  "LICENSE",
  "package-lock.json",
  "package.json",
  "packages",
  "patches",
  "README.md",
  "root",
  "scripts",
  "webpack-manifest.js",
  "webpack.config.js",
];
const ignoredNames = new Set([
  ".git",
  ".types",
  "node_modules",
  "config-env",
  ".DS_Store",
  "keybr-check-stats",
  "keybr-build-histogram",
]);
const ignoredPaths = new Set([".husky/_", "root/lib", "root/public/assets"]);

function* sourceFiles(directory, parent = "") {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const name = entry.name;
    const path = parent ? parent + "/" + name : name;
    if (
      (!parent && !entries.includes(name)) ||
      ignoredNames.has(name) ||
      ignoredPaths.has(path) ||
      (name.startsWith(".env") && path !== ".env.example") ||
      /^(id_)|\.(tsbuildinfo|log|bak|sqlite(?:-wal|-shm)?|pem|key)$|-merged\.json$|~$/.test(
        name,
      )
    )
      continue;
    if (entry.isDirectory()) {
      yield* sourceFiles(join(directory, name), path);
    } else if (entry.isFile() || entry.isSymbolicLink()) {
      yield path;
    }
  }
}

for (const file of ["index.html", "style.css", "admin.html", "admin.mjs"]) {
  copyFileSync(join(root, "adventure", file), join(output, file));
}
copyFileSync(join(root, "LICENSE"), join(output, "LICENSE"));
cpSync(join(root, "adventure", "brainrot-art"), join(output, "brainrot-art"), {
  recursive: true,
});

const destination = join(output, "keybr-adventure-source.tar.gz");
const result = spawnSync("tar", ["-czf", destination, "--null", "-T", "-"], {
  cwd: root,
  input: [...sourceFiles(root)].join("\0") + "\0",
  stdio: ["pipe", "inherit", "inherit"],
});
if (result.error) throw result.error;
if (result.status !== 0)
  throw new Error("Could not archive the Adventure source.");
