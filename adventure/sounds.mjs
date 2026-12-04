export function createGameSounds(clickUrl, initiallyEnabled) {
  let enabled = initiallyEnabled;
  let audio;
  let volume;
  let click;

  function start() {
    if (!enabled) return;
    const AudioContext =
      globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!AudioContext) return;
    try {
      if (!audio) {
        audio = new AudioContext();
        volume = audio.createGain();
        volume.gain.value = 0.5;
        volume.connect(audio.destination);
        click = fetch(clickUrl)
          .then((response) => response.arrayBuffer())
          .then((bytes) => audio.decodeAudioData(bytes))
          .catch(() => null);
      }
      if (audio.state === "suspended") void audio.resume().catch(() => {});
    } catch {
      // Sound is optional for the typing game.
    }
  }

  function play(buffer) {
    if (!enabled || !audio || !volume || !buffer) return;
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.connect(volume);
    source.start();
  }

  return {
    start,
    key() {
      start();
      void click?.then(play).catch(() => {});
    },
    setEnabled(value) {
      enabled = value;
      if (volume) volume.gain.value = value ? 0.5 : 0;
      if (enabled) start();
    },
  };
}
