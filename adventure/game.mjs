const historyLimit = 100;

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
  return {
    stars: progress.stars + 1,
    history: [...progress.history, round.steps].slice(-historyLimit),
  };
}

export function readProgress(value) {
  try {
    const saved = JSON.parse(value);
    if (
      Number.isSafeInteger(saved.stars) &&
      saved.stars >= 0 &&
      Array.isArray(saved.history) &&
      saved.history.length <= Math.min(saved.stars, historyLimit) &&
      saved.history.every(
        (round) =>
          Array.isArray(round) &&
          round.length > 0 &&
          round.length <= 60 &&
          round.every(
            (step) =>
              step != null &&
              (step.codePoint === 32 ||
                (Number.isInteger(step.codePoint) &&
                  step.codePoint >= 97 &&
                  step.codePoint <= 122)) &&
              Number.isSafeInteger(step.timeToType) &&
              step.timeToType >= 0 &&
              typeof step.typo === "boolean",
          ),
      )
    ) {
      return saved;
    }
  } catch {
    // An unavailable or damaged save starts a fresh game.
  }
  return { stars: 0, history: [] };
}
