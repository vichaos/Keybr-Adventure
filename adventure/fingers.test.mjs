import assert from "node:assert/strict";
import { test } from "node:test";
import { fingerGuide } from "./fingers.mjs";

test("QWERTY practice covers each finger on both hands", () => {
  const expected = {
    q: "left-pinky",
    s: "left-ring",
    e: "left-middle",
    f: "left-index",
    j: "right-index",
    k: "right-middle",
    l: "right-ring",
    p: "right-pinky",
  };
  for (const [key, finger] of Object.entries(expected)) {
    assert.equal(fingerGuide(key).id, finger);
  }
  for (const key of "abcdefghijklmnopqrstuvwxyz") assert.ok(fingerGuide(key));
});

test("space shows the right thumb and a finished round has no finger cue", () => {
  assert.deepEqual(fingerGuide(" "), {
    label: "Right thumb",
    id: "right-thumb",
  });
  assert.equal(fingerGuide(undefined), null);
});
