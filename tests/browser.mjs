import { preview } from "vite";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { join } from "node:path";
const server = await preview({ root: "examples/demo", preview: { host: "127.0.0.1", port: 0 } });
let browser;
try {
  const url = server.resolvedUrls.local[0];
  const get = async (path, headers = {}) => {
    const result = await fetch(new URL(path, url), { headers });
    assert.equal(result.status, 200);
    return result.text();
  };
  const agent = await get("", { Accept: "text/markdown" });
  assert.match(agent, /^# agent/);
  assert.equal(await get("", { "User-Agent": "GPTBot" }), agent);
  assert.equal(await get("llms.txt"), agent);
  assert.ok((await get("")).includes(agent));
  for (const id of ["plain", "technical", "engineer", "agent"]) {
    assert.ok(agent.includes("GET ./" + id + ".md"));
    assert.ok((await get(id + ".md")).startsWith("# " + id + "\n"));
  }
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "chrome" });
  const page = await browser.newPage({ viewport: { width: 360, height: 850 } });
  await page.goto(url);
  const slider = page.getByRole("slider");
  await slider.focus({ timeout: 5000 });
  const labels = ["Not so technical", "Some technical detail", "Very technical"];
  for (const width of [360, 1080]) {
    await page.setViewportSize({ width, height: 900 });
    for (const name of ["Photo upload", "Sign-in", "How j11n works"]) {
      await page.getByRole("button", { name, exact: true }).click();
      await slider.press("Home");
      const variants = new Set();
      const top = (await slider.boundingBox()).y;
      for (const [i, id] of ["plain", "technical", "engineer"].entries()) {
        assert.equal((await slider.boundingBox()).y, top);
        assert.equal(await slider.getAttribute("aria-valuetext"), labels[i]);
        assert.ok((await page.locator("pre").textContent()).includes("## " + labels[i]));
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
        const text = await page.locator("blockquote").innerText();
        assert.ok((await get(id + ".md")).includes(text));
        variants.add(text);
        await slider.press("ArrowRight");
      }
      assert.equal(variants.size, 3);
    }
    await page.getByRole("button", { name: "Photo upload" }).click();
    await slider.press("Home");
    await page.locator("h1").click();
    await page.screenshot({
      path: join(tmpdir(), width === 360 ? "j11n-mobile.png" : "j11n-page.png"),
      fullPage: true,
    });
    await page.locator("summary").click();
    assert.ok(await page.locator("pre").isVisible());
    await page.locator("summary").click();
  }
  console.log("Verified agent discovery, nine variants, keyboard controls and both widths.");
} finally {
  await browser?.close();
  await server.close();
}
