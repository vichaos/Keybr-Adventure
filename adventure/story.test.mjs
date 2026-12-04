import assert from "node:assert/strict";
import { test } from "node:test";
import {
  chapterFriends,
  chapterIndexFor,
  chapters,
  eggsEarned,
  practiceSentences,
  trailStartFor,
} from "./story.mjs";

test("the expanded story keeps four existing checkpoints and has 24 chapters", () => {
  assert.equal(chapters.length, 24);
  assert.deepEqual(
    chapters.slice(0, 4).map(({ stars }) => stars),
    [0, 3, 7, 12],
  );
  for (let index = 1; index < chapters.length; index++) {
    assert.equal(chapterIndexFor(chapters[index].stars - 1), index - 1);
    assert.equal(chapterIndexFor(chapters[index].stars), index);
  }
  assert.equal(chapterIndexFor(1_000), 23);
});

test("the short story trail always includes the current chapter and its next stop", () => {
  for (let index = 0; index < chapters.length; index++) {
    const start = trailStartFor(index);
    assert.ok(start >= 0 && start + 4 <= chapters.length);
    assert.ok(start <= index && index < start + 4);
    assert.ok(index === chapters.length - 1 || index + 1 < start + 4);
  }
});

test("sentences use only unlocked letters and include the practice target", () => {
  assert.deepEqual(practiceSentences("asd", null), []);
  const letters = "asdentirolchumgb";
  assert.ok(
    practiceSentences(letters, 98).includes("a bear can hear the rain"),
  );
  for (const sentence of practiceSentences(letters, 98)) {
    assert.ok(sentence.includes("b"));
    assert.ok(
      [...sentence].every(
        (letter) => letter === " " || letters.includes(letter),
      ),
    );
  }
  const full = "abcdefghijklmnopqrstuvwxyz";
  for (const letter of full) {
    assert.ok(
      practiceSentences(full, letter.codePointAt(0)).length > 0,
      letter,
    );
  }
});

test("there is one named friend for each chapter", () => {
  assert.equal(chapterFriends.length, chapters.length);
  assert.equal(
    new Set(chapterFriends.map(({ name }) => name)).size,
    chapters.length,
  );
});

test("each completed chapter earns one egg, including the finale", () => {
  const completionStars = chapters.slice(1).map(({ stars }) => stars);
  completionStars.push(chapters.at(-1).stars + 1);
  for (const [index, stars] of completionStars.entries()) {
    assert.equal(eggsEarned(stars - 1), index);
    assert.equal(eggsEarned(stars), index + 1);
  }
  assert.equal(eggsEarned(1000), 24);
});
