import { chapterFriends } from "./story.mjs";

export function createGarden(api) {
  const panel = document.getElementById("friend-garden");
  const select = document.getElementById("garden-friend");
  const count = document.getElementById("garden-count");
  const status = document.getElementById("garden-status");
  const board = document.getElementById("garden-board");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let profileId = "";
  let revision = 0;
  let earned = 0;
  let placements = [];
  let selected = 0;
  let ready = false;
  let saving = false;

  const slots = chapterFriends.map((_, slot) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "garden-spot";
    const character = document.createElement("span");
    character.className = "garden-character";
    character.setAttribute("aria-hidden", "true");
    button.append(character);
    button.addEventListener("click", () => void chooseSlot(slot));
    board.append(button);
    return button;
  });

  function render() {
    const occupied = new Map(
      placements.map(({ chapter, slot }) => [slot, chapter]),
    );
    const placed = new Set(placements.map(({ chapter }) => chapter));
    count.textContent = `${earned} unlocked · ${placed.size} placed`;
    select.replaceChildren(
      ...chapterFriends
        .slice(0, earned)
        .map(
          ({ name, icon }, chapter) =>
            new Option(
              `${icon} ${name}${placed.has(chapter) ? " · Placed" : ""}`,
              String(chapter),
            ),
        ),
    );
    select.value = String(selected);
    select.disabled = !ready || saving;
    for (const [slot, button] of slots.entries()) {
      const chapter = occupied.get(slot);
      const friend = chapter == null ? null : chapterFriends[chapter];
      button.firstElementChild.textContent = friend?.icon ?? "+";
      button.classList.toggle("has-friend", Boolean(friend));
      button.classList.toggle(
        "selected-friend",
        friend != null && chapter === selected,
      );
      button.setAttribute(
        "aria-label",
        friend ? `${friend.name}, spot ${slot + 1}` : `Empty spot ${slot + 1}`,
      );
      button.disabled = !ready || saving;
    }
  }

  document.getElementById("garden-link").addEventListener("click", () => {
    panel.querySelector("details").open = true;
  });

  select.addEventListener("change", () => {
    selected = Number(select.value);
    status.textContent = `Choose an empty spot for ${chapterFriends[selected].name}.`;
    render();
  });

  async function chooseSlot(slot) {
    if (!ready || saving) return;
    const occupant = placements.find((placement) => placement.slot === slot);
    if (occupant) {
      selected = occupant.chapter;
      status.textContent = `Choose an empty spot to move ${chapterFriends[selected].name}.`;
      render();
      return;
    }
    const current = revision;
    const path = "/" + profileId + "/garden";
    const chapter = selected;
    let placed = false;
    saving = true;
    render();
    try {
      const saved = await api(path, { chapter, slot });
      if (revision !== current) return;
      placements = saved;
      placed = true;
      status.textContent = `${chapterFriends[chapter].name} is in the garden!`;
    } catch (error) {
      if (revision !== current) return;
      status.textContent =
        error.message || "Couldn't save that spot. Try again.";
      try {
        const fresh = await api(path);
        if (revision === current) placements = fresh;
      } catch {
        // Keep the last garden we could load.
      }
    } finally {
      if (revision === current) {
        saving = false;
        render();
        const button = slots[slot];
        button.focus({ preventScroll: true });
        if (placed && !reducedMotion.matches) {
          button.firstElementChild.animate(
            [{ scale: 0.75 }, { scale: 1.24, offset: 0.55 }, { scale: 1 }],
            { duration: 380, easing: "ease-out" },
          );
        }
      }
    }
  }

  return {
    hide() {
      revision++;
      profileId = "";
      earned = 0;
      placements = [];
      selected = 0;
      ready = false;
      saving = false;
      status.textContent = "";
      panel.hidden = true;
      render();
    },
    async load(id, chapterIndex) {
      const current = ++revision;
      profileId = id;
      earned = chapterIndex + 1;
      selected = 0;
      placements = [];
      ready = false;
      saving = false;
      panel.hidden = false;
      status.textContent = "Loading your garden…";
      render();
      try {
        const saved = await api("/" + id + "/garden");
        if (revision !== current) return;
        placements = saved;
        const firstUnplaced = chapterFriends
          .slice(0, earned)
          .findIndex(
            (_, chapter) =>
              !placements.some((placement) => placement.chapter === chapter),
          );
        selected = firstUnplaced < 0 ? 0 : firstUnplaced;
        ready = true;
        status.textContent = "";
      } catch {
        if (revision !== current) return;
        status.textContent =
          "Couldn't load the garden. Reload the page to try again.";
      }
      render();
    },
    updateChapter(chapterIndex) {
      if (!profileId || chapterIndex + 1 === earned) return;
      if (chapterIndex + 1 > earned) {
        selected = chapterIndex;
        status.textContent = `${chapterFriends[chapterIndex].name} is ready to place!`;
      }
      earned = chapterIndex + 1;
      render();
    },
  };
}
