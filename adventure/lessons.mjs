import { Geometry, Language, Layout, loadKeyboard } from "@keybr/keyboard";
import { GuidedLesson, lessonProps } from "@keybr/lesson";
import {
  censor,
  Filter,
  makePhoneticModel,
  PhoneticModel,
} from "@keybr/phonetic-model";
import { LCG, randomSample, randomSamples } from "@keybr/rand";
import { MutableKeyStatsMap, Result, TextType } from "@keybr/result";
import { Settings } from "@keybr/settings";
import { Histogram } from "@keybr/textinput";
import { practiceLetters } from "./game.mjs";
import { practiceSentences } from "./story.mjs";

const words = (
  "ace acorn add air alien and ant ape apple are area art ate bear bee bird blue boat book boot box bunny " +
  "cake camp cat cave chip clap cloud coast coral crab creek deer den dive dog " +
  "dad deed doll dot dragon draw drum duck dune eagle ear earn earth eat echo egg elm elk enter fan fern " +
  "fin fire fish flag flip flower fog fox frog fun game gate gem gift glow goat " +
  "gold grass green hat hill hike home hope hut ice ink island jam jar jazz jump " +
  "inlet inn inner kite lake lair lamb late leaf lean leap learn lemon lens lent letter line lint lion little log loon map maze mint mist moon " +
  "moss mouse mug near neat nest net night note oak ocean otter owl paint panda park path " +
  "peach pear pebble pen pine pink pond pop puff quack queen quick quiet quilt quiz rail rain rainbow ray real reed reef retain " +
  "retina retire rice ring river road rock rose sad sail sand sea see seed shell ship shine shore sing sit sky " +
  "sled snow song star stone sun tail tale tea tear teen tell ten tent tie tide tiger tile tilt tin tire toast trail train trainer treat tree trip " +
  "tulip turtle van vine wave whale wing wish wolf wood worm yak yarn zebra zip zoom"
).split(" ");

export function makeLessonEngine(modelData) {
  const keyboard = loadKeyboard(Layout.EN_US, Geometry.ANSI_101);
  const settings = new Settings()
    .set(lessonProps.targetSpeed, 100)
    .set(lessonProps.guided.alphabetSize, 1)
    .set(lessonProps.guided.recoverKeys, true);
  const model = censor(makePhoneticModel(Language.EN, modelData));
  let lesson;
  let lessonLetters;
  const rng = LCG(Date.now());

  function asResult(steps) {
    const histogram = Histogram.from(
      steps.map((step) => ({
        ...step,
        // Treat a corrected key as a slow hit so it gets more practice.
        timeToType: Math.min(
          12_000,
          step.typo ? Math.max(1_200, step.timeToType) : step.timeToType,
        ),
        typo: false,
      })),
    );
    return new Result(
      Layout.EN_US,
      TextType.GENERATED,
      Date.now(),
      steps.length,
      0,
      0,
      histogram,
    );
  }

  return {
    next({ history, letterCount, stars }) {
      const letters = practiceLetters(letterCount);
      if (letters !== lessonLetters) {
        const allowed = new Set(
          Array.from(letters, (letter) => letter.codePointAt(0)),
        );
        lesson = new GuidedLesson(
          settings,
          keyboard,
          PhoneticModel.restrict(model, allowed),
          words,
        );
        lessonLetters = letters;
      }
      const stats = new MutableKeyStatsMap(lesson.letters);
      for (const steps of history) {
        stats.append(asResult(steps));
      }
      const keys = lesson.update(stats);
      const focused = keys.findFocusedKey()?.letter.codePoint;
      const newest = letters.at(-1);
      const practicedNewest = history.some((steps) =>
        steps.some((step) => step.codePoint === newest.codePointAt(0)),
      );
      const focus =
        letters.length > 3 && !practicedNewest
          ? newest.codePointAt(0)
          : (focused ?? null);
      if (
        letterCount === 26 ||
        (letterCount >= 16 && stars >= 38 && stars % 2 === 0)
      ) {
        const sentences = practiceSentences(letters, focus);
        if (sentences.length > 0) {
          const first = randomSample(sentences, rng);
          const remaining = (
            sentences.length > 1 ? sentences : practiceSentences(letters, null)
          ).filter((sentence) => sentence !== first);
          return {
            lines: [first, randomSample(remaining, rng)],
            focus,
            letters,
            sentence: true,
          };
        }
      }
      const availableWords = lesson.dictionary.find(
        new Filter(keys.findIncludedKeys(), null),
      );
      const focusWords =
        focus == null
          ? availableWords
          : availableWords.filter((word) =>
              word.includes(String.fromCodePoint(focus)),
            );
      const count = letters.length <= 5 ? 3 : letters.length < 12 ? 4 : 5;
      function makeLine() {
        const selected = randomSamples(
          focusWords,
          Math.min(count, focusWords.length),
          rng,
        );
        selected.push(
          ...randomSamples(
            availableWords.filter((word) => !selected.includes(word)),
            count - selected.length,
            rng,
          ),
        );
        return randomSamples(selected, selected.length, rng).join(" ");
      }
      return { lines: [makeLine(), makeLine()], focus, letters };
    },
  };
}
