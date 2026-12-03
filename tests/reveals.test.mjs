import { test } from "node:test";
import assert from "node:assert/strict";
import { mountReveals } from "../public/scripts/reveals.mjs";

function heroRevealFixture() {
  const reduced = new EventTarget();
  reduced.matches = false;
  const animations = [];
  let emit;
  const observed = new Set();
  const view = new EventTarget();
  view.scrollY = 0;
  const element = {
    style: {},
    dataset: { delay: 1.7, duration: 1.2, revealInitialOnly: "" },
    ownerDocument: { defaultView: view },
    animate(frames, options) {
      const animation = {
        frames,
        options,
        cancelled: false,
        finished: new Promise(() => {}),
        cancel() { this.cancelled = true; },
        finish() {},
      };
      animations.push(animation);
      return animation;
    },
  };
  class Observer {
    constructor(callback) { emit = callback; }
    observe(target) { observed.add(target); }
    unobserve(target) { observed.delete(target); }
    disconnect() { observed.clear(); }
  }
  const cleanup = mountReveals(reduced, [element], Observer);
  return {
    element, animations, observed, cleanup,
    intersect(isIntersecting) {
      if (observed.has(element)) emit([{ target: element, isIntersecting }]);
    },
    scroll(y) {
      view.scrollY = y;
      view.dispatchEvent(new Event("scroll"));
    },
  };
}

test("a hero below the restored viewport is ready before returning to the top", () => {
  const f = heroRevealFixture();
  f.intersect(false);
  assert.equal(f.element.style.opacity, "1");
  assert.equal(f.element.style.transform, "none");
  assert.equal(f.observed.has(f.element), false);
  f.intersect(true);
  assert.equal(f.animations.length, 0, "Returning must not start a delayed entrance");
  f.cleanup();
});

test("scrolling during the initial hero delay makes it ready on return", () => {
  const f = heroRevealFixture();
  f.intersect(true);
  assert.equal(f.animations.length, 1);
  assert.equal(f.animations[0].options.delay, 1700, "Keep the initial entrance");
  f.scroll(400);
  assert.equal(f.animations[0].cancelled, true);
  assert.equal(f.element.style.opacity, "1");
  assert.equal(f.element.style.transform, "none");
  f.intersect(true);
  assert.equal(f.animations.length, 1, "Returning must not replay the entrance");
  f.cleanup();
});

test("animation clipping alone does not cancel the initial hero entrance", () => {
  const f = heroRevealFixture();
  f.intersect(true);
  f.intersect(false);
  assert.equal(f.animations[0].cancelled, false);
  f.scroll(0);
  assert.equal(f.animations[0].cancelled, false, "No scroll position changed");
  f.cleanup();
});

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
