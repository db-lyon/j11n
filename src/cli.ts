#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { lint, coverage, missing, extract } from "./lint.js";
import type { Translation } from "./types.js";

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      json: { type: "boolean" },
      messages: { type: "string" },
      locale: { type: "string" },
    },
  });
  const [command, file] = positionals;
  if (
    !command ||
    !file ||
    positionals.length !== 2 ||
    !["lint", "extract", "coverage", "missing"].includes(command)
  )
    throw new Error(
      "Usage: j11n <lint|extract|coverage|missing> <file> [--json] [--messages file.json --locale tag]",
    );
  let translation: Translation | undefined;
  if (values.messages || values.locale) {
    if (!values.messages || !values.locale)
      throw new Error("Specify both --messages and --locale.");
    const flat = JSON.parse(await readFile(values.messages, "utf8"));
    if (
      !flat ||
      typeof flat !== "object" ||
      Array.isArray(flat) ||
      Object.values(flat).some((word) => typeof word !== "string")
    )
      throw new Error("Expected a flat JSON object of strings.");
    translation = { locale: new Intl.Locale(values.locale).toString(), source: (id) => flat[id] };
  }
  const input = (await import(pathToFileURL(file).href)).default;
  const json = (value: unknown) => console.log(JSON.stringify(value, null, 2));
  if (command === "extract") return json(extract(input));
  if (command === "missing") return json(missing(input, translation));
  if (command === "coverage") {
    const rows = coverage(input, translation);
    if (values.json) return json(rows);
    for (const { level, explicit, inherited, missing } of rows)
      console.log(`${level} ${explicit} explicit ${inherited} inherited ${missing} missing`);
    return;
  }
  const findings = lint(input, translation);
  if (findings.some((f) => f.severity === "error")) process.exitCode = 1;
  if (values.json) return json(findings);
  for (const { severity, code, key, level, message } of findings)
    console.log([severity, code, key, level, message].join(" ").replace(/[\r\n]+/g, " "));
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
