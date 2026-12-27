import { agentPages, createRegister, defineRegister } from "j11n";
import definition from "./register.ts";
import { vars } from "./sample.ts";

const failure = definition.messages["load.failed"];
export const site = defineRegister({
  ...definition,
  jargon: Object.fromEntries(
    Object.entries(definition.jargon ?? {}).map(([key, { from, instead }]) => [
      key,
      { from, instead },
    ]),
  ),
  levels: [
    ...definition.levels,
    {
      id: "agent",
      label: "Agent",
      description: "Incident details for automated readers.",
      style: ["Preserve exact identifiers and error text."],
      identifiers: true,
    },
  ],
  messages: {
    "load.failed": {
      ...failure,
      text: {
        ...failure.text,
        agent:
          "{source} job {job} has failed since {since, date, ::EEEE} with “{error}”. Affected models ({affected_count}) are stale.\n\n{affected}\n\nRotate the key, rerun the load, then rebuild the affected models.",
      },
    },
  },
});
export const pages = agentPages(createRegister(site, { timeZone: "UTC" }), (voice) =>
  voice.t("load.failed", vars),
);
