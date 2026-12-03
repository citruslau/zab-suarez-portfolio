import { mountReveals } from "./reveals.mjs";
import { loaderFrame } from "./motion.mjs";
import { mountRing } from "./ring.mjs";
import { mountNavigation } from "./navigation.mjs";
import { mountVideos } from "./video.mjs";
import { mountCursor } from "./cursor.mjs";
import { mountProjectPreviews } from "./project-previews.mjs";

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const cleanups = [];
const loader = document.getElementById("preloader");
if (loader && !reduced.matches) {
  const images = JSON.parse(loader.dataset.images);
  images.forEach((src) => {
    const image = new Image();
    image.src = src;
  });
  const photo = loader.querySelector("img");
  const progress = loader.querySelector(".loader-progress");
  const card = loader.querySelector(".loader-card");
  const resize = () => {
    card.style.setProperty(
      "--loader-scale",
      Math.min(1.5, Math.max(0.5, innerWidth / 1200)),
    );
  };
  resize();
  addEventListener("resize", resize);
  const start = performance.now();
  let frame;
  const tick = (now) => {
    if (reduced.matches) {
      finish();
      return;
    }
    const state = loaderFrame(now - start, images.length);
    progress.textContent = `${state.progress}%`;
    if (photo.getAttribute("src") !== images[state.image])
      photo.src = images[state.image];
    loader.classList.toggle("exiting", state.exiting);
    if (state.complete) {
      finish();
      return;
    }
    frame = requestAnimationFrame(tick);
  };
  function finish() {
    cancelAnimationFrame(frame);
    loader.remove();
    removeEventListener("resize", resize);
  }
  frame = requestAnimationFrame(tick);
  cleanups.push(finish);
} else loader?.remove();

const navigation = mountNavigation({
  header: document.querySelector(".site-header"),
  panel: document.getElementById("site-menu"),
  toggle: document.querySelector(".menu-toggle"),
  page: document.getElementById("main"),
  body: document.body,
  document,
});
cleanups.push(() => navigation.destroy());
cleanups.push(mountRing(document.getElementById("photo-ring"), reduced));
cleanups.push(mountVideos(reduced));
cleanups.push(mountCursor(reduced));
cleanups.push(
  mountProjectPreviews(document.querySelectorAll("#mywork .framer-RAypU"), reduced),
);

// The hero's entrance belongs to the first view, never a scroll back to it.
document
  .querySelectorAll(
    'body[data-page="home"] [data-framer-name="Hero section"] [data-reveal]',
  )
  .forEach((element) => {
    element.dataset.revealInitialOnly = "";
  });
cleanups.push(
  mountReveals(
    reduced,
    document.querySelectorAll(
      "[data-reveal]:not(#mywork [data-reveal], #about-me [data-reveal], #let-stalk [data-reveal])",
    ),
  ),
);

// Declarative Framer hover variants use ordinary CSS once their state changes.
document.querySelectorAll("a[data-framer-name]").forEach((link) => {
  const variant = [...link.classList].find((name) => /^framer-v-/.test(name));
  if (!variant) return;
  const enter = () => link.classList.add(`${variant}-hover`);
  const leave = () => link.classList.remove(`${variant}-hover`);
  link.addEventListener("pointerenter", enter);
  link.addEventListener("pointerleave", leave);
  link.addEventListener("focus", enter);
  link.addEventListener("blur", leave);
});

addEventListener("pageshow", () => {
  navigation.close();
});
addEventListener("pagehide", (event) => {
  navigation.close();
  // Keep bindings alive for the browser's back/forward cache.
  if (!event.persisted) cleanups.forEach((cleanup) => cleanup());
});
clearTimeout(window.portfolioWatchdog);
document.documentElement.classList.add("app-ready");
