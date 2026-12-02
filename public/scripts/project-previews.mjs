// The work cards keep a sharp inset photo over their blurred full-size image.
export function mountProjectPreviews(cards, reduced) {
  const cleanups = [];
  cards.forEach((card) => {
    const link = card.closest("a");
    const photo = card.querySelector(".framer-1mf2x5d");
    const reset = () => {
      card.style.removeProperty("--preview-x");
      card.style.removeProperty("--preview-y");
    };
    const move = (event) => {
      if (event.pointerType === "touch" || reduced.matches) return;
      const box = photo.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const x = Math.max(-1, Math.min(1, ((event.clientX - box.left) / box.width - 0.5) * 2));
      const y = Math.max(-1, Math.min(1, ((event.clientY - box.top) / box.height - 0.5) * 2));
      card.style.setProperty("--preview-x", `${x * 15}px`);
      card.style.setProperty("--preview-y", `${y * 15}px`);
    };
    const enter = (event) => {
      if (event.pointerType === "touch") return;
      card.classList.add("project-preview-active");
      move(event);
    };
    const leave = () => {
      card.classList.remove("project-preview-active");
      reset();
    };
    const focus = () => card.classList.add("project-preview-active");
    photo.addEventListener("pointerenter", enter);
    photo.addEventListener("pointermove", move);
    photo.addEventListener("pointerleave", leave);
    photo.addEventListener("pointercancel", leave);
    link.addEventListener("focus", focus);
    link.addEventListener("blur", leave);
    reduced.addEventListener("change", reset);
    cleanups.push(() => {
      photo.removeEventListener("pointerenter", enter);
      photo.removeEventListener("pointermove", move);
      photo.removeEventListener("pointerleave", leave);
      photo.removeEventListener("pointercancel", leave);
      link.removeEventListener("focus", focus);
      link.removeEventListener("blur", leave);
      reduced.removeEventListener("change", reset);
      leave();
    });
  });
  return () => cleanups.forEach((cleanup) => cleanup());
}
