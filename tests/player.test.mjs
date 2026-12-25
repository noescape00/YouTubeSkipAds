import assert from "node:assert/strict";
import { resolve } from "node:path";
import test from "node:test";
import { chromium } from "playwright-core";

// Generate a silent, 20-second PCM track so Chrome controls the media clock.
function audio() {
  const length = 20 * 8000;
  const wav = Buffer.alloc(44 + length, 128);
  wav.write("RIFF");
  wav.writeUInt32LE(length + 36, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(8000, 28);
  wav.writeUInt16LE(1, 32);
  wav.writeUInt16LE(8, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(length, 40);
  return wav.toString("base64");
}

const fixture = `<!DOCTYPE html>
  <style>.ytp-progress-bar {position:relative;width:800px;height:5px}</style>
  <div id="movie_player">
    <video muted preload="auto" src="data:audio/wav;base64,${audio()}"></video>
    <div class="ytp-progress-bar"></div>
    <button class="ytp-settings-button">Settings</button>
  </div>`;

test("YTAds in Chrome", async t => {
  const extension = resolve("extension");
  const context = await chromium.launchPersistentContext("", {
    executablePath: process.env.CHROME_PATH,
    channel: "chromium",
    headless: true,
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  t.after(() => context.close());
  context.setDefaultTimeout(5000);
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent("serviceworker");
  await worker.evaluate(() => {
    const sponsor = (start, end) => ({
      category: "sponsor", actionType: "skip", segment: [start, end], videoDuration: 20,
    });
    self.fetch = async url => {
      if (url === "https://sponsor.ajay.app/api/skipSegments/d0ef") {
        return new Response(null, { status: 404 });
      }
      if (url !== "https://sponsor.ajay.app/api/skipSegments/dd20") {
        return new Response(null, { status: 503 });
      }
      return Response.json([
        { videoID: "differentID", segments: [sponsor(0, 20)] },
        { videoID: "AAAAAAAAAAA", segments: [
          sponsor(15, 21), sponsor(5, 6), sponsor(3, 5.2), sponsor(7, 7),
          { ...sponsor(8, 9), category: "intro" },
          { ...sponsor(9, 10), actionType: "mute" },
          { ...sponsor(10, 11), videoDuration: 100 },
        ] },
      ]);
    };
  });
  await context.route("https://www.youtube.com/**", route =>
    route.fulfill({ contentType: "text/html", body: fixture }));
  const page = context.pages()[0];
  const toggle = page.getByRole("switch", { name: "Auto-skip sponsor segments" });
  const blocks = page.locator(".ytads-markers > span");
  const video = page.locator("video");
  await page.goto("https://www.youtube.com/watch?v=AAAAAAAAAAA");
  await blocks.first().waitFor();

  await t.test("places the switch and draws only valid, merged sponsor ranges", async () => {
    assert.equal(await toggle.getAttribute("aria-checked"), "true");
    assert.equal(await page.locator(".ytads-toggle + .ytp-settings-button").count(), 1);
    assert.deepEqual(await blocks.evaluateAll(items => items.map(item => [
      item.offsetLeft, item.offsetWidth, getComputedStyle(item).backgroundColor,
      getComputedStyle(item).pointerEvents,
    ])), [[120, 120, "rgb(255, 218, 40)", "none"], [600, 200, "rgb(255, 218, 40)", "none"]]);
  });

  await t.test("skips during playback and leaves a paused seek unchanged", async () => {
    await video.evaluate(v => { v.currentTime = 2.7; return v.play(); });
    await page.waitForFunction(() => document.querySelector("video").currentTime >= 6, null, { timeout: 1500 });
    await video.evaluate(v => v.pause());
    await video.evaluate(v => { v.currentTime = 3.5; });
    await page.waitForFunction(() => !document.querySelector("video").seeking);
    assert.equal(await video.evaluate(v => v.currentTime), 3.5);
    await video.evaluate(v => v.play());
    await page.waitForFunction(() => document.querySelector("video").currentTime >= 6, null, { timeout: 1500 });
    await video.evaluate(v => v.pause());
  });

  await t.test("keeps the blocks and the disabled state after reload", async () => {
    await toggle.click();
    await page.waitForSelector('.ytads-toggle[aria-checked="false"]');
    await page.reload();
    await blocks.first().waitFor();
    assert.equal(await toggle.getAttribute("aria-checked"), "false");
    await video.evaluate(v => { v.currentTime = 4; return v.play(); });
    await page.waitForFunction(() => document.querySelector("video").currentTime > 4.3);
    assert.ok(await video.evaluate(v => v.currentTime < 5.5));
    await video.evaluate(v => v.pause());
  });

  await t.test("suspends skipping during a separate YouTube ad", async () => {
    await page.locator("#movie_player").evaluate(player => player.classList.add("ad-showing"));
    await toggle.press("Enter");
    await video.evaluate(v => v.play());
    assert.equal(await blocks.count(), 0);
    assert.ok(await video.evaluate(v => v.currentTime < 6));
    await page.locator("#movie_player").evaluate(player => player.classList.remove("ad-showing"));
    await blocks.first().waitFor();
    assert.ok(await video.evaluate(v => v.currentTime >= 6));
    await video.evaluate(v => v.pause());
  });

  await t.test("restores replaced controls and clears stale ranges on navigation", async () => {
    await page.evaluate(() => {
      document.querySelector(".ytads-toggle").remove();
      document.querySelector(".ytp-progress-bar").replaceChildren();
    });
    await blocks.first().waitFor();
    assert.equal(await toggle.count(), 1);
    for (const [id, title] of [["BBBBBBBBBBB", "0 sponsor segments"], ["CCCCCCCCCCC", "unavailable"]]) {
      await page.evaluate(id => {
        history.pushState({}, "", "/watch?v=" + id);
        document.dispatchEvent(new Event("yt-navigate-finish"));
      }, id);
      await page.waitForSelector(`.ytads-toggle[title$="${title}"]`);
      assert.equal(await blocks.count(), 0);
    }
  });
});
