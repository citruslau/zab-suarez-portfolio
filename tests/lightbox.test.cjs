const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");

// Exercise the actual state machine, with only its DOM boundary replaced.
function lightbox() {
  const source = readFileSync(
    join(__dirname, "../public/portfolio.js"),
    "utf8",
  );
  const start = source.indexOf("let links = []");
  const end = source.indexOf(
    'document.querySelectorAll(".gallery-component")',
    start,
  );
  assert.ok(
    start > 0 && end > start,
    "Locate lightbox behavior in production code",
  );
  const classes = new Set();
  const attributes = new Map();
  const error = { hidden: true };
  let focusCalls = 0;
  const modal = {
    classList: {
      add: (...items) => items.forEach((item) => classes.add(item)),
      remove: (...items) => items.forEach((item) => classes.delete(item)),
      contains: (item) => classes.has(item),
    },
    setAttribute: (name, value) => attributes.set(name, value),
    querySelector: () => error,
    focus: () => focusCalls++,
  };
  const image = {
    src: null,
    alt: "",
    style: { setProperty() {} },
    addEventListener() {},
    removeAttribute(name) {
      if (name === "src") this.src = null;
    },
  };
  const wrapper = { inert: false };
  const context = {
    modal,
    modalImage: image,
    wrapper,
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    delay: () => 1,
  };
  vm.createContext(context);
  vm.runInContext(
    source.slice(start, end) +
      `
    links = [0, 1, 2, 3].map(index => ({ href: index + '.webp', querySelector: () => ({alt: 'Image ' + index}) }));
    globalThis.api = { show, hide, state: () => ({ current, locked }) };
  `,
    context,
  );
  return {
    ...context.api,
    classes,
    attributes,
    image,
    wrapper,
    focusCalls: () => focusCalls,
  };
}

test("closing during navigation cancels the pending image transition", async () => {
  const gallery = lightbox();
  await gallery.show(0);
  await Promise.all([gallery.show(1), gallery.hide()]);
  assert.equal(gallery.classes.has("visible"), false);
  assert.equal(gallery.attributes.get("aria-hidden"), "true");
  assert.equal(gallery.wrapper.inert, false);
  assert.equal(gallery.image.src, null);
  assert.equal(gallery.state().current, -1);
  await gallery.show(2);
  assert.equal(
    gallery.classes.has("visible"),
    true,
    "Gallery remains usable after closing",
  );
  assert.equal(gallery.image.src, "2.webp");
});

test("closing while opening prevents a delayed focus change", async () => {
  const gallery = lightbox();
  await Promise.all([gallery.show(0), gallery.hide()]);
  assert.equal(gallery.focusCalls(), 0);
  assert.equal(gallery.classes.has("visible"), false);
  assert.equal(gallery.wrapper.inert, false);
});
