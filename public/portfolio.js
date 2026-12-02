/* Local interactions matching the portfolio's original timing and motion. */
(() => {
  "use strict";

  const body = document.body;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const delay = () => (reduceMotion.matches ? 0 : 375);
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // The source displays its spinner after 500ms, then fades the page over 1s.
  body.classList.add("is-loading");
  const loader = document.createElement("div");
  loader.id = "loader";
  loader.setAttribute("aria-hidden", "true");
  body.append(loader);
  const loaderTimer = setTimeout(() => body.classList.add("with-loader"), 500);

  function finishLoading() {
    setTimeout(
      () => {
        clearTimeout(loaderTimer);
        clearTimeout(window.portfolioFallback);
        document.documentElement.classList.remove("js-loading");
        body.classList.remove("is-loading");
        body.classList.add("is-playing");
        setTimeout(
          () => {
            body.classList.remove("with-loader", "is-playing");
            body.classList.add("is-ready");
            setTimeout(() => loader.remove(), 1000);
          },
          reduceMotion.matches ? 0 : 1000,
        );
      },
      reduceMotion.matches ? 0 : 100,
    );
  }
  if (document.readyState === "complete") finishLoading();
  else addEventListener("load", finishLoading, { once: true });

  // Use native lazy loading so images also work with JavaScript disabled.
  document.querySelectorAll("img[data-placeholder]").forEach((image) => {
    const frame = image.parentElement;
    frame.style.backgroundImage = `url("${image.dataset.placeholder}")`;
    frame.style.backgroundSize = "100% 100%";
    image.style.opacity = "0";
    const started = performance.now();
    function reveal() {
      frame.classList.remove("loading");
      image.style.transition = `opacity ${performance.now() - started < 375 ? 175 : 375}ms ease-in-out`;
      image.style.opacity = "1";
      setTimeout(() => {
        frame.style.backgroundImage = "none";
        image.style.removeProperty("transition");
      }, 375);
    }
    frame.classList.add("loading");
    image.addEventListener("load", reveal, { once: true });
    image.addEventListener("error", reveal, { once: true });
    if (image.complete) reveal();
  });

  // Match the source's central 50% viewport trigger and edge-of-page handling.
  const reveals = [];
  function register(selector, axis, distance, duration, replay = false) {
    document.querySelectorAll(selector).forEach((element) => {
      element.dataset.reveal = "";
      reveals.push({
        element,
        axis,
        distance,
        duration,
        replay,
        visible: false,
        played: false,
      });
      if (!reduceMotion.matches) {
        element.style.opacity = "0";
        element.style.transform = `translate${axis}(${distance}rem)`;
      }
    });
  }
  register(".container-component.style-4", "Y", 1.6875, 1000);
  register(
    "#text02, #text03, #text01, #text06, #text07, #text08, #text09, #text10",
    "X",
    -1.6875,
    1000,
  );
  register(".gallery-component", "X", -0.6375, 1250, true);

  function updateReveals() {
    const height = document.documentElement.clientHeight;
    const top = document.documentElement.scrollTop;
    const bottom = top + height;
    const pad = height * 0.25;
    const viewportTop = Math.floor(top) <= pad ? 0 : pad;
    const viewportBottom =
      Math.ceil(bottom) >= body.scrollHeight - pad ? height : height - pad;
    for (const item of reveals) {
      const { element } = item;
      if (reduceMotion.matches) {
        element.style.opacity = "1";
        element.style.transform = "none";
        continue;
      }
      if (item.played && !item.replay) continue;
      const rect = element.getBoundingClientRect();
      const visible =
        rect.bottom >= viewportTop && Math.floor(rect.top) <= viewportBottom;
      if (visible === item.visible) continue;
      item.visible = visible;
      item.played ||= visible;
      element.style.transition = `opacity ${item.duration}ms ease, transform ${item.duration}ms ease`;
      element.style.opacity = visible ? "1" : "0";
      element.style.transform = visible
        ? "none"
        : `translate${item.axis}(${item.distance}rem)`;
    }
  }
  let framePending = false;
  function scheduleReveals() {
    if (framePending) return;
    framePending = true;
    requestAnimationFrame(() => {
      framePending = false;
      updateReveals();
    });
  }
  addEventListener("scroll", scheduleReveals, { passive: true });
  addEventListener("resize", scheduleReveals);
  addEventListener("load", scheduleReveals);
  reduceMotion.addEventListener("change", scheduleReveals);
  updateReveals();

  // One shared lightbox; navigation stays within the selected gallery.
  const modal = document.createElement("div");
  modal.id = "gallery-component-modal";
  modal.className = "gallery-component-modal dark";
  modal.tabIndex = -1;
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  modal.setAttribute("aria-label", "Image gallery");
  modal.setAttribute("aria-hidden", "true");
  modal.innerHTML =
    '<div class="inner"><img alt="" /><p class="load-error" hidden>Unable to load this image. Please try again.</p></div>' +
    '<div class="caption"></div><button class="nav previous" type="button" aria-label="Previous image"></button>' +
    '<button class="nav next" type="button" aria-label="Next image"></button>' +
    '<button class="close" type="button" aria-label="Close gallery"></button>';
  body.append(modal);
  const modalImage = modal.querySelector("img");
  const wrapper = document.querySelector(".site-wrapper");
  const previous = modal.querySelector(".previous");
  const next = modal.querySelector(".next");
  const close = modal.querySelector(".close");
  let links = [];
  let current = -1;
  let locked = false;
  let transitionVersion = 0;
  let returnFocus;
  let touchStart;

  modalImage.addEventListener("load", async () => {
    const version = transitionVersion;
    modalImage.style.setProperty(
      "--natural-width",
      `${modalImage.naturalWidth}px`,
    );
    modalImage.style.setProperty(
      "--natural-height",
      `${modalImage.naturalHeight}px`,
    );
    modal.classList.add("done");
    if (!modal.classList.contains("switching")) await sleep(delay());
    if (version !== transitionVersion || !modal.classList.contains("visible"))
      return;
    modal.classList.add("loaded");
    await sleep(delay());
    if (version !== transitionVersion) return;
    modal.classList.remove("switching", "from-left", "from-right", "done");
  });
  modalImage.addEventListener("error", () => {
    if (!modal.classList.contains("visible")) return;
    modal.querySelector(".load-error").hidden = false;
    modal.classList.add("loaded");
  });

  async function show(index, direction = 0) {
    if (locked || !links.length) return;
    index = (index + links.length) % links.length;
    if (index === current) return;
    const version = ++transitionVersion;
    locked = true;
    const switching = current !== -1;
    if (switching) {
      modal.classList.remove("loaded");
      modal.classList.add("switching");
      if (direction)
        modal.classList.add(direction < 0 ? "from-left" : "from-right");
      await sleep(delay());
      if (version !== transitionVersion) return;
    }
    current = index;
    modal.querySelector(".load-error").hidden = true;
    modalImage.alt = links[index].querySelector("img").alt;
    modalImage.src = links[index].href;
    modal.setAttribute(
      "aria-label",
      `Image ${index + 1} of ${links.length}: ${modalImage.alt}`,
    );
    modal.setAttribute("aria-hidden", "false");
    modal.classList.add("visible");
    wrapper.inert = true;
    await sleep(delay());
    if (version !== transitionVersion) return;
    modal.focus();
    locked = false;
  }

  async function hide() {
    if (!modal.classList.contains("visible")) return;
    const version = ++transitionVersion;
    modal.classList.remove(
      "visible",
      "loaded",
      "switching",
      "from-left",
      "from-right",
      "done",
    );
    modal.setAttribute("aria-hidden", "true");
    wrapper.inert = false;
    returnFocus?.focus({ preventScroll: true });
    locked = true;
    await sleep(delay());
    if (version !== transitionVersion) return;
    modalImage.removeAttribute("src");
    current = -1;
    locked = false;
  }

  document.querySelectorAll(".gallery-component").forEach((gallery) => {
    const galleryLinks = Array.from(gallery.querySelectorAll("a.thumbnail"));
    galleryLinks.forEach((link, index) => {
      link.setAttribute(
        "aria-label",
        `Enlarge ${link.querySelector("img").alt}`,
      );
      link.addEventListener("click", (event) => {
        event.preventDefault();
        if (locked) return;
        returnFocus = link;
        links = galleryLinks;
        show(index);
      });
    });
  });
  previous.addEventListener("click", (event) => {
    event.stopPropagation();
    show(current - 1);
  });
  next.addEventListener("click", (event) => {
    event.stopPropagation();
    show(current + 1);
  });
  modal.addEventListener("click", hide);
  modal.addEventListener("keydown", (event) => {
    if (event.key === "Tab") {
      const controls = [previous, next, close];
      const index = controls.indexOf(document.activeElement);
      event.preventDefault();
      controls[
        (index + (event.shiftKey ? -1 : 1) + controls.length) % controls.length
      ].focus();
      return;
    }
    const actions = {
      Escape: hide,
      ArrowRight: () => show(current + 1),
      ArrowLeft: () => show(current - 1),
      Home: () => show(0),
      End: () => show(links.length - 1),
      " ": () =>
        document.activeElement === modal
          ? show(current + 1)
          : document.activeElement.click(),
    };
    if (actions[event.key]) {
      event.preventDefault();
      actions[event.key]();
    }
  });
  modal.querySelector(".inner").addEventListener(
    "touchstart",
    (event) => {
      touchStart =
        event.touches.length === 1
          ? { x: event.touches[0].clientX, y: event.touches[0].clientY }
          : null;
    },
    { passive: true },
  );
  modal.querySelector(".inner").addEventListener(
    "touchmove",
    (event) => {
      if (!touchStart || event.touches.length !== 1) return;
      const dx = touchStart.x - event.touches[0].clientX;
      const dy = touchStart.y - event.touches[0].clientY;
      if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy)) return;
      event.preventDefault();
      touchStart = null;
      show(current + (dx > 0 ? 1 : -1), dx > 0 ? -1 : 1);
    },
    { passive: false },
  );
  modal.querySelector(".inner").addEventListener("touchend", () => {
    touchStart = null;
  });

  // No MP4 requests until activation; match the 250ms poster-to-player fade.
  document.querySelectorAll(".video-component").forEach((container, index) => {
    const thumbnail = container.querySelector(".thumbnail");
    thumbnail.setAttribute("aria-label", `Play video project ${index + 1}`);
    thumbnail.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        thumbnail.click();
      }
    });
    thumbnail.addEventListener("click", async () => {
      if (container.classList.contains("is-active")) return;
      container.classList.add("is-active");
      await sleep(reduceMotion.matches ? 0 : 250);
      const video = document.createElement("video");
      video.className = "player";
      video.src = container.dataset.videoSrc;
      video.setAttribute("aria-label", `Video project ${index + 1}`);
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.autoplay = true;
      video.preload = "auto";
      const frame = container.querySelector(".frame");
      frame.append(video);
      function failed() {
        video.remove();
        container.classList.remove("is-active");
        frame.classList.add("with-overlay");
        frame.append(thumbnail);
        if (!container.querySelector(".playback-error")) {
          const message = document.createElement("a");
          message.className = "playback-error";
          message.href = container.dataset.videoSrc;
          message.textContent = "Open video";
          container.append(message);
        }
      }
      video.addEventListener("error", failed, { once: true });
      try {
        await video.play();
        frame.classList.remove("with-overlay");
        thumbnail.remove();
        container.querySelector(".playback-error")?.remove();
      } catch {
        failed();
      }
    });
  });

  // Retain the existing shareable Layout Design scroll point.
  function scrollToHash() {
    if (location.hash !== "#scrollpoint03") return;
    document.getElementById("text01").scrollIntoView({
      behavior: reduceMotion.matches ? "instant" : "smooth",
    });
  }
  addEventListener("hashchange", scrollToHash);
  addEventListener("load", scrollToHash);
})();
