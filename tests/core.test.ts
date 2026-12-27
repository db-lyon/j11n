import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import demo from "../examples/demo/register.ts";
import { createRegister, defineRegister, type Translation } from "../src/index.js";

const incident = {
  source: "Shopify",
  since: new Date("2026-12-22T12:00:00Z"),
  affected: ["stg_shopify__orders", "fct_orders"],
  job: "shopify_orders_load",
  error: "401 Unauthorized",
} as const;

const expected = {
  plain:
    "Shopify stopped updating on Tuesday, so your orders report is out of date. Reconnect Shopify to fix it.",
  data: "Shopify data has not loaded since Tuesday, so the orders table is out of date. Reconnect Shopify, then refresh the table.",
  technical:
    "The Shopify load has failed since Tuesday with an authentication error, so stg_shopify__orders and fct_orders are stale. Replace the API key, rerun the load, then rebuild both models.",
  engineer:
    "shopify_orders_load has failed since Tuesday with “401 Unauthorized”, so stg_shopify__orders and fct_orders are stale. Rotate the key, rerun the load, then rebuild both models.",
};

const models = (count: number) =>
  Array.from({ length: count }, (_, i) => ({ id: `zz_${i}`, kind: "model" as const }));

describe("reference outputs", () => {
  const register = createRegister(demo, { timeZone: "UTC" });
  for (const { id } of demo.levels) {
    const voice = register.at(id);
    it(`renders the exact ${id} message`, () => {
      expect(voice.t("load.failed", incident)).toBe(expected[id]);
      expect(
        voice
          .parts("load.failed", incident)
          .map((p) => p.value)
          .join(""),
      ).toBe(expected[id]);
    });

    it(`agrees with one and five affected items at ${id}`, () => {
      const one = voice.t("load.failed", { ...incident, affected: ["fct_orders"] });
      const five = voice.t("load.failed", { ...incident, affected: models(5) });
      const simple = id === "plain" || id === "data";
      expect(one).toContain(voice.term("fct_orders") + (simple ? " is out of date" : " is stale"));
      const list = new Intl.ListFormat("en").format(models(5).map((m) => m.id));
      const names = id === "plain" ? "5 reports" : id === "data" ? "5 tables" : list;
      expect(five).toContain(names + (simple ? " are out of date" : " are stale"));
      for (const output of [one, five]) {
        expect(output).not.toMatch(/\bboth\b/i);
        expect(output).toContain("Tuesday");
      }
    });
  }
});

const definition = defineRegister({
  ...demo,
  messages: {
    list: { vars: { items: "terms" }, text: { plain: "{items_count}|{items}" } },
    label: { text: { plain: "simple", data: "middle", engineer: "advanced" } },
    price: { vars: { n: "number" }, text: { plain: "{n, number}" } },
    greeting: { vars: { name: "string" }, text: { plain: "Hi {name}!" } },
    when: {
      vars: { time: "date", mode: "string" },
      text: {
        plain: "{mode, select, full {<b>{time, date, ::EEEE}</b>} other {Later}}",
      },
    },
    remove: {
      critical: true,
      text: {
        plain: "Remove",
        data: "Delete",
        technical: "Drop",
        engineer: "Drop table",
      },
    },
  },
});
const base = createRegister(definition);
const plain = base.at("plain");
function translate(entries: Record<string, string>, locale = "es"): Translation {
  return { locale, source: (id) => entries[id] };
}

describe("message resolution", () => {
  it("prefers lower translations, then the nearest definition, and never looks higher", () => {
    const entries = {
      "messages.label.engineer": "alto",
      "messages.label.technical": "",
      "messages.label.data": "medio",
      "messages.label.plain": "bajo",
    };
    expect(base.at("technical", translate(entries)).t("label")).toBe("medio");
    expect(base.at("data", translate({ "messages.label.plain": "bajo" })).t("label")).toBe("bajo");
    expect(base.at("technical", translate({})).t("label")).toBe("middle");
    const calls: string[] = [];
    expect(
      base
        .at("plain", {
          locale: "es",
          source(id) {
            calls.push(id);
            return id === "messages.label.data" ? "medio" : undefined;
          },
        })
        .t("label"),
    ).toBe("simple");
    expect(calls).not.toContain("messages.label.data");
  });

  it("reports malformed ICU and resumes the source search", () => {
    const codes: string[] = [];
    const voice = createRegister(definition, { onIssue: (issue) => codes.push(issue.code) }).at(
      "data",
      translate({ "messages.label.data": "{", "messages.label.plain": "bajo" }),
    );
    expect(voice.t("label")).toBe("bajo");
    expect(codes).toContain("icu-syntax");
  });

  it("allows only exact translations for critical messages", () => {
    const codes: string[] = [];
    const register = createRegister(definition, { onIssue: (issue) => codes.push(issue.code) });
    const translation = translate({ "messages.remove.plain": "Eliminar" });
    expect(register.at("plain", translation).t("remove")).toBe("Eliminar");
    expect(codes).toEqual([]);
    expect(register.at("data", translation).t("remove")).toBe("Delete");
    expect(codes).toContain("critical-untranslated");
  });

  it("uses the locale of the selected text even with identical ICU strings", () => {
    const source = translate({ "messages.price.plain": "{n, number}" }, "de");
    expect(base.at("data", source).t("price", { n: 1.5 })).toBe("1,5");
    expect(base.at("data", translate({}, "de")).t("price", { n: 1.5 })).toBe("1.5");
  });

  it("applies the specified time zone to a skeleton in a select and treats tags literally", () => {
    const time = Date.parse("2026-12-22T02:00Z");
    const west = createRegister(definition, { timeZone: "America/Denver" }).at("plain");
    expect(west.t("when", { time, mode: "full" })).toBe("<b>Monday</b>");
    expect(west.t("when", { time, mode: "short" })).toBe("Later");
  });

  it("recovers from untyped input and reports unknown keys and missing variables", () => {
    const codes: string[] = [];
    const voice = createRegister(definition, { onIssue: (issue) => codes.push(issue.code) }).at(
      "absent" as never,
    );
    expect(voice.level).toBe("plain");
    const before = codes.length;
    expect(voice.t("absent" as "label")).toBe("absent");
    expect(codes.length).toBeGreaterThan(before);
    const after = codes.length;
    expect(voice.t("greeting", {} as never)).toBe("Hi !");
    expect(codes.length).toBeGreaterThan(after);
  });
});

describe("term resolution", () => {
  it("prefers exact wording, then permitted ids, lower wording and finally kind", () => {
    const register = base.withTerms({
      fct_orders: {
        kind: "model",
        text: { plain: "orders", technical: "order model" },
      },
    });
    expect(register.at("technical").term("fct_orders")).toBe("order model");
    expect(register.at("engineer").term("fct_orders")).toBe("fct_orders");
    expect(register.at("data").term("fct_orders")).toBe("orders");
    expect(base.at("data").term("fct_orders")).toBe("the orders table");
    expect(base.at("data").term("shopify_orders_load")).toBe("an update");
    expect(base.at("data").term({ id: "unknown", kind: "model" })).toBe("a table");
  });

  it("reports unknown bare ids and uses the first kind only when hidden", () => {
    const codes: string[] = [];
    const register = createRegister(definition, { onIssue: (issue) => codes.push(issue.code) });
    expect(register.at("plain").term("zz_raw" as never)).toBe("a report");
    expect(register.at("engineer").term("zz_raw" as never)).toBe("zz_raw");
    expect(codes.filter((c) => c === "unknown-term")).toHaveLength(2);
  });

  it("runs the source pass first and stops at the raw id when allowed", () => {
    const register = base.withTerms({
      fct_orders: { kind: "model", text: { technical: "alias" } },
    });
    const translation = translate({
      "terms.fct_orders.plain.one": "informe",
      "terms.fct_orders.plain": "pedidos",
      "kinds.model.data.one": "tabla",
    });
    expect(register.at("data", translation).term("fct_orders")).toBe("informe");
    expect(register.at("data", translation).term("stg_shopify__orders")).toBe("tabla");
    expect(register.at("technical", translation).term("fct_orders")).toBe("fct_orders");
    expect(
      base.at("plain", translate({ "terms.fct_orders.data": "tabla" })).term("fct_orders"),
    ).toBe("your orders report");
  });
});

describe("lists", () => {
  it("counts merged aliases once, generic items individually, and empty lists as zero", () => {
    expect(plain.t("list", { items: incident.affected })).toBe("1|your orders report");
    expect(plain.t("list", { items: models(3) })).toBe("3|3 reports");
    expect(plain.t("list", { items: [] })).toBe("0|");
  });

  it("retains every id and the first appearance order across mixed groups", () => {
    const args = {
      items: ["fct_orders", ...models(2), "shopify_orders_load", "stg_shopify__orders"],
    } as const;
    expect(plain.t("list", args)).toBe("4|your orders report, 2 reports, and an update");
    expect(plain.parts("list", args).filter((p) => p.type === "term")).toEqual([
      {
        type: "term",
        value: "your orders report",
        ids: ["fct_orders", "stg_shopify__orders"],
        kind: "model",
      },
      { type: "term", value: "2 reports", ids: ["zz_0", "zz_1"], kind: "model" },
      { type: "term", value: "an update", ids: ["shopify_orders_load"], kind: "job" },
    ]);
  });

  it("selects Polish plural categories and falls back to other", () => {
    const voice = base.at(
      "plain",
      translate(
        {
          "messages.list.plain": "{items_count}|{items}",
          "kinds.model.plain.one": "raport",
          "kinds.model.plain.few": "# raporty",
          "kinds.model.plain.many": "# raportów",
          "kinds.job.plain.one": "zadanie",
          "kinds.job.plain.other": "# zadań",
        },
        "pl",
      ),
    );
    expect(voice.t("list", { items: models(1) })).toBe("1|raport");
    expect(voice.t("list", { items: models(3) })).toBe("3|3 raporty");
    expect(voice.t("list", { items: models(5) })).toBe("5|5 raportów");
    const items = models(5).map(({ id }) => ({ id, kind: "job" as const }));
    expect(voice.t("list", { items })).toBe("5|5 zadań");
  });

  it("keeps arbitrary runtime ids out of hidden levels", () => {
    fc.assert(
      fc.property(fc.array(fc.string(), { minLength: 1 }), (suffixes) => {
        const items = suffixes.map((s) => ({ id: "zz_" + s, kind: "model" as const }));
        for (const level of ["plain", "data"] as const) {
          const output = base.at(level).t("list", { items });
          for (const { id } of items) expect(output).not.toContain(id);
        }
      }),
    );
  });
});
