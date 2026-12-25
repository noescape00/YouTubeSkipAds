async function getSegments(videoId) {
  // Only the first two bytes of the hash leave the extension.
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(videoId));
  const prefix = new DataView(hash).getUint16(0).toString(16).padStart(4, "0");
  const response = await fetch(`https://sponsor.ajay.app/api/skipSegments/${prefix}`, {
    credentials: "omit",
    referrerPolicy: "no-referrer",
    signal: AbortSignal.timeout(10000),
  });
  if (response.status === 404) return [];
  if (!response.ok) throw new Error(`SponsorBlock returned ${response.status}`);

  const videos = await response.json();
  const match = videos.find(video => video.videoID === videoId);
  const ranges = [];
  for (const entry of match?.segments ?? []) {
    if (entry.category !== "sponsor" || entry.actionType !== "skip") continue;
    if (!Array.isArray(entry.segment)) continue;
    const [start, end] = entry.segment;
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start) continue;
    ranges.push({ start, end, duration: entry.videoDuration || 0 });
  }
  return ranges.sort((a, b) => a.start - b.start);
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message?.type !== "getSegments" || !/^[\w-]{11}$/.test(message.videoId)) return;
  getSegments(message.videoId).then(reply, () => reply(null));
  return true;
});
