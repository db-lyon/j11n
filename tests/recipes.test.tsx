import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { it, expect } from "vitest";
import i18next from "i18next";
import { IntlProvider, useIntl } from "react-intl";
import { NextIntlClientProvider, useMessages } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { createRegister, defineRegister, type MessageSource } from "../src/index.js";
import pkg from "../package.json" with { type: "json" };

const snippets = Array.from(
  readFileSync("docs/i18n.md", "utf8").matchAll(/```ts\r?\n([\s\S]*?)```/g),
  (m) => m[1]!,
);
function recipe(index: number, exports: string) {
  const js = stripTypeScriptTypes(snippets[index]!)
    .replace(/^import .*$/gm, "")
    .replaceAll("export ", "");
  return new Function("useIntl", "useMessages", js + "\nreturn {" + exports + "}")(
    useIntl,
    useMessages,
  ) as {
    fromI18next: (app: typeof i18next, locale: string) => MessageSource;
    useCatalog: () => MessageSource;
    encode: (flat: Record<string, string>) => Record<string, string>;
  };
}
const register = createRegister(
  defineRegister({
    levels: [{ id: "low", label: "", description: "", style: [] }],
    locale: "en",
    kinds: { x: { low: { one: "thing", other: "# things" } } },
    terms: { "a.b": { kind: "x" } },
    messages: { "a.b": { vars: { word: "term" }, text: { low: "See {word}" } } },
  }),
);
it("keeps frameworks out of production dependencies", () => {
  expect(Object.keys(pkg.dependencies)).toEqual(["intl-messageformat"]);
  expect(Object.keys(pkg.peerDependencies)).toEqual(["react"]);
});
it("runs each documented recipe at the same level across languages", async () => {
  const app = i18next.createInstance();
  await app.init({ resources: {}, lng: "en" });
  const react = recipe(1, "useCatalog");
  const next = recipe(2, "useCatalog,encode");
  for (const [locale, verb, noun] of [
    ["en", "See", "orders"],
    ["es", "Ver", "pedidos"],
  ] as const) {
    const flat = { "messages.a.b.low": verb + " {word}", "terms.a.b.low": noun };
    const output = (source: MessageSource) =>
      register.at("low", { locale, source }).t("a.b", { word: "a.b" });
    const expected = verb + " " + noun;
    app.addResourceBundle(locale, "j11n", flat);
    await app.changeLanguage(locale);
    expect(output(recipe(0, "fromI18next").fromI18next(app, locale))).toBe(expected);
    function ReactExample() {
      return output(react.useCatalog());
    }
    function NextExample() {
      return output(next.useCatalog());
    }
    expect(
      renderToStaticMarkup(
        <IntlProvider locale={locale} messages={flat}>
          <ReactExample />
        </IntlProvider>,
      ),
    ).toBe(expected);
    expect(
      renderToStaticMarkup(
        <NextIntlClientProvider
          locale={locale}
          timeZone="UTC"
          messages={{ j11n: next.encode(flat) }}
        >
          <NextExample />
        </NextIntlClientProvider>,
      ),
    ).toBe(expected);
  }
});
