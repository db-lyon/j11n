# Implementation decisions

- The three slider stops represent human readers. The site extends the example with an explicit fourth level, `agent`. Apps choose whether to define it.
- The demo server selects Markdown for an explicit Markdown request or a recognized agent user agent. It varies caches by both headers. Static hosts can serve the built `demo/` directory unchanged. The initial HTML includes the agent text in a no-script block, an alternate link and a visible link after hydration. Static files alone cannot negotiate HTTP headers.
- The demo uses three levels for everyday language, practical troubleshooting and implementation details. The data incident remains a separate reference example for tests. Level selection grants no permissions. Expose an agent page only to readers authorized for its contents.
- A translated message uses its own locale for ICU and list conjunctions. Term forms follow the language of their lookup. An empty lookup or a thrown source error falls through. The host supplies the time zone when dates must agree across machines.
- Runtime term entries replace entire static entries. Pass runtime references as objects so TypeScript can check the kind. Identical names retain the first kind and every original ID.
- The checker adds supplied IDs to known IDs. The prompt restricts its table to the supplied terms. The fixed prompt rules remain in English. The host can specify a reply language separately.
- Coverage counts a translation as missing when no eligible text exists in that catalog. Writer briefs include every absent explicit variant. Author notes stay in those briefs.
- The React factory binds the default register. Its provider can take a replacement register with customer terms. The picker accepts a function from a voice to its sample string.
- The npm tarball includes the static demo. Building the library uses TypeScript alone. Vite bundles only the example.
