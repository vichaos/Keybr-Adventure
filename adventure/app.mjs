import clickUrl from "../packages/keybr-textinput-sounds/assets/default-click.mp3";
import modelUrl from "../packages/keybr-phonetic-model/assets/model-en.data";
import { createBrainrot } from "./brainrot-collection.mjs";
import { fingerGuide } from "./fingers.mjs";
import { createGarden } from "./garden.mjs";
import {
  mastery,
  newSaveId,
  practiceLetters,
  readProgress,
  roundStats,
  startRound,
  typeKey,
} from "./game.mjs";
import { makeLessonEngine } from "./lessons.mjs";
import { createGameSounds } from "./sounds.mjs";

import {
  chapterFriends,
  chapterIndexFor,
  chapters,
  eggsEarned,
  trailStartFor,
} from "./story.mjs";

const storageKey = "keybr.adventure.v1";
const playerKey = "keybr.adventure.player";
const importKey = "keybr.adventure.importId";
const soundKey = "keybr.adventure.sound";
const byId = (id) => document.getElementById(id);
const typing = byId("typing");
const prompt = byId("prompt");
const feedback = byId("feedback");
const action = byId("action");
const soundToggle = byId("sound-toggle");
const roundResult = byId("round-result");
const practiceGoal = byId("practice-goal");
practiceGoal.textContent = `Unlock the next letter with ${mastery.requiredRounds} of your last ${mastery.windowSize} rounds at ${mastery.accuracy * 100}% accuracy and ${mastery.wpm} WPM or higher.`;
const chapterList = byId("chapters");
const chapterToggle = byId("chapter-toggle");
const garden = createGarden(api);
const brainrot = createBrainrot(api);
let soundEnabled = readLocal(soundKey) !== "off";
const sounds = createGameSounds(clickUrl, soundEnabled);
const keys = new Map();
const keyboardStage = byId("keyboard-stage");
const hands = byId("keyboard-hands");
const fingerName = byId("finger-name");
const fingers = hands.querySelectorAll("[data-finger]");
const profileControls = byId("profile-controls");
const profileSelect = byId("profile-select");
const profileForm = byId("profile-form");
const profileName = byId("profile-name");
const profileLogin = byId("profile-login");
const playerPin = byId("player-pin");
const newPlayerPin = byId("new-player-pin");
const profileLock = byId("profile-lock");
const importButton = byId("import-progress");
const profileStatus = byId("profile-status");

let progress = readProgress(null);
let profileId = "";
let playerToken = "";
let pendingSaveId = null;
let savingRound = false;
let lesson;
let round;
let focusLetter;
let roundLetters = "";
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

function showSoundSetting() {
  soundToggle.textContent = soundEnabled ? "Sound on" : "Sound off";
  soundToggle.setAttribute("aria-pressed", String(soundEnabled));
}

soundToggle.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  sounds.setEnabled(soundEnabled);
  writeLocal(soundKey, soundEnabled ? "on" : "off");
  showSoundSetting();
});
showSoundSetting();

async function api(path, body) {
  const token = playerToken;
  const headers = {};
  if (token) headers.Authorization = "Bearer " + token;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch("/api/profiles" + path, {
    headers,
    ...(body === undefined
      ? {}
      : { method: "POST", body: JSON.stringify(body) }),
  });
  const result = await response.json();
  if (!response.ok) {
    if (response.status === 401 && token && token === playerToken) lockPlayer();
    throw new Error(result.error);
  }
  return result;
}

function lockPlayer() {
  const previous = playerToken;
  playerToken = "";
  profileId = "";
  progress = readProgress(null);
  round = null;
  pendingSaveId = null;
  playerPin.value = "";
  profileLogin.hidden = !profileSelect.value;
  profileLock.hidden = true;
  profileStatus.textContent = "";
  byId("play-layout").hidden = true;
  byId("target").textContent = "";
  prompt.replaceChildren();
  garden.hide();
  brainrot.hide();
  toggleImport();
  renderStory();
  if (previous) {
    void fetch("/api/logout", {
      method: "POST",
      headers: { Authorization: "Bearer " + previous },
    }).catch(() => {});
  }
}

function addProfileOption({ id, name }) {
  profileSelect.add(new Option(name, id));
}

function toggleImport() {
  importButton.hidden =
    !profileId || readProgress(readLocal(storageKey)).stars === 0;
}

async function selectProfile(id, token) {
  playerToken = token;
  try {
    progress = await api("/" + id);
  } catch (error) {
    lockPlayer();
    throw error;
  }
  profileId = id;
  profileSelect.value = id;
  playerPin.value = "";
  profileLogin.hidden = true;
  profileLock.hidden = false;
  writeLocal(playerKey, id);
  started = false;
  byId("play-layout").hidden = false;
  newRound();
  void garden.load(id, chapterIndexFor(progress.stars));
  brainrot.load(id, progress.stars);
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
    profileStatus.textContent =
      error.message || "Couldn't load the player. Try again.";
  } finally {
    profileControls.disabled = false;
  }
}

profileSelect.addEventListener("change", () => {
  lockPlayer();
  if (profileSelect.value) playerPin.focus();
});

profileLock.addEventListener("click", () => {
  lockPlayer();
  playerPin.focus();
});

profileLogin.addEventListener("submit", (event) => {
  event.preventDefault();
  const id = profileSelect.value;
  const pin = playerPin.value;
  playerPin.value = "";
  void runProfileAction(async () => {
    const { token } = await api("/" + id + "/login", { pin });
    await selectProfile(id, token);
  });
});

profileForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = profileName.value;
  const pin = newPlayerPin.value;
  newPlayerPin.value = "";
  lockPlayer();
  void runProfileAction(async () => {
    const profile = await api("", { name, pin });
    profileName.value = "";
    addProfileOption(profile);
    await selectProfile(profile.id, profile.token);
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
  const chapterIndex = chapterIndexFor(progress.stars);
  const chapter = chapters[chapterIndex];
  const next = chapters[chapterIndex + 1];
  byId("stars").textContent =
    `${progress.stars} ${progress.stars === 1 ? "star" : "stars"}`;
  byId("chapter-number").textContent =
    `Chapter ${chapterIndex + 1} of ${chapters.length}`;
  byId("chapter-name").textContent = chapter.name;
  byId("chapter-story").textContent = chapter.story;
  byId("landscape").dataset.scene = chapter.scene;
  renderTrail(chapterIndex);
  garden.updateChapter(chapterIndex);
  brainrot.updateStars(progress.stars);
  const left = next?.stars - progress.stars;
  byId("checkpoint").textContent = next
    ? `${left} ${left === 1 ? "star" : "stars"} to the next chapter`
    : "Every chapter is unlocked!";
}

chapterToggle.addEventListener("click", () => {
  const showAll = chapterToggle.getAttribute("aria-expanded") !== "true";
  chapterToggle.setAttribute("aria-expanded", String(showAll));
  renderTrail(chapterIndexFor(progress.stars));
});

function renderTrail(chapterIndex) {
  const showAll = chapterToggle.getAttribute("aria-expanded") === "true";
  const state = `${chapterIndex}:${showAll}`;
  if (chapterList.dataset.rendered === state) return;
  chapterList.dataset.rendered = state;
  const start = showAll ? 0 : trailStartFor(chapterIndex);
  const visible = showAll ? chapters : chapters.slice(start, start + 4);
  chapterList.start = start + 1;
  chapterList.toggleAttribute("data-expanded", showAll);
  chapterToggle.textContent = showAll
    ? "Show nearby chapters"
    : `See all ${chapters.length} chapters`;
  chapterList.replaceChildren(
    ...visible.map(({ stars, name, icon }, offset) => {
      const index = start + offset;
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
      if (showAll) title.textContent = `${index + 1}. ${name}`;
      label.append(title, detail);
      item.append(badge, label);
      return item;
    }),
  );
  if (showAll) {
    const current = chapterList.querySelector('[aria-current="step"]');
    chapterList.scrollTop +=
      current.getBoundingClientRect().top -
      chapterList.getBoundingClientRect().top;
  }
}

function buildKeyboard() {
  for (const row of ["qwertyuiop", "asdfghjkl;", "zxcvbnm", " "]) {
    const line = document.createElement("div");
    line.className = "key-row";
    for (const key of row) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = key === " " ? "key space-key" : "key";
      const label = document.createElement("span");
      label.className = "key-label";
      label.textContent = key === " " ? "Space" : key.toUpperCase();
      button.append(label);
      line.append(button);
      if (key === ";") {
        button.disabled = true;
        button.setAttribute("aria-label", "Semicolon");
        continue;
      }
      button.addEventListener("click", (event) => {
        if (!round || round.index === round.text.length) return;
        if (event.detail > 0) typing.focus({ preventScroll: true });
        press(key);
      });
      keys.set(key, button);
    }
    byId("keyboard").append(line);
  }
}

const fingerTips = {
  pinky: [12, 8],
  ring: [46, 4],
  middle: [83, 0],
  index: [118, 6],
  thumb: [147, 64],
};

function positionHands() {
  const frame = keyboardStage.getBoundingClientRect();
  if (frame.width === 0) return;
  const left = keys.get("f").getBoundingClientRect();
  const right = keys.get("j").getBoundingClientRect();
  const step = left.x - keys.get("d").getBoundingClientRect().x;
  const scale = step / 35;
  const homeY = left.top - frame.top + left.height * 0.42 - 6 * scale;

  const expected = round?.text[round.index];
  const guide = fingerGuide(expected);
  const [activeHand, activeFinger] = guide?.id.split("-") ?? [];
  const target = keys.get(expected)?.getBoundingClientRect();

  for (const [hand, home, direction] of [
    ["left", left, 1],
    ["right", right, -1],
  ]) {
    let x = home.x + home.width / 2 - frame.x;
    let y = homeY;
    if (hand === activeHand && target) {
      const [tipX, tipY] = fingerTips[activeFinger];
      const targetX =
        target.left + target.width * (expected === " " ? 0.62 : 0.5);
      x = targetX - frame.x + direction * scale * (118 - tipX);
      y = target.top + target.height * 0.42 - frame.y - tipY * scale;
    }
    byId("guide-" + hand).setAttribute(
      "transform",
      `translate(${x} ${y}) scale(${direction * scale} ${scale}) translate(-118 0)`,
    );
  }
}

function newRound() {
  const { lines, focus, letters, sentence } = lesson.next(progress);
  const text = lines.join(" ");
  byId("instruction").textContent = sentence
    ? "Type the sentences one word at a time."
    : "Type the letters you see. Take your time!";
  roundLetters = letters;
  roundResult.hidden = true;
  practiceGoal.hidden = letters.length === 26;
  byId("practice-letters").textContent =
    letters.length <= 8
      ? `Practice letters: ${[...letters.toUpperCase()].join(" ")}`
      : `${letters.length} practice letters unlocked`;
  round = startRound(text);
  focusLetter = focus == null ? null : String.fromCodePoint(focus);
  byId("target").textContent = text;
  letterNodes = [];
  prompt.replaceChildren();
  prompt.style.setProperty(
    "--line-length",
    Math.max(lines[0].length + 1, lines[1].length),
  );
  for (const [index, line] of lines.entries()) {
    const row = document.createElement("div");
    row.className = "prompt-line";
    const lineText = index < lines.length - 1 ? line + " " : line;
    for (const word of lineText.match(/\S+ ?/g)) {
      const group = document.createElement("span");
      group.className = "word";
      for (const char of word) {
        const letter = document.createElement("span");
        letter.className = char === " " ? "letter space-letter" : "letter";
        letter.textContent = char === " " ? "␣" : char;
        group.append(letter);
        letterNodes.push(letter);
      }
      row.append(group);
    }
    prompt.append(row);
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
    const unlocked = value === " " || roundLetters.includes(value);
    key.toggleAttribute("data-locked", !unlocked);
    key.disabled = complete || !unlocked;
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
  positionHands();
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
  const previousEggs = eggsEarned(progress.stars);
  let completedChapter;
  const previousLetters = practiceLetters(progress.letterCount);
  savingRound = true;
  profileControls.disabled = true;
  renderRound();
  feedback.textContent = "Saving your star…";
  try {
    progress = await api("/" + profileId + "/rounds", {
      saveId: pendingSaveId,
      steps: round.steps,
      letterCount: roundLetters.length,
    });
    pendingSaveId = null;
    renderStory();
    const earned = eggsEarned(progress.stars);
    if (earned > previousEggs) completedChapter = chapters[earned - 1].name;
    const chapter = byId("chapter-name").textContent;
    const reward =
      previousChapter === chapter
        ? "You earned a star!"
        : `New chapter unlocked: ${chapter}! New friend: ${chapterFriends[chapterIndexFor(progress.stars)].name}.`;
    const addedLetters = practiceLetters(progress.letterCount).slice(
      previousLetters.length,
    );
    feedback.textContent = addedLetters
      ? `${reward} New ${addedLetters.length === 1 ? "letter" : "letters"}: ${[...addedLetters.toUpperCase()].join(" ")}`
      : reward;
    const { accuracy, wpm } = roundStats(round.steps);
    const accuracyLabel = Math.floor(accuracy * 100) + "% accuracy";
    const speedLabel = Math.floor(wpm) + " WPM";
    const nextLetter =
      !addedLetters && progress.letterCount < 26
        ? ` · ${progress.recentRounds.filter(Boolean).length}/${mastery.requiredRounds} rounds toward the next letter`
        : "";
    roundResult.textContent = `${accuracyLabel} · ${speedLabel}${nextLetter}`;
    roundResult.hidden = false;
  } catch {
    if (profileId) {
      feedback.textContent = "Couldn't save your star. Try saving again.";
    } else {
      profileStatus.textContent = "Enter your PIN again to continue.";
    }
  } finally {
    savingRound = false;
    profileControls.disabled = pendingSaveId != null;
    if (round) {
      renderRound();
      action.focus({ preventScroll: true });
    }
  }
  if (completedChapter) brainrot.celebrate(completedChapter);
}

function press(key) {
  if (!profileId || !round || profileControls.disabled) return;
  const next = typeKey(round, key, performance.now());
  if (next === round) return;
  sounds.key();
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
  sounds.start();
  if (pendingSaveId) {
    void saveRound();
    return;
  }
  if (!profileId || !round || profileControls.disabled) return;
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

window.addEventListener("pageshow", (event) => {
  if (event.persisted && playerToken) lockPlayer();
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
  if (profiles.some(({ id }) => id === remembered)) {
    profileSelect.value = remembered;
    profileLogin.hidden = false;
  }
  profileControls.disabled = false;
} catch (error) {
  console.error(error);
  profileStatus.textContent =
    "Couldn't load the adventure. Reload the page to try again.";
}
