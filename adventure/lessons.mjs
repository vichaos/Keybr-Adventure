import { Geometry, Language, Layout, loadKeyboard } from "@keybr/keyboard";
import { GuidedLesson, lessonProps } from "@keybr/lesson";
import { censor, Filter, makePhoneticModel } from "@keybr/phonetic-model";
import { LCG, randomSamples } from "@keybr/rand";
import { MutableKeyStatsMap, Result, TextType } from "@keybr/result";
import { Settings } from "@keybr/settings";
import { Histogram } from "@keybr/textinput";

const words = (
  "ace acorn air alien ant ape apple are area art ate bear bee bird blue boat book boot box bunny " +
  "cake camp cat cave chip clap cloud coast coral crab creek deer den dive dog " +
  "doll dot dragon draw drum duck dune eagle ear earn earth eat echo egg elm elk enter fan fern " +
  "fin fire fish flag flip flower fog fox frog fun game gate gem gift glow goat " +
  "gold grass green hill hike home hope hut ice ink island jam jar jazz jump " +
  "inlet inn inner kite lake lair lamb late leaf lean leap learn lemon lens lent letter line lint lion little log loon map maze mint mist moon " +
  "moss mouse mug near neat nest net night note oak ocean otter owl paint panda park path " +
  "peach pear pebble pen pine pink pond pop puff rail rain rainbow ray real reed reef retain " +
  "retina retire rice ring river rock rose sail sand sea seed shell ship shine shore sing sky " +
  "sled snow song star stone sun tail tale tea tear teen tell ten tent tie tide tiger tile tilt tin tire toast trail train trainer treat tree trip " +
  "tulip turtle van vine wave whale wing wish wolf wood worm yak yarn zebra"
).split(" ");

export function makeLessonEngine(modelData) {
  const keyboard = loadKeyboard(Layout.EN_US, Geometry.ANSI_101);
  const settings = new Settings()
    .set(lessonProps.targetSpeed, 100)
    .set(lessonProps.guided.recoverKeys, true);
  const model = censor(makePhoneticModel(Language.EN, modelData));
  const lesson = new GuidedLesson(settings, keyboard, model, words);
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
    next(history) {
      const stats = new MutableKeyStatsMap(lesson.letters);
      for (const steps of history) {
        stats.append(asResult(steps));
      }
      const keys = lesson.update(stats);
      const focused = keys.findFocusedKey();
      const matching = lesson.dictionary.find(
        new Filter(keys.findIncludedKeys(), focused),
      );
      const text =
        matching.length >= 4
          ? randomSamples(matching, 4, rng).join(" ")
          : lesson.generate(keys, rng).split(" ").slice(0, 4).join(" ");
      return { text, focus: focused?.letter.codePoint ?? null };
    },
  };
}
