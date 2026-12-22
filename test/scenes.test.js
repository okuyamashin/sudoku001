import test from "node:test";
import assert from "node:assert/strict";
import { explain } from "../src/explain.js";
import { makeScenes } from "../web/scenes.js";
import { rows } from "./puzzles.js";

test("ランク1の手は読み上げず短く、ランク2以上の手だけを読み上げる", () => {
  for (const { puzzle } of rows.filter((_, i) => i % 40 === 0)) {
    const result = explain(puzzle, { allowTrial: true });
    const scenes = makeScenes(result);
    assert.equal(scenes.length, result.steps.length * 2 + 2);
    for (const s of scenes) {
      if (!s.step || s.step.rank === 1) {
        assert.equal(s.speech, undefined);
        if (s.step) assert.ok(s.seconds < 1);
      } else {
        assert.ok(s.speech.length > 5 && s.speech.length < 160, s.speech);
        assert.doesNotMatch(s.speech, /undefined|null|→|・|（/);
        assert.ok(s.seconds >= 2);
      }
    }
  }
});
