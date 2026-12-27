import { IntlMessageFormat } from "intl-messageformat";
import { createRegister } from "./index.js";
import type { Definition, Levels, Schema, TermForm, Translation, VarSpec } from "./types.js";

type Base = Definition<Levels, string, unknown, unknown>;
type Input = Base | { readonly definition: Base };
const schema = (input: Input) => ("definition" in input ? input.definition : input) as Schema;

export type Finding = {
  severity: "error" | "warning";
  code:
    | "icu-syntax"
    | "unknown-var"
    | "detail-leak"
    | "detail-missing"
    | "identifier-leak"
    | "jargon-leak"
    | "critical-incomplete"
    | "levels-order"
    | "kind-uncountable"
    | "detail-dropped"
    | "var-unused"
    | "same-text";
  key: string;
  level: string;
  message: string;
};

function inspect(text: string, locale: string) {
  const names = new Set<string>();
  const literals: string[] = [];
  function visit(nodes: ReturnType<IntlMessageFormat["getAst"]>) {
    for (const node of nodes) {
      if (node.type === 0) literals.push(node.value);
      else if ("value" in node) names.add(node.value);
      if ("options" in node) for (const branch of Object.values(node.options)) visit(branch.value);
    }
  }
  visit(new IntlMessageFormat(text, locale, undefined, { ignoreTag: true }).getAst());
  return { names, literals };
}

function variants(d: Schema, key: string, tr?: Translation) {
  return d.levels.map(({ id }) =>
    tr ? tr.source(`messages.${key}.${id}`) : d.messages[key]?.text[id],
  );
}

export function lint(input: Input, tr?: Translation): Finding[] {
  const d = schema(input);
  const findings: Finding[] = [];
  function report(code: Finding["code"], key: string, level: string, message: string) {
    const severity = ["detail-dropped", "var-unused", "same-text"].includes(code)
      ? "warning"
      : "error";
    findings.push({ severity, code, key, level, message });
  }
  const register = createRegister(d);
  const checks = d.levels.map(({ id }) => register.at(id, tr));
  function checkLiteral(text: string, key: string, i: number) {
    for (const { type, match, suggestion } of checks[i]!.check(text)) {
      report(
        type === "identifier" ? "identifier-leak" : "jargon-leak",
        key,
        d.levels[i]!.id,
        `Replace “${match}” with “${suggestion}”.`,
      );
    }
  }

  const seen = new Set<string>();
  let visible = false;
  for (const [i, level] of d.levels.entries()) {
    const { id } = level;
    if (seen.has(id)) report("levels-order", "levels", id, "Choose a unique level id.");
    seen.add(id);
    if (visible && !level.identifiers)
      report("levels-order", "levels", id, "Every later level must allow identifiers.");
    visible ||= !!level.identifiers;
    for (const [kind, forms] of Object.entries(d.kinds)) {
      const prefix = `kinds.${kind}.${id}`;
      const form = forms[id];
      if (tr) {
        const [bare, one, other, ...more] = [
          "",
          ".one",
          ".other",
          ".zero",
          ".two",
          ".few",
          ".many",
        ].map((s) => tr.source(prefix + s));
        if ((bare || one || other || more.some(Boolean)) && (!one || !other))
          report("kind-uncountable", kind, id, "Provide both one and other forms.");
        for (const word of [bare, one, other, ...more]) if (word) checkLiteral(word, kind, i);
      } else if (form !== undefined) {
        if (typeof form === "string" || !form?.one || !form.other)
          report("kind-uncountable", kind, id, "Provide both one and other forms.");
        for (const word of typeof form === "string" ? [form] : [form?.one, form?.other])
          if (word) checkLiteral(word, kind, i);
      }
    }
    for (const [term, entry] of Object.entries(d.terms)) {
      const form = entry.text?.[id];
      const words = tr
        ? ["", ".one", ".other", ".zero", ".two", ".few", ".many"].map((s) =>
            tr.source(`terms.${term}.${id}${s}`),
          )
        : typeof form === "string"
          ? [form]
          : [form?.one, form?.other];
      for (const word of words) if (word) checkLiteral(word, term, i);
    }
  }
  for (const [key, msg] of Object.entries(d.messages)) {
    const vars = Object.entries(msg.vars ?? {});
    const aliases = new Map<string, string>();
    const details = new Map<string, number>();
    for (const [name, spec] of vars) {
      if ((typeof spec === "string" ? spec : spec.type) === "terms")
        aliases.set(name + "_count", name);
      if (typeof spec !== "string")
        details.set(
          name,
          d.levels.findIndex((l) => l.id === spec.from),
        );
    }
    const used = new Set<string>();
    let inherited: Set<string> | undefined;
    let required: string | undefined;
    const texts = variants(d, key, tr);
    for (const [i, { id }] of d.levels.entries()) {
      const raw = texts[i];
      if (!raw) {
        if (msg.critical)
          report("critical-incomplete", key, id, "Write this critical message explicitly.");
        else if (inherited)
          for (const [name, start] of details)
            if (i >= start && !inherited.has(name))
              report("detail-dropped", key, id, `Inherited text omits ${name}.`);
        continue;
      }
      if (!tr && !msg.critical && texts[i - 1] === raw)
        report("same-text", key, id, "Remove this duplicate to inherit the previous wording.");
      let ast;
      try {
        ast = inspect(raw, tr?.locale ?? d.locale);
      } catch (error) {
        report("icu-syntax", key, id, String(error));
        continue;
      }
      for (const literal of ast.literals) checkLiteral(literal, key, i);
      inherited = new Set<string>();
      const common: string[] = [];
      for (const variable of ast.names) {
        const name = aliases.get(variable) ?? variable;
        if (!Object.hasOwn(msg.vars ?? {}, name))
          report("unknown-var", key, id, `Undeclared variable ${variable}.`);
        if (!details.has(name)) common.push(variable);
        inherited.add(name);
        used.add(name);
      }
      for (const [name, start] of details) {
        if (i < start && inherited.has(name))
          report("detail-leak", key, id, `Remove ${name} below ${d.levels[start]?.id}.`);
        if (i >= start && !inherited.has(name))
          report("detail-missing", key, id, `Include ${name}.`);
      }
      if (msg.critical) {
        const signature = JSON.stringify(common.sort());
        required ??= signature;
        if (required !== signature)
          report(
            "critical-incomplete",
            key,
            id,
            "Use the same variables at every level except those with a starting level.",
          );
      }
    }
    for (const [name] of vars)
      if (!used.has(name)) report("var-unused", key, "-", `No variant uses ${name}.`);
  }
  return findings;
}

export function coverage(input: Input, tr?: Translation) {
  const d = schema(input);
  const rows = d.levels.map(({ id: level }) => ({ level, explicit: 0, inherited: 0, missing: 0 }));
  for (const [key, msg] of Object.entries(d.messages)) {
    let earlier = false;
    variants(d, key, tr).forEach((text, i) => {
      const row = rows[i]!;
      if (text) {
        row.explicit++;
        earlier = true;
      } else if (earlier && !msg.critical) row.inherited++;
      else row.missing++;
    });
  }
  return rows;
}

export function missing(input: Input, tr?: Translation) {
  const d = schema(input);
  return Object.entries(d.messages).flatMap(([key, msg]) => {
    const texts = variants(d, key, tr);
    const original = variants(d, key);
    return d.levels.flatMap(({ id: level, style }, i) => {
      if (texts[i]) return [];
      const earlier = texts.slice(0, i).reverse().find(Boolean);
      const nearestText =
        earlier ||
        original
          .slice(0, i + 1)
          .reverse()
          .find(Boolean) ||
        "";
      return [
        {
          key,
          level,
          note: msg.note ?? "",
          vars: msg.vars ?? ({} as Record<string, VarSpec<Levels>>),
          nearestText,
          style: style.map((rule, j) => tr?.source(`levels.${level}.style.${j}`) || rule),
        },
      ];
    });
  });
}

export function extract(input: Input): Record<string, string> {
  const d = schema(input);
  const flat: Record<string, string> = {};
  function forms(prefix: string, text: Readonly<Record<string, TermForm | undefined>>) {
    for (const [id, form] of Object.entries(text)) {
      const path = prefix + "." + id;
      if (typeof form === "string") flat[path] = form;
      else if (form) {
        flat[path + ".one"] = form.one;
        flat[path + ".other"] = form.other;
      }
    }
  }
  for (const level of d.levels) {
    const prefix = "levels." + level.id;
    flat[prefix + ".label"] = level.label;
    flat[prefix + ".description"] = level.description;
    level.style.forEach((rule, i) => (flat[prefix + ".style." + i] = rule));
  }
  for (const [kind, text] of Object.entries(d.kinds)) forms("kinds." + kind, text);
  for (const [term, entry] of Object.entries(d.terms)) forms("terms." + term, entry.text ?? {});
  for (const [key, msg] of Object.entries(d.messages)) forms("messages." + key, msg.text);
  for (const [word, entry] of Object.entries(d.jargon ?? {}))
    flat["jargon." + word + ".instead"] = entry.instead;
  return flat;
}
