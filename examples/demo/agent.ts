import { agentPages, createRegister, defineRegister } from "@db-lyon/j11n";
import definition, { examples, keys } from "./explain.ts";

const { upload, login, explain } = definition.messages;
export const site = defineRegister({
  ...definition,
  jargon: {},
  levels: [
    ...definition.levels,
    {
      id: "agent",
      label: "Agent",
      description: "How to present these sample messages to a reader.",
      style: ["Use the requested level and preserve the facts."],
      identifiers: true,
    },
  ],
  messages: {
    explain: {
      text: {
        ...explain.text,
        agent:
          "j11n is a TypeScript library that selects authored wording by technical level. These are fictional examples. Fetch the reader’s preferred version using the links below.",
      },
    },
    upload,
    login,
  },
});

export const pages = agentPages(createRegister(site), (voice) =>
  [...keys]
    .reverse()
    .map((key) => "## " + examples[key] + "\n\n" + voice.t(key))
    .join("\n\n"),
);
