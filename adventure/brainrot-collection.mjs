import characters from "./brainrot-catalog.json";
import { eggsEarned } from "./story.mjs";

export function createBrainrot(api) {
  const byId = (id) => document.getElementById(id);
  const section = byId("brainrot");
  const count = byId("brainrot-count");
  const list = byId("brainrot-list");
  const open = byId("brainrot-open");
  const fuse = byId("brainrot-fuse");
  const retry = byId("brainrot-retry");
  const status = byId("brainrot-status");
  const dialog = byId("brainrot-dialog");
  const title = byId("brainrot-title");
  const egg = byId("brainrot-egg");
  const portrait = byId("brainrot-portrait");
  const confirm = byId("brainrot-hatch");
  const close = byId("brainrot-close");
  const note = byId("brainrot-note");
  const total = characters.length - 1;

  let id = "";
  let generation = 0;
  let earned = 0;
  let collection;
  let busy = false;

  function imageUrl(index) {
    return "./brainrot-art/" + characters[index].file;
  }

  function render() {
    const owned = collection?.characters ?? [];
    const available = earned - owned.length;
    count.textContent = collection
      ? owned.length +
        "/" +
        total +
        " collected · " +
        available +
        (available === 1 ? " egg ready" : " eggs ready")
      : "";
    open.hidden = !collection || available <= 0;
    fuse.hidden = !collection || owned.length !== total || collection.fused;
    retry.hidden = Boolean(collection) || busy;
    open.disabled = fuse.disabled = confirm.disabled = busy || !collection;
  }

  function renderCollection() {
    list.replaceChildren();
    const owned = collection?.characters ?? [];
    for (const index of collection?.fused ? [...owned, total] : owned) {
      const item = document.createElement("li");
      const photo = document.createElement("img");
      photo.loading = "lazy";
      photo.src = imageUrl(index);
      photo.alt = "";
      const name = document.createElement("span");
      name.className = "brainrot-caption";
      name.textContent = characters[index].name;
      item.append(photo, name);
      list.append(item);
    }
  }

  function showEgg(completedChapter) {
    if (!id || dialog.open) return;
    dialog.removeAttribute("data-fusion");
    title.textContent = "A Brainrot egg!";
    note.textContent = completedChapter
      ? completedChapter + " complete. What will hatch?"
      : "What will hatch?";
    egg.hidden = false;
    portrait.hidden = true;
    confirm.hidden = false;
    close.textContent = "Later";
    dialog.showModal();
  }

  function showCharacter(index) {
    dialog.toggleAttribute("data-fusion", index === total);
    title.textContent = "Ciao! I'm " + characters[index].name + ".";
    note.textContent =
      index === total
        ? "All 24 friends fused into one legendary character!"
        : "Added to your collection.";
    egg.hidden = true;
    confirm.hidden = true;
    const finale = index === total;
    const reducedMotion = matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    portrait.src = finale
      ? reducedMotion
        ? "./brainrot-art/finale-banana-still.png"
        : "./brainrot-art/finale-banana.gif"
      : imageUrl(index);
    portrait.alt = finale ? "A Minion holds up a banana." : "";
    portrait.hidden = false;
    close.textContent = "Keep playing";
    if (!dialog.open) dialog.showModal();
    close.focus();
  }

  async function loadCollection() {
    const current = generation;
    busy = true;
    status.textContent = "";
    render();
    try {
      const result = await api("/" + id + "/brainrot");
      if (current !== generation) return;
      collection = result;
      earned = Math.max(earned, result.earned);
      renderCollection();
    } catch {
      if (current === generation) {
        status.textContent = "Couldn't load your collection. Try again.";
      }
    } finally {
      if (current === generation) {
        busy = false;
        render();
      }
    }
  }

  async function collect(fusion) {
    if (!collection || busy) return;
    const current = generation;
    const order = collection.characters.length;
    busy = true;
    status.textContent = "";
    render();
    try {
      const result = await api(
        "/" + id + "/brainrot",
        fusion ? { fuse: true } : { egg: order },
      );
      if (current !== generation) return;
      collection = result;
      earned = result.earned;
      renderCollection();
      showCharacter(fusion ? total : result.characters[order]);
    } catch (error) {
      if (current !== generation) return;
      (dialog.open ? note : status).textContent =
        error.message || "Couldn't claim your reward. Try again.";
    } finally {
      if (current === generation) {
        busy = false;
        render();
      }
    }
  }

  open.addEventListener("click", () => showEgg());
  fuse.addEventListener("click", () => void collect(true));
  retry.addEventListener("click", () => void loadCollection());
  confirm.addEventListener("click", () => void collect(false));
  close.addEventListener("click", () => dialog.close());

  return {
    load(profileId, stars) {
      generation++;
      id = profileId;
      earned = eggsEarned(stars);
      section.hidden = false;
      void loadCollection();
    },
    hide() {
      generation++;
      id = "";
      earned = 0;
      collection = undefined;
      busy = false;
      section.hidden = true;
      if (dialog.open) dialog.close();
      portrait.removeAttribute("src");
      list.replaceChildren();
    },
    updateStars(stars) {
      if (!id) return;
      earned = eggsEarned(stars);
      render();
    },
    celebrate(chapter) {
      showEgg(chapter);
    },
  };
}
