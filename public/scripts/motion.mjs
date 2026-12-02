// Source timings and geometry, kept independent of the DOM for regression tests.
export function loaderFrame(elapsed, count) {
  const t = Math.min(1, Math.max(0, elapsed / 1500));
  return {
    progress: Math.round((1 - (1 - t) ** 3) * 100),
    image: count ? Math.floor(Math.min(elapsed, 1650) / 120) % count : 0,
    exiting: elapsed >= 1650,
    complete: elapsed >= 2450,
  };
}

export function ringScale(width, height) {
  const radius = (7 * (236 + 4)) / (2 * Math.PI);
  const tilt = (9 * Math.PI) / 180;
  const perspective = 1 + Math.min(0.35, radius / 1300);
  const fitWidth = width / ((radius * 2 + 236) * perspective);
  const fitHeight =
    height /
    (Math.max(252 * Math.cos(tilt) + radius * 2 * Math.sin(tilt), 252) *
      1.12 *
      perspective);
  return Math.max(0.0001, Math.min((1.5 * width) / 1600, fitWidth, fitHeight));
}

export class RingMotion {
  angle = 0;
  target = 0;
  velocity = 0;
  dragging = false;
  pointer = null;
  lastX = 0;
  resumeAt = 0;
  down(x, pointer, now) {
    if (this.dragging) return;
    this.dragging = true;
    this.pointer = pointer;
    this.lastX = x;
    this.velocity = 0;
    this.target = this.angle;
    this.resumeAt = now + 2000;
  }
  move(x, pointer) {
    if (!this.dragging || pointer !== this.pointer) return;
    this.target += (x - this.lastX) * 0.3;
    this.lastX = x;
  }
  up(pointer, now) {
    if (pointer !== this.pointer) return;
    this.dragging = false;
    this.pointer = null;
    this.resumeAt = now + 2000;
  }
  step(dt, now, reduced = false) {
    dt = Math.min(Math.max(0, dt), 0.05);
    if (this.dragging) {
      const next =
        this.angle +
        (this.target - this.angle) * (1 - Math.exp(-(4 + 0.65 * 56) * dt));
      this.velocity = dt ? (next - this.angle) / dt : 0;
      this.angle = next;
    } else if (!reduced) {
      this.angle += (this.velocity + (now >= this.resumeAt ? 18 : 0)) * dt;
    } else this.velocity = 0;
    this.velocity *= Math.exp(-3.5 * dt);
    return this.angle;
  }
}
