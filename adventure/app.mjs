import modelUrl from "../packages/keybr-phonetic-model/assets/model-en.data";
import { fingerGuide } from "./fingers.mjs";
import { newSaveId, readProgress, startRound, typeKey } from "./game.mjs";
import { makeLessonEngine } from "./lessons.mjs";

const chapters = [
  {
    stars: 0,
    name: "The firefly trail",
    scene: "forest",
    icon: "✦",
    story:
      "Pip is looking for the path home. Every round you type lights a star to show the way.",
  },
  {
    stars: 3,
    name: "Moonlit meadow",
    scene: "meadow",
    icon: "☾",
    story:
      "Three stars light the meadow. Pip finds a family of sleepy moths following the moon.",
  },
  {
    stars: 7,
    name: "Crystal creek",
    scene: "creek",
    icon: "◆",
    story:
      "Your stars sparkle in the creek. Pip follows their reflections across the stepping stones.",
  },
  {
    stars: 12,
    name: "Starlight home",
    scene: "home",
    icon: "★",
    story:
      "Pip is home! The whole forest glows with your stars. Keep typing to light up the night.",
  },
];

const storageKey = "keybr.adventure.v1";
const playerKey = "keybr.adventure.player";
const importKey = "keybr.adventure.importId";
const byId = (id) => document.getElementById(id);
const typing = byId("typing");
const prompt = byId("prompt");
const feedback = byId("feedback");
const action = byId("action");
const keys = new Map();
const keyboardStage = byId("keyboard-stage");
const hands = byId("keyboard-hands");
const fingerName = byId("finger-name");
const fingers = hands.querySelectorAll("[data-finger]");
const profileControls = byId("profile-controls");
const profileSelect = byId("profile-select");
const profileForm = byId("profile-form");
const profileName = byId("profile-name");
const importButton = byId("import-progress");
const profileStatus = byId("profile-status");

let progress = readProgress(null);
let profileId = "";
let pendingSaveId = null;
let savingRound = false;
let lesson;
let round;
let focusLetter;
let started = false;
let letterNodes = [];

function readLocal(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeLocal(key, value) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // The server still keeps the profiles and scores.
  }
}

async function api(path, body) {
  const response = await fetch(
    "/api/profiles" + path,
    body === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

function addProfileOption({ id, name }) {
  profileSelect.add(new Option(name, id));
}

function toggleImport() {
  importButton.hidden =
    !profileId || readProgress(readLocal(storageKey)).stars === 0;
}

async function selectProfile(id) {
  progress = await api("/" + id);
  profileId = id;
  profileSelect.value = id;
  writeLocal(playerKey, id);
  started = false;
  byId("play-layout").hidden = false;
  newRound();
  renderStory();
  renderRound();
  toggleImport();
}

async function runProfileAction(task) {
  profileControls.disabled = true;
  profileStatus.textContent = "";
  try {
    await task();
  } catch (error) {
    profileSelect.value = profileId;
    profileStatus.textContent =
      error.message || "Couldn't load the player. Try again.";
  } finally {
    profileControls.disabled = false;
  }
}

profileSelect.addEventListener("change", () => {
  void runProfileAction(() => selectProfile(profileSelect.value));
});

profileForm.addEventListener("submit", (event) => {
  event.preventDefault();
  void runProfileAction(async () => {
    const profile = await api("", { name: profileName.value });
    profileName.value = "";
    addProfileOption(profile);
    await selectProfile(profile.id);
  });
});

importButton.addEventListener("click", () => {
  void runProfileAction(async () => {
    const importSaved = async () => {
      const legacy = readProgress(readLocal(storageKey));
      if (legacy.stars === 0) return;
      const saveId = readLocal(importKey) || newSaveId();
      writeLocal(importKey, saveId);
      progress = await api("/" + profileId + "/import", {
        saveId,
        progress: legacy,
      });
      writeLocal(storageKey, null);
      renderStory();
      toggleImport();
      profileStatus.textContent = "Browser progress imported.";
    };
    if (navigator.locks) await navigator.locks.request(importKey, importSaved);
    else await importSaved();
  });
});

function renderStory() {
  const chapterIndex = chapters.findLastIndex(
    ({ stars }) => stars <= progress.stars,
  );
  const chapter = chapters[chapterIndex];
  const next = chapters[chapterIndex + 1];
  byId("stars").textContent =
    `${progress.stars} ${progress.stars === 1 ? "star" : "stars"}`;
  byId("chapter-number").textContent = `Chapter ${chapterIndex + 1}`;
  byId("chapter-name").textContent = chapter.name;
  byId("chapter-story").textContent = chapter.story;
  byId("landscape").dataset.scene = chapter.scene;
  byId("chapters").replaceChildren(
    ...chapters.map(({ stars, name, icon }, index) => {
      const item = document.createElement("li");
      const badge = document.createElement("span");
      const label = document.createElement("span");
      const title = document.createElement("strong");
      const detail = document.createElement("small");
      badge.className = "chapter-icon";
      badge.setAttribute("aria-hidden", "true");
      badge.textContent = icon;
      title.textContent = name;
      detail.textContent =
        index === chapterIndex
          ? "You are here"
          : index < chapterIndex
            ? "Unlocked"
            : `${stars} stars`;
      if (index === chapterIndex) {
        item.setAttribute("aria-current", "step");
      }
      if (index > chapterIndex) {
        item.dataset.locked = "";
      }
      label.append(title, detail);
      item.append(badge, label);
      return item;
    }),
  );
  const left = next?.stars - progress.stars;
  byId("checkpoint").textContent = next
    ? `${left} ${left === 1 ? "star" : "stars"} to the next chapter`
    : "Every chapter is unlocked!";
}

function buildKeyboard() {
  for (const row of ["qwertyuiop", "asdfghjkl", "zxcvbnm", " "]) {
    const line = document.createElement("div");
    line.className = "key-row";
    for (const key of row) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = key === " " ? "key space-key" : "key";
      button.textContent = key === " " ? "Space" : key.toUpperCase();
      button.addEventListener("click", (event) => {
        if (!round || round.index === round.text.length) return;
        if (event.detail > 0) typing.focus({ preventScroll: true });
        press(key);
      });
      line.append(button);
      keys.set(key, button);
    }
    byId("keyboard").append(line);
  }
}

function positionHands() {
  const frame = keyboardStage.getBoundingClientRect();
  if (frame.width === 0) return;
  const left = keys.get("f").getBoundingClientRect();
  const right = keys.get("j").getBoundingClientRect();
  const step = left.x - keys.get("d").getBoundingClientRect().x;
  const scale = step / 35;
  const y = left.top - frame.top + left.height * 0.32 - 6 * scale;

  byId("guide-left").setAttribute(
    "transform",
    `translate(${left.x + left.width / 2 - frame.x} ${y}) scale(${scale}) translate(-118 0)`,
  );
  byId("guide-right").setAttribute(
    "transform",
    `translate(${right.x + right.width / 2 - frame.x} ${y}) scale(${-scale} ${scale}) translate(-118 0)`,
  );
}

function newRound() {
  const { text, focus } = lesson.next(progress.history);
  round = startRound(text);
  focusLetter = focus == null ? null : String.fromCodePoint(focus);
  byId("target").textContent = text;
  letterNodes = [];
  prompt.replaceChildren();
  for (const word of text.match(/\S+ ?/g) ?? []) {
    const group = document.createElement("span");
    group.className = "word";
    for (const char of word) {
      const letter = document.createElement("span");
      letter.className = char === " " ? "letter space-letter" : "letter";
      letter.textContent = char === " " ? "␣" : char;
      group.append(letter);
      letterNodes.push(letter);
    }
    prompt.append(group);
  }
}

function renderRound() {
  const { index, mistake, text } = round;
  const expected = text[index];
  const complete = expected == null;
  const bar = byId("round-progress");
  bar.max = text.length;
  bar.value = index;
  byId("letter-count").textContent = `${index} / ${text.length}`;
  for (const [position, letter] of letterNodes.entries()) {
    letter.classList.toggle("done", position < index);
    letter.classList.toggle("current", position === index);
    letter.classList.toggle("mistake", position === index && mistake);
  }
  for (const [value, key] of keys) {
    key.classList.toggle("next-key", value === expected);
    key.disabled = complete;
  }
  const guide = fingerGuide(expected);
  fingerName.hidden = !guide;
  if (guide && fingerName.textContent !== guide.label) {
    fingerName.textContent = guide.label;
  }
  for (const finger of fingers) {
    finger.classList.toggle(
      "active-finger",
      guide?.id === finger.dataset.finger,
    );
  }
  if (!complete) {
    const hint = expected === " " ? "Space" : expected.toUpperCase();
    feedback.textContent = mistake
      ? `Try ${hint}. You've got this!`
      : focusLetter && index === 0
        ? `Practicing ${focusLetter.toUpperCase()} · First key: ${hint}`
        : `Next key: ${hint}`;
  }
  action.hidden = started && !complete;
  action.disabled = savingRound;
  action.textContent = complete
    ? pendingSaveId
      ? "Retry save"
      : "Next round"
    : "Start typing";
}

async function saveRound() {
  if (savingRound) return;
  const previousChapter = byId("chapter-name").textContent;
  savingRound = true;
  profileControls.disabled = true;
  renderRound();
  feedback.textContent = "Saving your star…";
  try {
    progress = await api("/" + profileId + "/rounds", {
      saveId: pendingSaveId,
      steps: round.steps,
    });
    pendingSaveId = null;
    renderStory();
    const chapter = byId("chapter-name").textContent;
    feedback.textContent =
      previousChapter === chapter
        ? "You earned a star!"
        : `New chapter unlocked: ${chapter}!`;
  } catch {
    feedback.textContent = "Couldn't save your star. Try saving again.";
  } finally {
    savingRound = false;
    profileControls.disabled = pendingSaveId != null;
    renderRound();
    action.focus({ preventScroll: true });
  }
}

function press(key) {
  if (profileControls.disabled) return;
  const next = typeKey(round, key, performance.now());
  if (next === round) return;
  started = true;
  round = next;
  if (round.index === round.text.length) {
    pendingSaveId = newSaveId();
    void saveRound();
  } else {
    renderRound();
  }
}

action.addEventListener("click", () => {
  if (pendingSaveId) {
    void saveRound();
    return;
  }
  if (profileControls.disabled) return;
  if (round.index === round.text.length) newRound();
  started = true;
  typing.focus({ preventScroll: true });
  renderRound();
});

window.addEventListener("keydown", (event) => {
  if (
    !round ||
    event.repeat ||
    event.isComposing ||
    event.ctrlKey ||
    event.altKey ||
    event.metaKey ||
    !/^[a-z ]$/i.test(event.key) ||
    event.key.length !== 1
  )
    return;
  if (event.target !== typing && event.target !== document.body) return;
  if (round.index === round.text.length) return;
  event.preventDefault();
  press(event.key);
});

window.addEventListener("storage", (event) => {
  if (event.key === storageKey) toggleImport();
});

renderStory();

try {
  const [response, profiles] = await Promise.all([fetch(modelUrl), api("")]);
  if (!response.ok) throw new Error(`Model request failed: ${response.status}`);
  lesson = makeLessonEngine(new Uint8Array(await response.arrayBuffer()));
  buildKeyboard();
  new ResizeObserver(positionHands).observe(keyboardStage);
  for (const profile of profiles) addProfileOption(profile);
  const remembered = readLocal(playerKey);
  if (profiles.some(({ id }) => id === remembered))
    await selectProfile(remembered);
  profileControls.disabled = false;
} catch (error) {
  console.error(error);
  profileStatus.textContent =
    "Couldn't load the adventure. Reload the page to try again.";
}
