import { expect, it } from "vitest";
import { agentPages, createRegister } from "../src/index.js";
import { lint } from "../src/lint.js";
import { site, pages } from "../examples/demo/agent.ts";
import demo from "../examples/demo/register.ts";
it("serves one explicit agent view and links every representation", () => {
  expect(lint(site)).toEqual([]);
  expect(pages["llms.txt"]).toEqual(pages["agent.md"]);
  expect(pages["agent.md"]).toContain("j11n is a TypeScript library");
  for (const { id } of site.levels) expect(pages["agent.md"]).toContain("GET ./" + id + ".md");
  expect(pages["plain.md"]).toContain("Choose a level");
  expect(() => agentPages(createRegister(demo), () => "")).toThrow(/agent level/);
});
it("recovers from lookup failures and ignores aliases identical to hidden IDs", () => {
  const voice = createRegister(demo)
    .withTerms({ fct_orders: { kind: "model", text: { plain: "fct_orders" } } })
    .at("plain", {
      locale: "es",
      source() {
        throw new Error("unavailable");
      },
    });
  expect(voice.term("fct_orders")).toBe("a report");
});
