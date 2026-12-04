import { createReadStream } from "node:fs";
import { mkdir, readdir, readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { pipeline } from "node:stream";
import { fileURLToPath } from "node:url";
import { createAccess } from "./access.mjs";
import { openProfiles } from "./profiles.mjs";
import { handleProgress } from "./progress-api.mjs";

const directory = new URL("../build/adventure/", import.meta.url);
const routes = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/admin", ["admin.html", "text/html; charset=utf-8"]],
  ["/admin.mjs", ["admin.mjs", "text/javascript; charset=utf-8"]],
  ["/app.js", ["app.js", "text/javascript; charset=utf-8"]],
  ["/app.js.LICENSE.txt", ["app.js.LICENSE.txt", "text/plain; charset=utf-8"]],
  ["/LICENSE", ["LICENSE", "text/plain; charset=utf-8"]],
  ["/default-click.mp3", ["default-click.mp3", "audio/mpeg"]],
  ["/style.css", ["style.css", "text/css; charset=utf-8"]],
  ["/model-en.data", ["model-en.data", "application/octet-stream"]],
]);
const imageTypes = new Map([
  [".gif", "image/gif"],
  [".webp", "image/webp"],
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
]);
for (const file of await readdir(new URL("brainrot-art/", directory))) {
  const mimeType = imageTypes.get(file.slice(file.lastIndexOf(".")));
  if (mimeType)
    routes.set("/brainrot-art/" + file, ["brainrot-art/" + file, mimeType]);
}
const assets = new Map();
const source = new URL("keybr-adventure-source.tar.gz", directory);
const { size: sourceSize } = await stat(source);

for (const [path, [file, contentType]] of routes) {
  assets.set(path, {
    contentType,
    body: await readFile(new URL(file, directory)),
  });
}

const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 3000);
const policy = "default-src 'self'; base-uri 'none'; frame-ancestors 'none'";

const dataDirectory =
  process.env.KEYBR_DATA_DIR ||
  fileURLToPath(new URL("../data/", import.meta.url));
await mkdir(dataDirectory, { recursive: true });
const profiles = openProfiles(resolve(dataDirectory, "adventure.sqlite"));
const access = createAccess(profiles);

createServer((request, response) => {
  const path = request.url.split("?")[0];
  if (path.startsWith("/api/")) {
    handleProgress(profiles, access, request, response, path).catch((error) => {
      console.error(error);
      if (!response.headersSent) {
        response.writeHead(500, {
          "Content-Type": "application/json; charset=utf-8",
        });
      }
      response.end(
        JSON.stringify({
          error: "The adventure could not save your progress. Try again.",
        }),
      );
    });
    return;
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }
  if (path === "/keybr-adventure-source.tar.gz") {
    response.writeHead(200, {
      "Content-Type": "application/gzip",
      "Content-Length": sourceSize,
      "Content-Disposition":
        'attachment; filename="keybr-adventure-source.tar.gz"',
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-cache",
    });
    if (request.method === "HEAD") response.end();
    else
      pipeline(createReadStream(source), response, (error) => {
        if (error && !request.destroyed) console.error(error);
      });
    return;
  }
  const asset = assets.get(path);
  if (!asset) {
    response.writeHead(404).end();
    return;
  }
  response
    .writeHead(200, {
      "Content-Type": asset.contentType,
      "Content-Length": asset.body.length,
      "Content-Security-Policy": policy,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-cache",
    })
    .end(request.method === "HEAD" ? undefined : asset.body);
}).listen(port, host, () => {
  console.log(`Keybr Adventure is ready at http://${host}:${port}`);
});
