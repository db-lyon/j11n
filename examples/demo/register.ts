import { defineRegister } from "@db-lyon/j11n";

const orders = {
  kind: "model",
  text: { plain: "your orders report", data: "the orders table" },
} as const;
const day = "{since, date, ::EEEE}";
const impact = "{affected} {affected_count, plural, one {is} other {are}}";
const rebuild =
  "then rebuild {affected_count, plural, one {the model} =2 {both models} other {all # models}}.";

export default defineRegister({
  locale: "en",
  levels: [
    {
      id: "plain",
      label: "Not technical",
      description: "What changed and how to fix it.",
      style: ["Use everyday words. Describe the effect on the report."],
    },
    {
      id: "data",
      label: "Good with data",
      description: "Which tables need attention and when to refresh them.",
      style: ["Use familiar table names. Explain the refresh steps."],
    },
    {
      id: "technical",
      label: "Technical",
      description: "Which models are affected and how to rebuild them.",
      identifiers: true,
      style: ["Name the models and explain the failure."],
    },
    {
      id: "engineer",
      label: "Data engineer",
      description: "The job name, exact error and recovery steps.",
      identifiers: true,
      style: ["Quote the error. Name the job and each affected model."],
    },
  ],
  kinds: {
    model: {
      plain: { one: "a report", other: "# reports" },
      data: { one: "a table", other: "# tables" },
      technical: { one: "a model", other: "# models" },
    },
    job: {
      plain: { one: "an update", other: "# updates" },
      technical: { one: "a job", other: "# jobs" },
    },
  },
  terms: { fct_orders: orders, stg_shopify__orders: orders, shopify_orders_load: { kind: "job" } },
  jargon: { stale: { from: "technical", instead: "out of date" } },
  messages: {
    "load.failed": {
      vars: {
        source: "string",
        since: "date",
        affected: "terms",
        job: { type: "term", from: "engineer" },
        error: { type: "string", from: "engineer" },
      },
      text: {
        plain: `{source} stopped updating on ${day}, so ${impact} out of date. Reconnect {source} to fix it.`,
        data: `{source} data has not loaded since ${day}, so ${impact} out of date. Reconnect {source}, then refresh {affected_count, plural, one {the table} other {the tables}}.`,
        technical: `The {source} load has failed since ${day} with an authentication error, so ${impact} stale. Replace the API key, rerun the load, ${rebuild}`,
        engineer: `{job} has failed since ${day} with “{error}”, so ${impact} stale. Rotate the key, rerun the load, ${rebuild}`,
      },
    },
  },
});
