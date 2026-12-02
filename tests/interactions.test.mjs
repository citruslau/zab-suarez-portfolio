import { test } from "node:test";
import assert from "node:assert/strict";
import { mountNavigation } from "../public/scripts/navigation.mjs";
import { attemptPlayback } from "../public/scripts/video.mjs";

function navigationFixture() {
  const doc = new EventTarget();
  function node() {
    const element = new EventTarget();
    const classes = new Set(),
      attributes = new Map();
    element.classList = {
      toggle(name, value) {
        value ? classes.add(name) : classes.delete(name);
      },
      contains: (name) => classes.has(name),
    };
    element.setAttribute = (key, value) => attributes.set(key, value);
    element.getAttribute = (key) => attributes.get(key);
    element.focus = () => {
      doc.activeElement = element;
    };
    element.style = {};
    return element;
  }
  const header = node(),
    panel = node(),
    toggle = node(),
    page = node(),
    body = node();
  const links = [node(), node(), node()],
    labels = [{ textContent: "Menu" }, { textContent: "Menu" }];
  panel.querySelectorAll = () => links;
  toggle.querySelector = () => ({ querySelectorAll: () => labels });
  body.style.overflow = "clip";
  const api = mountNavigation({
    header,
    panel,
    toggle,
    page,
    body,
    document: doc,
  });
  return { api, header, panel, toggle, page, body, doc, links };
}

test("rapid menu toggles restore background, scrolling, and focus", () => {
  const f = navigationFixture();
  for (let i = 0; i < 10; i++) f.toggle.dispatchEvent(new Event("click"));
  assert.equal(f.toggle.getAttribute("aria-expanded"), "false");
  assert.equal(f.panel.inert, true);
  assert.equal(f.page.inert, false);
  assert.equal(f.body.style.overflow, "clip");
  assert.equal(f.doc.activeElement, f.toggle);
  f.api.destroy();
});

test("Escape and selecting a section both close the menu", () => {
  const f = navigationFixture();
  f.toggle.dispatchEvent(new Event("click"));
  assert.equal(f.doc.activeElement, f.links[0]);
  assert.equal(f.page.inert, true);
  const escape = new Event("keydown", { cancelable: true });
  Object.defineProperty(escape, "key", { value: "Escape" });
  f.doc.dispatchEvent(escape);
  assert.equal(f.page.inert, false);
  f.toggle.dispatchEvent(new Event("click"));
  f.links[1].dispatchEvent(new Event("click"));
  assert.equal(f.panel.getAttribute("aria-hidden"), "true");
  assert.equal(f.body.style.overflow, "clip");
  f.api.destroy();
});

test("keyboard focus wraps inside the open menu", () => {
  const f = navigationFixture();
  f.toggle.dispatchEvent(new Event("click"));
  f.links[2].focus();
  const tab = new Event("keydown", { cancelable: true });
  Object.defineProperty(tab, "key", { value: "Tab" });
  f.doc.dispatchEvent(tab);
  assert.equal(f.doc.activeElement, f.toggle);
  f.api.destroy();
});

test("blocked autoplay presents a usable play fallback and recovers on retry", async () => {
  let blocked = true;
  const video = {
    play: () =>
      blocked
        ? Promise.reject(new Error("Autoplay blocked"))
        : Promise.resolve(),
  };
  const button = { hidden: true };
  assert.equal(await attemptPlayback(video, button), false);
  assert.equal(button.hidden, false);
  blocked = false;
  assert.equal(await attemptPlayback(video, button), true);
  assert.equal(button.hidden, true);
});
