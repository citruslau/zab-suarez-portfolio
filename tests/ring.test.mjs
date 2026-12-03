import { test } from "node:test";
import assert from "node:assert/strict";
import { mountRing } from "../public/scripts/ring.mjs";

function ringFixture(t, initialScroll) {
  let nextFrame;
  const nodes = new Map(
    [".ring-anchor", ".ring-scale", ".ring-rotator"].map((name) => [
      name,
      { style: {} },
    ]),
  );
  const region = new EventTarget();
  region.querySelector = (selector) => nodes.get(selector);
  class Observer {
    observe() {}
    disconnect() {}
  }
  const globals = {
    scrollY: initialScroll,
    document: { hidden: false },
    requestAnimationFrame(callback) {
      nextFrame = callback;
      return 1;
    },
    cancelAnimationFrame() {},
    ResizeObserver: Observer,
    IntersectionObserver: Observer,
  };
  const previous = new Map(
    Object.keys(globals).map((name) => [
      name,
      Object.getOwnPropertyDescriptor(globalThis, name),
    ]),
  );
  Object.assign(globalThis, globals);
  const reduced = { matches: false };
  const cleanup = mountRing(region, reduced);
  t.after(() => {
    cleanup();
    for (const [name, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  });
  return {
    reduced,
    frame(scroll) {
      globalThis.scrollY = scroll;
      nextFrame(1000);
      return nodes.get(".ring-anchor").style.transform;
    },
  };
}

test("refreshing mid-page does not clip the ring on returning to the top", (t) => {
  const ring = ringFixture(t, 1440);
  ring.frame(1440);
  assert.equal(ring.frame(0), "translateY(0px)");
  assert.equal(ring.frame(400), "translateY(80px)");
});

test("normal parallax and reduced motion retain their existing behavior", (t) => {
  const ring = ringFixture(t, 0);
  assert.equal(ring.frame(0), "translateY(0px)");
  assert.equal(ring.frame(400), "translateY(80px)");
  ring.reduced.matches = true;
  assert.equal(ring.frame(400), "translateY(0px)");
});
