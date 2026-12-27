// Run after npm run build:demo with Chrome and ffmpeg installed.
import { chromium } from "playwright";
import { preview } from "vite";
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const frames = mkdtempSync(join(tmpdir(), "j11n-frames-"));
const server = await preview({ root: "examples/demo", preview: { host: "127.0.0.1", port: 0 } });
let browser;
try {
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "chrome" });
  const page = await browser.newPage({ viewport: { width: 1000, height: 1000 } });
  await page.goto(server.resolvedUrls.local[0]);
  const slider = page.getByRole("slider");
  const card = page.locator("section");
  await card.waitFor();
  const { x, y, width, height } = await card.boundingBox();
  const clip = { x: x - 16, y: y - 16, width: width + 32, height: height + 32 };
  for (const [i, key] of ["Home", "ArrowRight", "ArrowRight", "ArrowLeft"].entries()) {
    await slider.press(key);
    await slider.blur();
    await page.screenshot({ clip, path: join(frames, i + ".png") });
  }
  execFileSync("ffmpeg", [
    "-hide_banner", "-loglevel", "error", "-y", "-framerate", "1/4",
    "-i", join(frames, "%d.png"), "-filter_complex",
    "split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=bayer:bayer_scale=4",
    "-loop", "0", "docs/demo.gif",
  ]);
  console.log(frames);
} finally {
  await browser?.close();
  await server.close();
}
