(() => {
  let autoSkip = false;
  let current = null;

  function watchId() {
    if (location.pathname !== "/watch") return null;
    const id = new URLSearchParams(location.search).get("v");
    return /^[\w-]{11}$/.test(id) ? id : null;
  }

  function playableRanges(segments, duration) {
    const ranges = [];
    if (!Number.isFinite(duration) || duration <= 0) return ranges;
    for (const segment of segments) {
      // An edit to the video can invalidate the original timestamps.
      if (segment.duration && Math.abs(segment.duration - duration) > 2) continue;
      if (segment.start >= duration) continue;
      // Round up so a seek cannot land just short of a fractional endpoint.
      const end = Math.min(duration, Math.ceil(segment.end * 1000) / 1000);
      const last = ranges.at(-1);
      if (last && segment.start <= last.end) {
        last.end = Math.max(last.end, end);
      } else {
        ranges.push({ start: segment.start, end });
      }
    }
    return ranges;
  }

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "ytp-button ytads-toggle";
  toggle.setAttribute("role", "switch");
  toggle.setAttribute("aria-label", "Auto-skip sponsor segments");
  toggle.append(document.createElement("span"));

  const markers = document.createElement("div");
  markers.className = "ytads-markers";
  markers.setAttribute("aria-hidden", "true");

  function updateToggle() {
    toggle.setAttribute("aria-checked", String(autoSkip));
    const count = current?.ranges.length ?? 0;
    const info = current?.error ? "SponsorBlock unavailable"
      : !current?.segments ? "Checking SponsorBlock…"
      : count === 1 ? "1 sponsor segment" : `${count} sponsor segments`;
    toggle.title = `Auto-skip sponsors: ${autoSkip ? "on" : "off"} · ${info}`;
  }

  function skip() {
    if (!autoSkip || !current?.ranges.length) return;
    const { video, player, id, ranges } = current;
    if (video.paused || video.seeking || video.ended || !video.isConnected) return;
    if (player.matches(".ad-showing, .ad-interrupting") || id !== watchId()) return;
    const time = video.currentTime;
    const range = ranges.find(({ start, end }) => start <= time && time < end);
    if (range) video.currentTime = range.end;
  }

  function render() {
    const { video, player, segments } = current;
    const duration = video.duration;
    current.ranges = player.matches(".ad-showing, .ad-interrupting")
      ? [] : playableRanges(segments ?? [], duration);
    markers.replaceChildren();
    for (const { start, end } of current.ranges) {
      const block = document.createElement("span");
      block.style.left = `${100 * start / duration}%`;
      block.style.width = `${100 * (end - start) / duration}%`;
      markers.append(block);
    }
    updateToggle();
    skip();
  }

  function setAutoSkip(value) {
    autoSkip = value;
    updateToggle();
    skip();
  }

  toggle.addEventListener("click", event => {
    event.stopPropagation();
    setAutoSkip(!autoSkip);
    chrome.storage.local.set({ autoSkip });
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.autoSkip) setAutoSkip(changes.autoSkip.newValue ?? true);
  });
  chrome.storage.local.get({ autoSkip: true }).then(settings => setAutoSkip(settings.autoSkip));

  async function load(session) {
    const segments = await chrome.runtime.sendMessage({
      type: "getSegments", videoId: session.id,
    }).catch(() => null);
    if (session !== current) return;
    session.error = !segments;
    session.segments = segments ?? [];
    render();
  }

  function detach() {
    current?.events.abort();
    current?.observer.disconnect();
    current = null;
    toggle.remove();
    markers.remove();
    markers.replaceChildren();
  }

  function sync() {
    const id = watchId();
    const player = id && document.getElementById("movie_player");
    const video = player && (player.querySelector("video.html5-main-video") ?? player.querySelector("video"));
    const pageId = player && player.closest("ytd-watch-flexy")?.getAttribute("video-id");
    if (!video || (pageId && pageId !== id)) {
      if (current) detach();
      return;
    }

    if (current?.video !== video || current.id !== id || current.player !== player) {
      detach();
      const events = new AbortController();
      let ad = player.matches(".ad-showing, .ad-interrupting");
      const observer = new MutationObserver(() => {
        const next = player.matches(".ad-showing, .ad-interrupting");
        if (next === ad) return;
        ad = next;
        render();
      });
      current = { id, player, video, events, observer, ranges: [] };
      observer.observe(player, { attributes: true, attributeFilter: ["class"] });
      for (const name of ["timeupdate", "playing", "seeked"]) {
        video.addEventListener(name, skip, { signal: events.signal });
      }
      video.addEventListener("durationchange", render, { signal: events.signal });
      updateToggle();
      load(current);
    }

    // YouTube can rebuild the control bar without replacing the video.
    const gear = player.querySelector(".ytp-settings-button");
    if (gear && gear.previousElementSibling !== toggle) gear.before(toggle);
    const bar = player.querySelector(".ytp-progress-bar");
    if (bar && markers.parentNode !== bar) bar.append(markers);
  }

  document.addEventListener("yt-navigate-finish", sync);
  document.addEventListener("yt-page-data-updated", sync);
  document.addEventListener("loadedmetadata", sync, true);
  window.addEventListener("popstate", sync);
  // Recover after lazy player creation and control replacement.
  setInterval(sync, 1000);
  sync();
})();
