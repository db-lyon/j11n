import { agentPages, createRegister, defineRegister } from "j11n";
import definition from "./explain.ts";

export const site = defineRegister({
  locale: definition.locale,
  kinds: definition.kinds,
  terms: definition.terms,
  levels: [
    ...definition.levels,
    {
      id: "agent",
      label: "Agent",
      description: "How to retrieve and present a level-specific explanation.",
      style: ["Use the reader’s requested level. Preserve the facts across levels."],
      identifiers: true,
    },
  ],
  messages: {
    explain: {
      text: {
        ...definition.messages.explain.text,
        agent:
          'j11n is a TypeScript library that selects authored message variants by technical level. This page uses the key "explain". For missing noncritical variants, j11n searches progressively simpler levels. The selected voice also generates system prompt guidance.\n\nWhen a reader requests a different level, fetch the corresponding Markdown file below and use its explanation.',
      },
    },
  },
});

export const pages = agentPages(createRegister(site), (voice) => voice.t("explain"));
