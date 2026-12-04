import { validRoundSteps, validateProgress } from "./game.mjs";

const idPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const maxBodySize = 512 * 1024;

function send(response, status, body) {
  response
    .writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    })
    .end(JSON.stringify(body));
}

async function readBody(request) {
  if (request.headers["content-type"]?.split(";")[0] !== "application/json") {
    return null;
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > maxBodySize) {
      request.resume();
      return null;
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    return null;
  }
}

export async function handleProgress(store, request, response, path) {
  const { method } = request;
  if (path === "/api/profiles") {
    if (method === "GET") {
      send(response, 200, store.list());
      return;
    }
    if (method === "POST") {
      const { name } = (await readBody(request)) ?? {};
      const trimmed = typeof name === "string" ? name.trim() : "";
      if (!trimmed || [...trimmed].length > 32 || /\p{Cc}/u.test(trimmed)) {
        send(response, 400, { error: "Use a name with 1 to 32 characters." });
        return;
      }
      send(response, 201, store.create(trimmed));
      return;
    }
  }

  const [, id, operation] =
    /^\/api\/profiles\/([^/]+)(?:\/(rounds|import))?$/.exec(path) ?? [];
  if (!id || !idPattern.test(id)) {
    send(response, 404, { error: "That profile could not be found." });
    return;
  }

  if (method === "GET" && !operation) {
    const progress = store.progress(id);
    send(
      response,
      progress ? 200 : 404,
      progress ?? { error: "That profile could not be found." },
    );
    return;
  }

  if (method === "POST" && operation) {
    const body = await readBody(request);
    if (typeof body?.saveId !== "string" || !idPattern.test(body.saveId)) {
      send(response, 400, { error: "Invalid save." });
      return;
    }
    const isRound = operation === "rounds";
    if (
      isRound
        ? !validRoundSteps(body.steps)
        : !validateProgress(body.progress) || body.progress.stars === 0
    ) {
      send(response, 400, { error: "Invalid practice history." });
      return;
    }
    const progress = isRound
      ? store.saveRound(id, body.saveId, body.steps)
      : store.importProgress(id, body.saveId, body.progress);
    send(
      response,
      progress ? 200 : 409,
      progress ?? {
        error:
          "This save belongs to a different profile or the profile is missing.",
      },
    );
    return;
  }

  send(response, 405, { error: "Method not allowed." });
}
