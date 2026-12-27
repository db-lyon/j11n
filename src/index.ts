import { prose } from "./prose.js";
export * from "./types.js";
import { IntlMessageFormat, type Formatters } from "intl-messageformat";
import type {
  Definition,
  Levels,
  Register,
  Schema,
  Options,
  Translation,
  Part,
  Voice,
  Ids,
} from "./types.js";
import { own, resolver, type Ref } from "./terms.js";

type Ast = ReturnType<IntlMessageFormat["getAst"]>;
function blankMissing(ast: Ast, missing: Set<string>): Ast {
  return ast.map((node) => {
    if (node.type !== 0 && "value" in node && missing.has(node.value))
      return { type: 0, value: "" };
    if ("options" in node)
      return {
        ...node,
        options: Object.fromEntries(
          Object.entries(node.options).map(([key, opt]) => [
            key,
            { value: blankMissing(opt.value, missing) },
          ]),
        ),
      };
    return node;
  });
}
export function createRegister<L extends Levels, K extends string, T, M>(
  definition: Definition<L, K, T, M>,
  options: Options = {},
): Register<L, K, T, M> {
  const d = definition as unknown as Schema;
  const cache = new Map<string, IntlMessageFormat>();
  const formatters: Formatters = {
    getDateTimeFormat: (l, o) =>
      new Intl.DateTimeFormat(l, { ...o, timeZone: options.timeZone ?? o?.timeZone }),
    getNumberFormat: (l, o) => new Intl.NumberFormat(l, o as Intl.NumberFormatOptions),
    getPluralRules: (l, o) => new Intl.PluralRules(l, o),
  };
  const config = { ignoreTag: true, formatters };
  function at(request: Ids<L>, translation?: Translation): Voice<L, K, T, M> {
    const tr = translation && {
      locale: translation.locale,
      source: (id: string) => {
        try {
          return translation.source(id);
        } catch (error) {
          options.onIssue?.({ code: "source-error", key: id, message: String(error) });
          return undefined;
        }
      },
    };
    const index = Math.max(
      0,
      d.levels.findIndex((l) => l.id === request),
    );
    const level = d.levels[index]!;
    const path = d.levels
      .slice(0, index + 1)
      .reverse()
      .map((l) => l.id);
    const { list, resolve } = resolver(d, path, !!level.identifiers, tr, options.onIssue);
    const term = (ref: Ref) => resolve(ref).value;
    const report = (code: string, key: string, message: string) =>
      options.onIssue?.({ code, key, message });
    function message(key: string) {
      const def = own(d.messages, key);
      if (!def) {
        report("unknown-key", key, "Unknown message");
        return;
      }
      const levels = def.critical ? [level.id] : path;
      for (const source of tr ? [tr, undefined] : [undefined]) {
        const locale = source?.locale ?? d.locale;
        for (const id of levels) {
          const raw = source ? source.source("messages." + key + "." + id) : def.text[id];
          if (!raw) continue;
          const token = JSON.stringify([locale, raw]);
          try {
            let fmt = cache.get(token);
            if (!fmt) {
              fmt = new IntlMessageFormat(raw, locale, undefined, config);
              cache.set(token, fmt);
            }
            return { raw, fmt, locale, def };
          } catch (e) {
            report("icu-syntax", key, String(e));
          }
        }
        if (source && def.critical)
          report("critical-untranslated", key, "Missing exact translation");
      }
    }
    function parts(key: string, ...args: unknown[]): Part[] {
      const found = message(key);
      if (!found) return [{ type: "text", value: key }];
      const input = (args[0] ?? {}) as Record<string, unknown>;
      const values: Record<string, string | number | Date | Part[]> = Object.create(null);
      const missing = new Set<string>();
      try {
        for (const [name, spec] of Object.entries(found.def.vars ?? {})) {
          const type = typeof spec === "string" ? spec : spec.type;
          const value = own(input, name);
          if (value == null) {
            report("missing-variable", key, "Missing variable " + name);
            missing.add(name);
            if (type === "terms") missing.add(name + "_count");
          } else if (type === "terms" || type === "term") {
            const result = list(type === "term" ? [value as Ref] : (value as Ref[]), found.locale);
            values[name] = result.parts;
            if (type === "terms") values[name + "_count"] = result.count;
          } else values[name] = value as string | number | Date;
        }
        const fmt = missing.size
          ? new IntlMessageFormat(
              blankMissing(found.fmt.getAst(), missing),
              found.locale,
              undefined,
              config,
            )
          : found.fmt;
        return fmt
          .formatToParts<Part[]>(values)
          .flatMap((p): Part[] =>
            typeof p.value === "string" ? [{ type: "text", value: p.value }] : p.value,
          );
      } catch (e) {
        report("format-error", key, String(e));
        return [{ type: "text", value: key }];
      }
    }
    return {
      ...prose(d, index, tr, term, (key) => message(key)?.raw),
      level: level.id,
      locale: tr?.locale ?? d.locale,
      term,
      parts,
      t: (key, ...args) =>
        parts(key, ...args)
          .map((p) => p.value)
          .join(""),
    };
  }
  return {
    definition,
    at,
    withTerms: (terms) =>
      createRegister({ ...definition, terms: { ...definition.terms, ...terms } }, options),
  };
}

/** Static representations for sites with an explicitly authored agent level. */
export function agentPages<L extends Levels, K extends string, T, M>(
  register: Register<L, K, T, M>,
  render: (voice: Voice<L, K, T, M>) => string,
  translation?: Translation,
): Record<string, string> {
  const levels = register.definition.levels;
  if (!levels.some((l) => l.id === "agent"))
    throw new Error("Define an agent level before generating agent pages");
  const links = levels
    .map(({ id, label }) => {
      if (!/^[a-zA-Z0-9_-]+$/.test(id)) throw new Error("Unsafe page id: " + id);
      return (
        "- " +
        (translation?.source("levels." + id + ".label") || label) +
        " (" +
        id +
        "): GET ./" +
        id +
        ".md"
      );
    })
    .join("\n");
  const pages: Record<string, string> = {};
  for (const { id } of levels)
    pages[id + ".md"] =
      "# " +
      id +
      "\n\n" +
      render(register.at(id, translation)) +
      "\n\n## Other wordings\n\nFetch a URL relative to this page to read the same facts at another technical level.\n\n" +
      links +
      "\n";
  pages["llms.txt"] = pages["agent.md"]!;
  return pages;
}
