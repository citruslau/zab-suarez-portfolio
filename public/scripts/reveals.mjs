export function mountReveals(
  reduced,
  elements,
  Observer = IntersectionObserver,
) {
  const animations = new Set();
  const reveal = new Observer(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        reveal.unobserve(target);
        if (reduced.matches) {
          target.style.opacity = "1";
          target.style.transform = "none";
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
        animations.add(animation);
        animation.finished
          .then(() => {
            animations.delete(animation);
            target.style.opacity = "1";
            target.style.transform = "none";
            animation.cancel();
          })
          .catch(() => {});
      }
    },
    { threshold: 0.01 },
  );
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
    reduced.removeEventListener("change", motionChange);
    animations.forEach((a) => a.cancel());
  };
}
