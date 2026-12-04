const historyLimit = 100;
const letterOrder = "asdentirolchumgbfpwyvkxjqz";

export const mastery = {
  requiredRounds: 8,
  windowSize: 10,
  accuracy: 0.9,
  wpm: 8,
};

export function practiceLetters(letterCount) {
  return letterOrder.slice(0, letterCount);
}

function legacyLetterCount(stars) {
  return Math.min(letterOrder.length, 3 + Math.floor(stars / 3));
}

export function validLetterCount(count) {
  return Number.isInteger(count) && count >= 3 && count <= letterOrder.length;
}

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
  return recordRoundResult(progress, round.steps, progress.letterCount);
}

export function roundStats(steps) {
  const correct = steps.filter((step) => !step.typo).length;
  const elapsed = steps
    .slice(1)
    .reduce((time, step) => time + step.timeToType, 0);
  return {
    accuracy: steps.length ? correct / steps.length : 0,
    wpm: elapsed > 0 ? ((steps.length - 1) * 12_000) / elapsed : 0,
  };
}

export function recordRoundResult(progress, steps, practicedLetterCount) {
  let { letterCount, recentRounds } = progress;
  if (
    practicedLetterCount === letterCount &&
    letterCount < letterOrder.length
  ) {
    const { accuracy, wpm } = roundStats(steps);
    const qualifies = accuracy >= mastery.accuracy && wpm >= mastery.wpm;
    recentRounds = [...recentRounds, qualifies].slice(-mastery.windowSize);
    if (recentRounds.filter(Boolean).length >= mastery.requiredRounds) {
      letterCount += 1;
      recentRounds = [];
    }
  }
  return {
    stars: Math.min(Number.MAX_SAFE_INTEGER, progress.stars + 1),
    history: [...progress.history, steps].slice(-historyLimit),
    letterCount,
    recentRounds,
  };
}

export function mergeImportedProgress(legacy, current) {
  const letterCount = Math.max(
    legacy.letterCount ?? legacyLetterCount(legacy.stars),
    current.letterCount,
  );
  return {
    stars: Math.min(Number.MAX_SAFE_INTEGER, legacy.stars + current.stars),
    history: [...legacy.history, ...current.history].slice(-historyLimit),
    letterCount,
    recentRounds:
      letterCount === current.letterCount ? current.recentRounds : [],
  };
}

export function validRoundSteps(round) {
  return (
    Array.isArray(round) &&
    round.length > 0 &&
    round.length <= 80 &&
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
    saved.history.every(validRoundSteps) &&
    ((saved.letterCount === undefined && saved.recentRounds === undefined) ||
      (validLetterCount(saved.letterCount) &&
        Array.isArray(saved.recentRounds) &&
        saved.recentRounds.length <=
          Math.min(mastery.windowSize, saved.history.length) &&
        saved.recentRounds.every((result) => typeof result === "boolean")))
  );
}

export function readProgress(value) {
  try {
    const saved = JSON.parse(value);
    if (validateProgress(saved)) {
      const { stars, history } = saved;
      return {
        stars,
        history,
        letterCount: saved.letterCount ?? legacyLetterCount(stars),
        recentRounds: saved.recentRounds ?? [],
      };
    }
  } catch {
    // An unavailable or damaged save starts a fresh game.
  }
  return { stars: 0, history: [], letterCount: 3, recentRounds: [] };
}
