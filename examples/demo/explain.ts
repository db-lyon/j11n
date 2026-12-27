import { defineRegister } from "j11n";

export default defineRegister({
  locale: "en",
  levels: [
    {
      id: "plain",
      label: "Not technical",
      description: "Everyday words and a familiar example.",
      style: ["Explain what the reader sees. Use the slider as an example."],
    },
    {
      id: "data",
      label: "Good with data",
      description: "A table with one column per level.",
      style: ["Explain how the app picks a value from a row."],
    },
    {
      id: "technical",
      label: "Technical",
      description: "Message keys and fallback rules.",
      identifiers: true,
      style: ["Name the message key and explain the lookup order."],
    },
    {
      id: "engineer",
      label: "Data engineer",
      description: "The TypeScript calls behind this page.",
      identifiers: true,
      style: ["Show the exact API calls and describe their return values."],
    },
  ],
  kinds: {},
  terms: {},
  messages: {
    explain: {
      text: {
        plain:
          "j11n helps an app explain the same thing in different words. Someone wrote four versions of this paragraph. When you move the slider, j11n picks the one that fits you. If that version is missing, it looks for a simpler one.",
        data:
          "Think of j11n as a table. Each row holds one message, and the columns go from everyday language to technical detail. Moving the slider selects a column in this row. If the cell is empty, j11n looks left for the nearest simpler version.",
        technical:
          "j11n selects a message by technical level, much like a translation library selects one by language. This paragraph has a single key, “explain”. At this slider position, j11n checks the technical version first, then falls back to data and finally plain.",
        engineer:
          'j11n is a TypeScript library for level-specific messages. Here, register.at("engineer").t("explain") returns this paragraph. If the engineer template is absent, lookup proceeds through technical, data and plain. Calling prompt() on the same voice generates writing rules for a chat assistant.',
      },
    },
  },
});
