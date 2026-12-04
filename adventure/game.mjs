const historyLimit = 100;

export function newSaveId(random = globalThis.crypto) {
  const bytes = random.getRandomValues(new Uint8Array(16));
  // Set the version and variant bits for a UUIDv4.
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

export function startRound(text) {
  return { text, index: 0, mistake: false, lastKeyTime: null, steps: [] };
}

export function typeKey(round, key, time) {
  if (
    round.index === round.text.length ||
    !/^[a-z ]$/i.test(key) ||
    key.length !== 1
  ) {
    return round;
  }
  const expected = round.text[round.index];
  if (key.toLowerCase() !== expected) {
    return { ...round, mistake: true, lastKeyTime: round.lastKeyTime ?? time };
  }
  return {
    ...round,
    index: round.index + 1,
    mistake: false,
    lastKeyTime: time,
    steps: [
      ...round.steps,
      {
        codePoint: expected.codePointAt(0),
        timeToType:
          round.lastKeyTime == null
            ? 0
            : Math.round(Math.max(0, time - round.lastKeyTime)),
        typo: round.mistake,
      },
    ],
  };
}

export function recordRound(progress, round) {
  if (!round.text.length || round.index !== round.text.length) {
    return progress;
  }
  return appendProgress(progress, { stars: 1, history: [round.steps] });
}

export function appendProgress(previous, next) {
  return {
    stars: Math.min(Number.MAX_SAFE_INTEGER, previous.stars + next.stars),
    history: [...previous.history, ...next.history].slice(-historyLimit),
  };
}

export function validRoundSteps(round) {
  return (
    Array.isArray(round) &&
    round.length > 0 &&
    round.length <= 60 &&
    round.every(
      (step) =>
        step != null &&
        Object.keys(step).length === 3 &&
        (step.codePoint === 32 ||
          (Number.isInteger(step.codePoint) &&
            step.codePoint >= 97 &&
            step.codePoint <= 122)) &&
        Number.isSafeInteger(step.timeToType) &&
        step.timeToType >= 0 &&
        typeof step.typo === "boolean",
    )
  );
}

export function validateProgress(saved) {
  return (
    saved != null &&
    Number.isSafeInteger(saved.stars) &&
    saved.stars >= 0 &&
    Array.isArray(saved.history) &&
    saved.history.length <= Math.min(saved.stars, historyLimit) &&
    saved.history.every(validRoundSteps)
  );
}

export function readProgress(value) {
  try {
    const saved = JSON.parse(value);
    if (validateProgress(saved)) return saved;
  } catch {
    // An unavailable or damaged save starts a fresh game.
  }
  return { stars: 0, history: [] };
}
