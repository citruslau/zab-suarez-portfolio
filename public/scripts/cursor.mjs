// Match the reference's 12px difference-blended cursor and spring follow.
export function mountCursor(reduced) {
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches)
    return () => {};
  const dot = document.createElement("div");
  dot.className = "portfolio-cursor";
  dot.hidden = true;
  dot.setAttribute("aria-hidden", "true");
  document.body.append(dot);
  let x = 0,
    y = 0,
    tx = 0,
    ty = 0,
    vx = 0,
    vy = 0,
    previous = 0,
    frame = 0,
    initialized = false;
  function move(event) {
    if (event.pointerType === "touch") return;
    tx = event.clientX;
    ty = event.clientY;
    if (!initialized) {
      x = tx;
      y = ty;
      initialized = true;
    }
    dot.hidden = false;
    document.documentElement.classList.add("cursor-active");
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function draw(now) {
    let dt = Math.min(previous ? (now - previous) / 1000 : 1 / 60, 0.05);
    previous = now;
    if (reduced.matches) {
      x = tx;
      y = ty;
      vx = 0;
      vy = 0;
    } else
      while (dt > 0) {
        const step = Math.min(dt, 1 / 120);
        vx += ((tx - x) * 500 - vx * 60) * step;
        vy += ((ty - y) * 500 - vy * 60) * step;
        x += vx * step;
        y += vy * step;
        dt -= step;
      }
    dot.style.transform = `translate3d(${x - 6}px,${y - 6}px,0)`;
    if (
      Math.abs(x - tx) + Math.abs(y - ty) + Math.abs(vx) + Math.abs(vy) >
      0.05
    )
      frame = requestAnimationFrame(draw);
    else {
      frame = 0;
      previous = 0;
    }
  }
  function leave() {
    dot.hidden = true;
    document.documentElement.classList.remove("cursor-active");
  }
  addEventListener("pointermove", move);
  document.documentElement.addEventListener("pointerleave", leave);
  return () => {
    cancelAnimationFrame(frame);
    removeEventListener("pointermove", move);
    document.documentElement.removeEventListener("pointerleave", leave);
    leave();
    dot.remove();
  };
}
