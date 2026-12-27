# j11n

**i18n for jargon.** The name shortens “jargonization” to its first letter, eleven middle letters and last letter.

j11n is a TypeScript library for choosing wording by technical level. Write a message once per level and reuse it in UI text, React and chat prompts. The app controls access independently.

![The slider changes a photo upload error from advice to save a smaller copy, through JPEG compression tips, to the HTTP 413 response and exact byte limit.](https://raw.githubusercontent.com/db-lyon/j11n/main/docs/demo.gif)

## Quick start

Use Node 22.18 or later and an ESM project.

```sh
npm install @db-lyon/j11n
```

To run the demo from a checkout, use `npm ci` followed by `npm run example`.

```ts
import { createRegister, defineRegister } from "@db-lyon/j11n"

const definition = defineRegister({
  locale: "en",
  levels: [
    { id: "plain", label: "Plain", description: "Everyday words.", style: [] },
    { id: "tech", label: "Technical", description: "Model names.", style: [], identifiers: true }
  ],
  kinds: { model: { plain: { one: "a report", other: "# reports" } } },
  terms: { fct_orders: { kind: "model", text: { plain: "your orders report" } } },
  messages: {
    refresh: { vars: { item: "term" }, text: { plain: "Refresh {item}." } }
  }
})

const register = createRegister(definition)
const voice = register.at("plain")
voice.t("refresh", { item: "fct_orders" }) // Refresh your orders report.
register.at("tech").t("refresh", { item: "fct_orders" }) // Refresh fct_orders.
export default definition
```

For a customer model, pass `{ id: "warehouse.orders", kind: "model" }` as the item. Add customer wording with `register.withTerms(...)`, which returns a new register. Use `voice.parts()` with the same arguments as `t()` to get the original IDs alongside the display text.

## How wording is chosen

Order levels from simplest to most technical. Supply the simplest message for every key. Once a level allows identifiers, every higher level must allow them too.

1. Messages use the requested level, then successively simpler levels. With a [translation source](docs/i18n.md), the entire translated sequence comes first. The selected template determines the ICU locale.
2. Mark destructive actions `critical: true`. Write every level explicitly. A missing exact translation triggers `critical-untranslated` and uses the definition at that level.
3. Terms use exact wording, then the raw ID if allowed, then simpler wording, then the nearest eligible kind. Translations get the first pass, including the raw ID step.
4. A `terms` list combines identical names and counts unnamed items by kind. For `items`, use `{items_count, plural, one {is} other {are}}` for agreement.

A variable such as `{ type: "string", from: "tech" }` belongs in every explicit template starting at that level. Supply all declared variables when calling `t()`. Use term variables for identifiers. Plain string arguments pass through unchanged.

Pass `{ timeZone: "UTC", onIssue: console.warn }` as the second argument to `createRegister` for reproducible dates and runtime diagnostics.

## React

Install React 18 or later. Create the bindings once, outside your components.

```tsx
import { createReact } from "@db-lyon/j11n/react"

const { RegisterProvider, Message, useVoice, useLevelPicker } = createReact(register)
const view = (
  <RegisterProvider level="plain">
    <Message id="refresh" vars={{ item: "fct_orders" }} />
  </RegisterProvider>
)
```

Pass the selected level and optional `translation` to the provider. Focus, hover or click a hidden name to reveal its IDs. Escape closes it. The [demo](https://github.com/db-lyon/j11n/blob/main/examples/demo/main.tsx) shows how to connect `useLevelPicker` to a native slider.

## Chat

```ts
const instructions = voice.prompt({ terms: ["fct_orders"], examples: ["refresh"] })
const findings = voice.check("Refresh fct_orders.")
```

Append the instructions to the system prompt. Check generated prose before display. Each finding includes the match, its offset and a suggestion. The checker skips fenced code and leaves the reply unchanged. Review each version for the same cause, impact and next action.

## Agent access

Run `npm run example` and request the root with `Accept: text/markdown` or open `./agent.md` on the running site. Each Markdown response lists relative GET paths for the other levels. The same guide is available at `./llms.txt`.

For your own site, define an `agent` level and call `agentPages(register, voice => voice.t(...))` from `@db-lyon/j11n`. Write the returned filename and Markdown pairs to the same directory. Only include content the requesting reader may access. The [demo server](https://github.com/db-lyon/j11n/blob/main/examples/demo/vite.config.ts) shows content negotiation and the fallback for static hosting.

## CLI

Export a definition or register as the default export of a trusted module. The CLI executes that module. TypeScript files must work with Node’s native type stripping.

```sh
npx j11n lint register.ts
npx j11n coverage register.ts
npx j11n missing register.ts --json
npx j11n extract register.ts > en.json
npx j11n lint register.ts --messages es.json --locale es --json
```

Coverage counts explicit, inherited and missing messages per level. Missing variants include the nearest text and writing rules. To check a register in tests, import `lint` from `@db-lyon/j11n/lint`. Errors make the CLI exit with status 1.

| Errors | What to fix |
| --- | --- |
| `icu-syntax`, `unknown-var` | Repair the ICU template or declare the variable. |
| `detail-leak`, `detail-missing` | Match the variable’s starting level. |
| `identifier-leak`, `jargon-leak` | Replace literal IDs with terms and use the simpler wording. |
| `critical-incomplete` | Write all levels with consistent variables, except gated details. |
| `levels-order` | Use unique IDs and keep identifier visibility in ascending order. |
| `kind-uncountable` | Supply both `one` and `other`. |

Warnings flag details lost through fallback (`detail-dropped`), unused variables (`var-unused`) and adjacent duplicates (`same-text`).

MIT licensed.
