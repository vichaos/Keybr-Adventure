import { readFile } from "node:fs/promises";
import { createServer } from "node:http";

const directory = new URL("../build/adventure/", import.meta.url);
const routes = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/app.js", ["app.js", "text/javascript; charset=utf-8"]],
  ["/app.js.LICENSE.txt", ["app.js.LICENSE.txt", "text/plain; charset=utf-8"]],
  ["/style.css", ["style.css", "text/css; charset=utf-8"]],
  ["/model-en.data", ["model-en.data", "application/octet-stream"]],
]);
const assets = new Map();

for (const [path, [file, contentType]] of routes) {
  assets.set(path, {
    contentType,
    body: await readFile(new URL(file, directory)),
  });
}

const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 3000);
const policy = "default-src 'self'; base-uri 'none'; frame-ancestors 'none'";

createServer((request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }
  const asset = assets.get(request.url.split("?")[0]);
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
