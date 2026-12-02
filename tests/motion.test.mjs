import { test } from "node:test";
import assert from "node:assert/strict";

const moduleUrl = new URL("../public/scripts/motion.mjs", import.meta.url);
test("motion module exists for the new portfolio", async () => {
  const { existsSync } = await import("node:fs");
  assert.equal(
    existsSync(moduleUrl),
    true,
    "The Framer motion implementation is missing",
  );
});

test("preloader reaches 100 then exits and cannot run indefinitely", async () => {
  const { loaderFrame } = await import(moduleUrl);
  assert.deepEqual(loaderFrame(0, 6), {
    progress: 0,
    image: 0,
    exiting: false,
    complete: false,
  });
  assert.equal(loaderFrame(120, 6).image, 1);
  assert.equal(loaderFrame(720, 6).image, 0);
  assert.equal(loaderFrame(1500, 6).progress, 100);
  assert.equal(loaderFrame(1649, 6).exiting, false);
  assert.equal(loaderFrame(1650, 6).exiting, true);
  assert.equal(loaderFrame(2450, 6).complete, true);
  assert.equal(loaderFrame(60000, 0).complete, true);
});

test("ring rotates at the reference speed regardless of frame rate", async () => {
  const { RingMotion } = await import(moduleUrl);
  const ring = new RingMotion();
  for (let i = 1; i <= 60; i++) ring.step(1 / 60, (i * 1000) / 60);
  assert.ok(Math.abs(ring.angle - 18) < 0.001);
  const ring2 = new RingMotion();
  for (let i = 1; i <= 120; i++) ring2.step(1 / 120, (i * 1000) / 120);
  assert.ok(Math.abs(ring2.angle - ring.angle) < 0.001);
});

test("drag cancellation releases the ring and resumes after two seconds", async () => {
  const { RingMotion } = await import(moduleUrl);
  const ring = new RingMotion();
  ring.down(0, 4, 0);
  ring.move(100, 4);
  ring.step(0.05, 50);
  assert.ok(ring.angle > 0);
  assert.equal(ring.dragging, true);
  ring.up(4, 100);
  ring.velocity = 0;
  const angle = ring.angle;
  ring.step(0.05, 2099);
  assert.equal(ring.angle, angle);
  ring.step(0.05, 2101);
  assert.ok(ring.angle > angle);
  assert.equal(ring.dragging, false);
});

test("unrelated pointers cannot interfere and reduced motion stops autonomous rotation", async () => {
  const { RingMotion, ringScale } = await import(moduleUrl);
  const ring = new RingMotion();
  ring.down(0, 1, 0);
  ring.move(100, 2);
  ring.up(2, 0);
  assert.equal(ring.dragging, true);
  assert.equal(ring.target, 0);
  ring.up(1, 0);
  ring.step(0.05, 5000, true);
  assert.equal(ring.angle, 0);
  ring.down(0, 3, 5000);
  ring.move(50, 3);
  ring.step(0.05, 5050, true);
  assert.ok(ring.angle > 0, "Manual rotation remains available");
  assert.ok(ringScale(320, 400) > 0);
  assert.ok(ringScale(320, 400) < ringScale(1280, 440));
});
