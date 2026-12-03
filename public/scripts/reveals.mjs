export function mountReveals(
  reduced,
  elements,
  Observer = IntersectionObserver,
) {
  const animations = new Map();
  function show(target) {
    reveal.unobserve(target);
    const animation = animations.get(target);
    animations.delete(target);
    target.style.opacity = "1";
    target.style.transform = "none";
    animation?.cancel();
  }
  const reveal = new Observer(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        const initialOnly = target.dataset.revealInitialOnly !== undefined;
        if (!isIntersecting) {
          if (initialOnly) show(target);
          continue;
        }
        if (animations.has(target)) continue;
        reveal.unobserve(target);
        if (reduced.matches) {
          show(target);
          continue;
        }
        const animation = target.animate(
          [
            { opacity: 0.001, transform: "translateY(120px)" },
            { opacity: 1, transform: "translateY(0)" },
          ],
          {
            duration: (Number(target.dataset.duration) || 1.2) * 1000,
            delay: Number(target.dataset.delay || 0) * 1000,
            easing: "cubic-bezier(.5,0,.09,1.02)",
            fill: "both",
          },
        );
        animations.set(target, animation);
        animation.finished
          .then(() => show(target))
          .catch(() => {});
      }
    },
    { threshold: 0.01 },
  );
  const view = elements[0]?.ownerDocument?.defaultView;
  let previousScroll = view?.scrollY;
  function scroll() {
    if (view.scrollY === previousScroll) return;
    previousScroll = view.scrollY;
    // Actual scrolling ends initial hero entrances; animated clipping does not.
    animations.forEach((animation, target) => {
      if (target.dataset.revealInitialOnly !== undefined) show(target);
    });
  }
  view?.addEventListener("scroll", scroll, { passive: true });
  elements.forEach((target) => {
    if (!reduced.matches) {
      target.style.opacity = ".001";
      // Observe the final box. Applying the offset before observation can move
      // small elements entirely outside an overflow-clipped parent forever.
      target.style.transform = "none";
    }
    reveal.observe(target);
  });
  function motionChange() {
    if (!reduced.matches) return;
    animations.forEach((animation) => animation.finish());
    elements.forEach((target) => {
      target.style.opacity = "1";
      target.style.transform = "none";
    });
  }
  reduced.addEventListener("change", motionChange);
  return () => {
    reveal.disconnect();
    view?.removeEventListener("scroll", scroll);
    reduced.removeEventListener("change", motionChange);
    animations.forEach((a) => a.cancel());
  };
}
