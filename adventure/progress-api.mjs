import { validPin } from "./access.mjs";
import {
  practiceLetters,
  validLetterCount,
  validRoundSteps,
  validateProgress,
} from "./game.mjs";
import { chapters } from "./story.mjs";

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

export async function handleProgress(store, access, request, response, path) {
  const { method } = request;
  const token = request.headers.authorization?.match(
    /^Bearer ([A-Za-z0-9_-]{43})$/,
  )?.[1];
  const body = method === "POST" ? await readBody(request) : undefined;
  if (path === "/api/logout" && method === "POST") {
    access.logout(token);
    send(response, 200, {});
    return;
  }
  if (path.startsWith("/api/admin/")) {
    if (path === "/api/admin/login" && method === "POST") {
      const result = access.login("admin", body?.password);
      send(response, result.status, result.body);
      return;
    }
    if (!access.authorize(token, "admin")) {
      send(response, 401, { error: "Sign in as the admin first." });
      return;
    }
    if (path === "/api/admin/profiles" && method === "GET") {
      const profiles = store.list().map((profile) => {
        const { stars, letterCount } = store.progress(profile.id);
        return {
          ...profile,
          stars,
          letterCount,
          latestLetter: practiceLetters(letterCount).at(-1),
          pinSet: Boolean(store.credential(profile.id)),
        };
      });
      send(response, 200, profiles);
      return;
    }
    const parts = path.split("/");
    const id = parts[4];
    const action = parts[5];
    if (
      method !== "POST" ||
      !path.startsWith("/api/admin/profiles/") ||
      parts.length !== 6 ||
      !idPattern.test(id) ||
      !["pin", "reset"].includes(action)
    ) {
      send(response, 404, { error: "That admin action could not be found." });
      return;
    }
    if (action === "pin" && !validPin(body?.pin)) {
      send(response, 400, { error: "Use a PIN with 4 to 6 digits." });
      return;
    }
    if (action === "reset" && body?.confirm !== true) {
      send(response, 400, { error: "Confirm the progress reset first." });
      return;
    }
    const saved =
      action === "pin"
        ? store.setCredential(id, body.pin)
        : store.resetProgress(id);
    if (saved) {
      access.clearAttempts(id);
      send(response, 200, {});
    } else {
      send(response, 404, { error: "That profile could not be found." });
    }
    return;
  }
  if (path === "/api/profiles") {
    if (method === "GET") {
      send(response, 200, store.list());
      return;
    }
    if (method === "POST") {
      const { name, pin } = body ?? {};
      const trimmed = typeof name === "string" ? name.trim() : "";
      if (!trimmed || [...trimmed].length > 32 || /\p{Cc}/u.test(trimmed)) {
        send(response, 400, { error: "Use a name with 1 to 32 characters." });
        return;
      }
      if (!validPin(pin)) {
        send(response, 400, { error: "Use a PIN with 4 to 6 digits." });
        return;
      }
      const profile = store.create(trimmed, pin);
      const result = access.login(profile.id, pin);
      send(response, 201, { ...profile, ...result.body });
      return;
    }
  }

  const [, id, operation] =
    /^\/api\/profiles\/([^/]+)(?:\/(rounds|import|garden|brainrot|login))?$/.exec(
      path,
    ) ?? [];
  if (!id || !idPattern.test(id)) {
    send(response, 404, { error: "That profile could not be found." });
    return;
  }

  if (operation === "login" && method === "POST") {
    if (!store.progress(id)) {
      send(response, 404, { error: "That profile could not be found." });
      return;
    }
    const result = access.login(id, body?.pin);
    send(response, result.status, result.body);
    return;
  }
  if (!access.authorize(token, id)) {
    send(response, 401, { error: "Enter this player's PIN to continue." });
    return;
  }

  if (operation === "brainrot" && method === "GET") {
    const collection = store.brainrot(id);
    send(
      response,
      collection ? 200 : 404,
      collection ?? { error: "Player not found." },
    );
    return;
  }

  if (operation === "brainrot" && method === "POST") {
    const collection =
      body?.fuse === true
        ? store.fuseBrainrot(id)
        : store.openEgg(id, body?.egg);
    send(
      response,
      collection ? 200 : 409,
      collection ?? {
        error: "That reward isn't ready yet.",
      },
    );
    return;
  }

  if (operation === "garden" && method === "GET") {
    const placements = store.garden(id);
    send(
      response,
      placements ? 200 : 404,
      placements ?? { error: "That profile could not be found." },
    );
    return;
  }

  if (operation === "garden" && method === "POST") {
    const { chapter, slot } = body ?? {};
    const isIndex = (value) =>
      Number.isInteger(value) && value >= 0 && value < chapters.length;
    if (!isIndex(chapter) || !isIndex(slot)) {
      send(response, 400, { error: "Choose a friend and a garden spot." });
      return;
    }
    switch (store.placeFriend(id, chapter, slot)) {
      case "saved":
        send(response, 200, store.garden(id));
        break;
      case "locked":
        send(response, 403, { error: "Unlock this friend's chapter first." });
        break;
      case "occupied":
        send(response, 409, {
          error: "That spot is taken. Choose an empty spot.",
        });
        break;
      case "missing":
        send(response, 404, { error: "That profile could not be found." });
        break;
    }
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
    if (typeof body?.saveId !== "string" || !idPattern.test(body.saveId)) {
      send(response, 400, { error: "Invalid save." });
      return;
    }
    const isRound = operation === "rounds";
    if (
      isRound &&
      body.letterCount !== undefined &&
      !validLetterCount(body.letterCount)
    ) {
      send(response, 400, { error: "Invalid practice level." });
      return;
    }
    if (
      isRound
        ? !validRoundSteps(body.steps)
        : !validateProgress(body.progress) || body.progress.stars === 0
    ) {
      send(response, 400, { error: "Invalid practice history." });
      return;
    }
    const progress = isRound
      ? store.saveRound(id, body.saveId, body.steps, body.letterCount)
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
