import { createRegister, defineRegister } from "../src/index.js";
const level = { id: "low", label: "", description: "", style: [] } as const;
const input = {
  locale: "en",
  levels: [level] as const,
  kinds: { item: { low: { one: "x", other: "# x" } } },
  terms: { foo: { kind: "item" } },
  messages: { show: { vars: { x: "term" }, text: { low: "{x}" } } },
} as const;
const v = createRegister(defineRegister(input)).at("low");
v.t("show", { x: "foo" });
// @ts-expect-error unknown message
v.t("hide");
// @ts-expect-error missing vars
v.t("show");
// @ts-expect-error unknown term
v.term("bar");
// @ts-expect-error unknown kind
v.term({ id: "bar", kind: "other" });
// @ts-expect-error unknown level
createRegister(defineRegister(input)).at("high");
// @ts-expect-error missing lowest
defineRegister({ ...input, messages: { bad: { text: {} } } });
defineRegister({
  ...input,
  // @ts-expect-error invalid from
  messages: { bad: { vars: { x: { type: "term", from: "high" } }, text: { low: "" } } },
});
