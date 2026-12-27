import type { Schema, TermForm, Part, Translation, Options } from "./types.js";
export type Ref = string | { readonly id: string; readonly kind: string };
export const idOf = (ref: Ref) => (typeof ref === "string" ? ref : ref.id);
export function own<T>(record: Readonly<Record<string, T>>, key: string) {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}
export function resolver(
  d: Schema,
  path: string[],
  visible: boolean,
  tr?: Translation,
  issue?: Options["onIssue"],
) {
  const locale = tr?.locale ?? d.locale;
  function resolve(ref: Ref, count?: number) {
    const id = idOf(ref);
    const entry = own(d.terms, id);
    const kind = entry?.kind ?? (typeof ref === "string" ? undefined : ref.kind);
    if (!kind) issue?.({ code: "unknown-term", message: "Unknown term", key: id });
    const fallback = kind && own(d.kinds, kind) ? kind : (Object.keys(d.kinds)[0] ?? "");
    for (const source of tr ? [tr.source, undefined] : [undefined]) {
      const lang = source ? locale : d.locale;
      const category = count === undefined ? "one" : new Intl.PluralRules(lang).select(count);
      function read(prefix: string, form?: TermForm) {
        const word = source
          ? source(prefix + "." + category) ||
            source(prefix + (count === undefined ? "" : ".other"))
          : typeof form === "string"
            ? form
            : category === "one"
              ? form?.one
              : form?.other;
        return count === undefined
          ? word
          : word?.replaceAll("#", new Intl.NumberFormat(lang).format(count));
      }
      const item = (value: string, generic = false) => ({ value, generic, kind: fallback, id });
      for (const level of path) {
        const word = kind && read("terms." + id + "." + level, entry?.text?.[level]);
        if (word && (visible || word !== id)) return item(word);
        if (visible) return item(id);
      }
      for (const level of path) {
        const word = read("kinds." + fallback + "." + level, d.kinds[fallback]?.[level]);
        if (word && (visible || word !== id)) return item(word, true);
      }
    }
    return { id, value: "", kind: fallback, generic: true };
  }
  function list(refs: readonly Ref[], language = locale) {
    const groups = new Map<
      string,
      {
        ref: Ref;
        part: { type: "term"; ids: string[]; value: string; kind: string };
        generic: boolean;
      }
    >();
    for (const ref of refs) {
      const { id, value, generic, kind } = resolve(ref);
      const key = generic ? "kind:" + kind : "word:" + value;
      const group = groups.get(key);
      if (group) group.part.ids.push(id);
      else groups.set(key, { ref, generic, part: { type: "term", value, kind, ids: [id] } });
    }
    let count = 0;
    const items = Array.from(groups.values(), ({ generic, part, ref }) => {
      count += generic ? part.ids.length : 1;
      if (generic && part.ids.length > 1) part.value = resolve(ref, part.ids.length).value;
      return part;
    });
    let i = 0;
    const parts = new Intl.ListFormat(language, { type: "conjunction" })
      .formatToParts(items.map((p) => p.value))
      .map((p): Part => (p.type === "element" ? items[i++]! : { type: "text", value: p.value }));
    return { parts, count };
  }
  return { resolve, list };
}
