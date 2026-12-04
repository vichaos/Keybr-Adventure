const byId = (id) => document.getElementById(id);
const login = byId("admin-login");
const password = byId("admin-password");
const tools = byId("admin-tools");
const progressTable = byId("admin-progress");
const progressRows = progressTable.tBodies[0];
const player = byId("admin-player");
const pinForm = byId("admin-pin-form");
const pin = byId("admin-pin");
const reset = byId("admin-reset");
const message = byId("admin-message");

let token = "";
let profiles = [];

async function api(path, body) {
  const headers = {};
  if (token) headers.Authorization = "Bearer " + token;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch("/api/" + path, {
    headers,
    ...(body === undefined
      ? {}
      : { method: "POST", body: JSON.stringify(body) }),
  });
  const result = await response.json();
  if (!response.ok) {
    if (response.status === 401 && token) clearSession();
    throw new Error(result.error);
  }
  return result;
}

function clearSession() {
  const previous = token;
  token = "";
  profiles = [];
  login.hidden = false;
  tools.hidden = true;
  password.value = "";
  pin.value = "";
  player.replaceChildren();
  progressRows.replaceChildren();
  progressTable.hidden = true;
  byId("admin-player-info").textContent = "";
  if (previous) {
    void fetch("/api/logout", {
      method: "POST",
      headers: { Authorization: "Bearer " + previous },
    }).catch(() => {});
  }
}

function showPlayer() {
  const profile = profiles.find(({ id }) => id === player.value);
  pinForm.hidden = !profile;
  reset.hidden = !profile;
  byId("admin-player-info").textContent = profile
    ? profile.pinSet
      ? "PIN set"
      : "PIN needed"
    : "No players yet.";
}

async function refreshProfiles() {
  const previous = player.value;
  profiles = await api("admin/profiles");
  player.replaceChildren(
    ...profiles.map(({ id, name }) => new Option(name, id)),
  );
  if (profiles.some(({ id }) => id === previous)) player.value = previous;
  progressRows.replaceChildren();
  for (const { name, stars, latestLetter, letterCount } of profiles) {
    const row = progressRows.insertRow();
    const playerName = document.createElement("th");
    playerName.scope = "row";
    playerName.textContent = name;
    row.append(playerName);
    row.insertCell().textContent = stars;
    row.insertCell().textContent = `${latestLetter.toUpperCase()} · ${letterCount}/26`;
  }
  progressTable.hidden = profiles.length === 0;
  showPlayer();
}

async function perform(task) {
  login.querySelector("button").disabled = true;
  tools.disabled = true;
  message.textContent = "";
  try {
    await task();
  } catch (error) {
    message.textContent = error.message || "Try again.";
  } finally {
    login.querySelector("button").disabled = false;
    tools.disabled = false;
  }
}

login.addEventListener("submit", (event) => {
  event.preventDefault();
  const value = password.value;
  password.value = "";
  void perform(async () => {
    ({ token } = await api("admin/login", { password: value }));
    await refreshProfiles();
    login.hidden = true;
    tools.hidden = false;
  });
});

byId("admin-refresh").addEventListener("click", () => {
  void perform(async () => {
    await refreshProfiles();
    message.textContent = "Progress refreshed.";
  });
});

player.addEventListener("change", () => {
  pin.value = "";
  message.textContent = "";
  showPlayer();
});

pinForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!player.value) return;
  const value = pin.value;
  pin.value = "";
  void perform(async () => {
    await api("admin/profiles/" + player.value + "/pin", { pin: value });
    await refreshProfiles();
    message.textContent = "PIN saved. The player can sign in with the new PIN.";
  });
});

reset.addEventListener("click", () => {
  const profile = profiles.find(({ id }) => id === player.value);
  if (!profile) return;
  const confirmed = window.confirm(
    `Reset progress for ${profile.name}? This clears stars, typing history, unlocked letters, garden placements, and the Brainrot collection. Their PIN stays the same.`,
  );
  if (!confirmed) return;
  void perform(async () => {
    await api("admin/profiles/" + profile.id + "/reset", { confirm: true });
    await refreshProfiles();
    message.textContent = "Progress reset. The player can sign in again.";
  });
});

byId("admin-logout").addEventListener("click", () => {
  clearSession();
  message.textContent = "Signed out.";
});

window.addEventListener("pageshow", (event) => {
  if (event.persisted && token) clearSession();
});
