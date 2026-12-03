import { RingMotion, ringScale } from "./motion.mjs";

export function mountRing(region, reduced) {
  if (!region) return () => {};
  const model = new RingMotion();
  const rotator = region.querySelector(".ring-rotator");
  const scale = region.querySelector(".ring-scale");
  const anchor = region.querySelector(".ring-anchor");
  let visible = true,
    previous = 0,
    frame;
  const resize = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    scale.style.transform = `scale(${ringScale(width, height)})`;
    scale.style.opacity = "1";
  });
  resize.observe(region);
  const visibility = new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
    },
    { threshold: 0.01 },
  );
  visibility.observe(region);
  function draw(now) {
    const dt = previous ? (now - previous) / 1000 : 0;
    previous = now;
    if (visible && !document.hidden) {
      rotator.style.transform = `rotateY(${model.step(dt, now, reduced.matches)}deg)`;
      // A restored scroll position must not become the hero's starting point.
      anchor.style.transform = `translateY(${reduced.matches ? 0 : scrollY * 0.2}px)`;
    }
    frame = requestAnimationFrame(draw);
  }
  frame = requestAnimationFrame(draw);
  const controller = new AbortController();
  const on = (event, fn) =>
    region.addEventListener(event, fn, { signal: controller.signal });
  on("pointerdown", (e) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    model.down(e.clientX, e.pointerId, performance.now());
    region.setPointerCapture(e.pointerId);
    region.classList.add("dragging");
  });
  on("pointermove", (e) => model.move(e.clientX, e.pointerId));
  function release(e) {
    model.up(e.pointerId, performance.now());
    if (region.hasPointerCapture(e.pointerId))
      region.releasePointerCapture(e.pointerId);
    region.classList.remove("dragging");
  }
  on("pointerup", release);
  on("pointercancel", release);
  on("lostpointercapture", release);
  on("keydown", (e) => {
    if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    model.angle += e.key === "ArrowLeft" ? -360 / 7 : 360 / 7;
    model.velocity = 0;
    model.resumeAt = performance.now() + 2000;
    rotator.style.transform = `rotateY(${model.angle}deg)`;
  });
  return () => {
    cancelAnimationFrame(frame);
    resize.disconnect();
    visibility.disconnect();
    controller.abort();
  };
}
