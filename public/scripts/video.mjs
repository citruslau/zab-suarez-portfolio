export async function attemptPlayback(video, fallback) {
  try {
    await video.play();
    fallback.hidden = true;
    return true;
  } catch {
    fallback.hidden = false;
    return false;
  }
}

export function mountVideos(reduced) {
  const videos = [...document.querySelectorAll("video[data-autoplay]")];
  const visible = new Set();
  const controls = new Map();
  for (const video of videos) {
    video.parentElement.classList.add("video-enhanced");
    video.muted = true;
    const fallback = document.createElement("button");
    fallback.type = "button";
    fallback.className = "video-play";
    fallback.textContent = "Play video";
    fallback.hidden = true;
    fallback.setAttribute(
      "aria-label",
      `Play ${video.getAttribute("aria-label") || "video"}`,
    );
    fallback.addEventListener("click", () => attemptPlayback(video, fallback));
    video.after(fallback);
    controls.set(video, fallback);
    video.addEventListener("error", () => {
      fallback.hidden = true;
      video.parentElement.classList.remove("video-enhanced");
    });
  }
  const update = (video) => {
    if (!document.hidden && visible.has(video) && !reduced.matches)
      attemptPlayback(video, controls.get(video));
    else {
      video.pause();
      if (visible.has(video) && reduced.matches)
        controls.get(video).hidden = false;
    }
  };
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting) visible.add(target);
        else visible.delete(target);
        update(target);
      }
    },
    { threshold: 0.15 },
  );
  videos.forEach((video) => observer.observe(video));
  const visibility = () => videos.forEach(update);
  document.addEventListener("visibilitychange", visibility);
  reduced.addEventListener("change", visibility);
  return () => {
    observer.disconnect();
    document.removeEventListener("visibilitychange", visibility);
    reduced.removeEventListener("change", visibility);
    videos.forEach((video) => video.pause());
  };
}
