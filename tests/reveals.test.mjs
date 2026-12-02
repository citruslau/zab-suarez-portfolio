import { test } from "node:test";
import assert from "node:assert/strict";
import { mountReveals } from "../public/scripts/reveals.mjs";

test("a small reveal inside a clipped row is triggered from its final position", async () => {
  const reduced = new EventTarget();
  reduced.matches = false;
  const animations = [];
  const element = {
    style: {},
    dataset: { delay: 0, duration: 1.2 },
    animate(frames, options) {
      animations.push({ frames, options });
      return { finished: new Promise(() => {}), cancel() {}, finish() {} };
    },
  };
  class ClippedRowObserver {
    constructor(callback) {
      this.callback = callback;
    }
    observe(target) {
      // A 31px row clips a child translated downward by 120px entirely.
      queueMicrotask(() =>
        this.callback([
          {
            target,
            isIntersecting: target.style.transform !== "translateY(120px)",
          },
        ]),
      );
    }
    unobserve() {}
    disconnect() {}
  }
  const cleanup = mountReveals(reduced, [element], ClippedRowObserver);
  await Promise.resolve();
  assert.equal(
    animations.length,
    1,
    "The contact button must not stay invisible inside its clipped parent",
  );
  assert.equal(
    animations[0].frames[0].transform,
    "translateY(120px)",
    "Keep the original entry motion",
  );
  assert.equal(animations[0].options.duration, 1200);
  cleanup();
});
