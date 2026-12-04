import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const sessionTime = 8 * 60 * 60 * 1000;
const cooldown = 60 * 1000;

export function validPin(value) {
  return typeof value === "string" && /^[0-9]{4,6}$/.test(value);
}

export function validAdminPassword(value) {
  return typeof value === "string" && value.length >= 12 && value.length <= 128;
}

export function hashSecret(secret) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + scryptSync(secret, salt, 32).toString("hex");
}

function matches(secret, encoded) {
  const [salt, expected] = encoded.split(":");
  return timingSafeEqual(
    scryptSync(secret, salt, 32),
    Buffer.from(expected, "hex"),
  );
}

export function createAccess(store, now = Date.now) {
  const sessions = new Map();
  const attempts = new Map();

  function authorize(token, account) {
    const session = sessions.get(token);
    if (!session || session.account !== account) return false;
    if (
      session.expires <= now() ||
      store.credential(account)?.revision !== session.revision
    ) {
      sessions.delete(token);
      return false;
    }
    return true;
  }

  function login(account, secret) {
    const credential = store.credential(account);
    const admin = account === "admin";
    if (!credential) {
      return {
        status: 409,
        body: {
          error: admin
            ? "Set the admin password from the computer running Docker first."
            : "Ask the admin to set this player's PIN.",
        },
      };
    }
    const time = now();
    const recent = attempts.get(account);
    if (recent && recent.until > time && recent.count >= 5) {
      return {
        status: 429,
        body: { error: "Too many attempts. Wait a minute and try again." },
      };
    }
    if (
      !(admin ? validAdminPassword(secret) : validPin(secret)) ||
      !matches(secret, credential.hash)
    ) {
      const count = recent && recent.until > time ? recent.count + 1 : 1;
      attempts.set(account, { count, until: time + cooldown });
      return {
        status: 401,
        body: { error: admin ? "Incorrect admin password." : "Incorrect PIN." },
      };
    }
    attempts.delete(account);
    for (const [token, session] of sessions) {
      if (session.expires <= time) sessions.delete(token);
    }
    const token = randomBytes(32).toString("base64url");
    sessions.set(token, {
      account,
      revision: credential.revision,
      expires: time + sessionTime,
    });
    return { status: 200, body: { token } };
  }

  return {
    authorize,
    login,
    logout(token) {
      sessions.delete(token);
    },
    clearAttempts(account) {
      attempts.delete(account);
    },
  };
}
