// State changes are synchronous; rapid toggles never leave a stale animation task.
export function mountNavigation({
  header,
  panel,
  toggle,
  page,
  body,
  document: doc,
}) {
  let open = false,
    previousOverflow = "";
  const links = Array.from(panel.querySelectorAll("a"));
  const label = toggle.querySelector(".roll");
  function setOpen(value) {
    if (value === open) return;
    open = value;
    if (open) previousOverflow = body.style.overflow;
    panel.classList.toggle("open", open);
    header.classList.toggle("open", open);
    panel.inert = !open;
    page.inert = open;
    panel.setAttribute("aria-hidden", String(!open));
    toggle.setAttribute("aria-expanded", String(open));
    label.querySelectorAll("span").forEach((span) => {
      span.textContent = open ? "Close" : "Menu";
    });
    body.style.overflow = open ? "hidden" : previousOverflow;
    if (open) links[0]?.focus({ preventScroll: true });
    else toggle.focus({ preventScroll: true });
  }
  const click = () => setOpen(!open);
  const key = (event) => {
    if (!open) return;
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
    }
    if (event.key === "Tab") {
      const controls = [toggle, ...links];
      const index = controls.indexOf(doc.activeElement);
      const next =
        (index + (event.shiftKey ? -1 : 1) + controls.length) % controls.length;
      event.preventDefault();
      controls[next].focus();
    }
  };
  toggle.addEventListener("click", click);
  doc.addEventListener("keydown", key);
  links.forEach((link) => link.addEventListener("click", () => setOpen(false)));
  return {
    close: () => setOpen(false),
    destroy: () => {
      setOpen(false);
      toggle.removeEventListener("click", click);
      doc.removeEventListener("keydown", key);
    },
  };
}
