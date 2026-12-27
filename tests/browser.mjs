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
  for (const id of ["plain", "data", "technical", "engineer", "agent"]) {
    assert.ok(agent.includes("GET ./" + id + ".md"));
    assert.ok((await get(id + ".md")).startsWith("# " + id + "\n"));
  }
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "chrome" });
  const page = await browser.newPage({ viewport: { width: 360, height: 850 } });
  await page.goto(url);
  const slider = page.getByRole("slider");
  await slider.focus({ timeout: 5000 });
  const variants = new Set();
  for (const level of ["Not technical", "Good with data", "Technical", "Data engineer"]) {
    assert.equal(await slider.getAttribute("aria-valuetext"), level);
    assert.ok((await page.locator("pre").textContent()).includes("## " + level));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
    const text = await page.locator("blockquote").innerText();
    assert.ok(text.includes("j11n"));
    assert.ok((await get(["plain", "data", "technical", "engineer"][variants.size] + ".md")).includes(text));
    variants.add(text);
    await slider.press("ArrowRight");
  }
  assert.equal(variants.size, 4);
  await page.screenshot({ path: join(tmpdir(), "j11n-mobile.png") });
  await slider.press("Home");
  await page.setViewportSize({ width: 1080, height: 920 });
  await page.screenshot({ path: join(tmpdir(), "j11n-page.png"), fullPage: true });
  console.log("Verified agent discovery, all five pages, keyboard control and mobile width.");
} finally {
  await browser?.close();
  await server.close();
}
