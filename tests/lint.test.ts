import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { createRegister, defineRegister, type Schema } from "../src/index.js";
import { lint, coverage, missing, extract, type Finding } from "../src/lint.js";
import demo from "../examples/demo/register.ts";

const low = { id: "low", label: "Low", description: "Brief", style: ["Explain the issue."] };
const high = {
  id: "high",
  label: "High",
  description: "Full",
  style: ["Name the task."],
  identifiers: true,
};
const base = defineRegister({
  locale: "en",
  levels: [low, high],
  kinds: { job: { low: { one: "job", other: "# jobs" } } },
  terms: { "task.1": { kind: "job", text: { low: "your task" } } },
  jargon: { stale: { from: "high", instead: "old" } },
  messages: {
    alert: {
      note: "A failed refresh",
      vars: { items: "terms", reason: { type: "string", from: "high" } },
      text: {
        low: "{items_count, plural, one {{items}} other {# tasks}}",
        high: "{items} failed. {reason}",
      },
    },
    delete: {
      critical: true,
      vars: { target: "term" },
      text: { low: "Remove {target}?", high: "Delete {target}?" },
    },
  },
});
function alert(low: string, high?: string): Schema {
  return {
    ...base,
    messages: { alert: { ...base.messages.alert, text: { low, ...(high ? { high } : {}) } } },
  };
}
const failing: Record<Finding["code"], Schema> = {
  "icu-syntax": alert("{"),
  "unknown-var": alert("{items_count, plural, other {{reason, select, other {{undefinedVar}}}}}"),
  "detail-leak": alert("{items_count, plural, other {{reason}}}"),
  "detail-missing": alert("{items}", "Check {items}"),
  "identifier-leak": alert("{items_count, plural, other {task.1}}"),
  "jargon-leak": alert("{items_count, plural, other {STALE}}"),
  "critical-incomplete": {
    ...base,
    messages: { delete: { ...base.messages.delete, text: { low: "Remove {target}?" } } },
  },
  "levels-order": { ...base, levels: [high, low] },
  "kind-uncountable": { ...base, kinds: { job: { low: "job" } } },
  "detail-dropped": alert("{items}"),
  "var-unused": alert("Failure", "{reason}"),
  "same-text": alert("{items}", "{items}"),
};
for (const [code, bad] of Object.entries(failing)) {
  it(`reports ${code} only when violated`, () => {
    const severity = ["detail-dropped", "var-unused", "same-text"].includes(code)
      ? "warning"
      : "error";
    expect(lint(bad)).toContainEqual(expect.objectContaining({ code, severity }));
    expect(lint(base).some((issue) => issue.code === code)).toBe(false);
  });
}
it("checks critical variable consistency except for gated details", () => {
  const good = {
    ...base,
    messages: {
      alert: {
        ...base.messages.alert,
        critical: true,
        text: { low: "{items}", high: "{items} {reason}" },
      },
    },
  };
  expect(lint(createRegister(good))).toEqual([]);
  expect(
    lint({
      ...base,
      messages: {
        delete: { ...base.messages.delete, text: { low: "Remove {target}?", high: "Delete?" } },
      },
    }).map((f) => f.code),
  ).toEqual(["critical-incomplete"]);
  expect(lint({ ...base, levels: [low, low] }).map((f) => f.code)).toContain("levels-order");
});

it("checks identifiers in translations and leaves language-specific words and repetition alone", () => {
  const flat = extract(base);
  const tr = { locale: "es", source: (id: string) => flat[id] };
  flat["messages.alert.low"] = "stale {items}";
  flat["messages.delete.low"] = flat["messages.delete.high"] = "Delete {target}";
  expect(lint(base, tr)).toEqual([]);
  flat["messages.alert.low"] = "task.1";
  flat["messages.alert.high"] = "{items, bad}";
  delete flat["kinds.job.low.other"];
  expect(lint(base, tr).map((f) => f.code)).toEqual(
    expect.arrayContaining(["identifier-leak", "icu-syntax", "kind-uncountable"]),
  );
});

it("counts only usable inherited variants and provides context to writers", () => {
  const d = alert("{items}");
  expect(coverage(d)).toEqual([
    { level: "low", explicit: 1, inherited: 0, missing: 0 },
    { level: "high", explicit: 0, inherited: 1, missing: 0 },
  ]);
  expect(missing(d)).toEqual([
    {
      level: "high",
      key: "alert",
      note: "A failed refresh",
      vars: base.messages.alert.vars,
      nearestText: "{items}",
      style: high.style,
    },
  ]);
  const tr = {
    locale: "es",
    source: (id: string) => (id === "messages.delete.low" ? "Borrar {target}" : undefined),
  };
  expect(coverage(base, tr)).toEqual([
    { level: "low", explicit: 1, inherited: 0, missing: 1 },
    { level: "high", explicit: 0, inherited: 0, missing: 2 },
  ]);
});

it("round trips all message, term, kind, level and jargon strings", () => {
  const r = createRegister(demo, { timeZone: "UTC" });
  const flat = extract(r);
  const input = {
    affected: ["stg_shopify__orders", "fct_orders"] as const,
    job: "shopify_orders_load" as const,
    source: "Shopify",
    since: 0,
    error: "401",
  };
  for (const { id } of demo.levels) {
    const voice = r.at(id);
    const localized = r.at(id, { locale: demo.locale, source: (key) => flat[key] });
    expect(localized.prompt({ examples: ["load.failed"] })).toBe(
      voice.prompt({ examples: ["load.failed"] }),
    );
    expect(localized.parts("load.failed", input)).toEqual(voice.parts("load.failed", input));
    const extra = {
      ...input,
      affected: [
        { id: "a", kind: "model" },
        { id: "b", kind: "model" },
      ] as const,
    };
    expect(localized.t("load.failed", extra)).toBe(voice.t("load.failed", extra));
  }
});

it("loads a TypeScript definition and a translation through the installed CLI entry", () => {
  const dir = mkdtempSync(join(tmpdir(), "j11n-"));
  try {
    const file = join(dir, "messages.json");
    writeFileSync(file, JSON.stringify({ "messages.load.failed.plain": "{broken" }));
    const run = (cmd: string, ...flags: string[]) =>
      spawnSync(process.execPath, ["dist/cli.js", cmd, "examples/demo/register.ts", ...flags], {
        encoding: "utf8",
      });
    const flags = ["--messages", file, "--locale", "es", "--json"];
    const result = run("lint", ...flags);
    expect(result.status).toBe(1);
    expect(JSON.parse(result.stdout)[0].code).toBe("icu-syntax");
    expect(JSON.parse(run("extract").stdout)).toEqual(extract(demo));
    expect(JSON.parse(run("missing", "--json").stdout)).toEqual([]);
    expect(JSON.parse(run("coverage", "--json").stdout)).toEqual(coverage(demo));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
