import modelUrl from "../packages/keybr-phonetic-model/assets/model-en.data";
import { readProgress, recordRound, startRound, typeKey } from "./game.mjs";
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
const byId = (id) => document.getElementById(id);
const typing = byId("typing");
const prompt = byId("prompt");
const feedback = byId("feedback");
const action = byId("action");
const keys = new Map();

let progress = loadProgress();
let lesson;
let round;
let focusLetter;
let started = false;
let saveAvailable = true;
let letterNodes = [];

function loadProgress() {
  try {
    return readProgress(localStorage.getItem(storageKey));
  } catch {
    return readProgress(null);
  }
}

function saveCompletedRound(completedRound) {
  const commit = () => {
    const saved = loadProgress();
    const latest = saved.stars >= progress.stars ? saved : progress;
    progress = recordRound(latest, completedRound);
    try {
      localStorage.setItem(storageKey, JSON.stringify(progress));
      saveAvailable = true;
    } catch {
      saveAvailable = false;
    }
  };

  // All tabs on this origin use the same lock for the read and write.
  return navigator.locks
    ? navigator.locks.request(storageKey, commit).catch(commit)
    : commit();
}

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
  if (!complete) {
    const hint = expected === " " ? "Space" : expected.toUpperCase();
    feedback.textContent = mistake
      ? `Try ${hint}. You've got this!`
      : focusLetter && index === 0
        ? `Practicing ${focusLetter.toUpperCase()} · First key: ${hint}`
        : `Next key: ${hint}`;
  }
  action.hidden = started && !complete;
  action.textContent = complete ? "Next round" : "Start typing";
}

async function press(key) {
  const next = typeKey(round, key, performance.now());
  if (next === round) return;
  started = true;
  round = next;
  const complete = round.index === round.text.length;
  if (complete) {
    const previousChapter = byId("chapter-name").textContent;
    await saveCompletedRound(round);
    renderStory();
    const currentChapter = byId("chapter-name").textContent;
    const message =
      previousChapter === currentChapter
        ? "You earned a star!"
        : `New chapter unlocked: ${currentChapter}!`;
    feedback.textContent = saveAvailable
      ? message
      : `${message} This browser couldn't save it.`;
  }
  renderRound();
  if (complete) action.focus({ preventScroll: true });
}

action.addEventListener("click", () => {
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
  if (event.key !== storageKey) return;
  const saved = readProgress(event.newValue);
  if (saved.stars > progress.stars) {
    progress = saved;
    renderStory();
  }
});

renderStory();

try {
  const response = await fetch(modelUrl);
  if (!response.ok) throw new Error(`Model request failed: ${response.status}`);
  lesson = makeLessonEngine(new Uint8Array(await response.arrayBuffer()));
  buildKeyboard();
  newRound();
  renderRound();
} catch (error) {
  console.error(error);
  prompt.textContent = "Couldn't load the first round.";
  feedback.textContent = "Reload the page to try again.";
}
