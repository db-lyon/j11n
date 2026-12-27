import { defineRegister } from "@db-lyon/j11n";

export const examples = {
  upload: "Photo upload",
  login: "Sign-in",
  explain: "How j11n works",
};
export type Example = keyof typeof examples;
export const keys = Object.keys(examples) as Example[];

export default defineRegister({
  locale: "en",
  levels: [
    {
      id: "plain",
      label: "Not so technical",
      description: "Explain what happened in everyday words.",
      style: ["Give one practical next step. Leave out error codes."],
    },
    {
      id: "technical",
      label: "Some technical detail",
      description: "Help the reader diagnose the problem.",
      style: ["Include relevant limits, names and settings."],
    },
    {
      id: "engineer",
      label: "Very technical",
      description: "Give an engineer the details needed to reproduce the issue.",
      style: ["Include exact identifiers, protocol details and error codes when available."],
      identifiers: true,
    },
  ],
  kinds: {},
  terms: {},
  messages: {
    upload: {
      text: {
        plain: "Your photo is too big to upload. Save a smaller copy under 5 MB and try again.",
        technical:
          "The photo is 8 MB. The upload limit is 5 MB. Lower the JPEG quality until the file is under 5 MB, then upload it again.",
        engineer:
          "POST /photos returned HTTP 413 (Content Too Large). The JPEG was 8,000,000 bytes. Re-encode it below 5,000,000 bytes and retry the request.",
      },
    },
    login: {
      text: {
        plain:
          "Your sign-in link expired, so you’re still signed out. Request a new link and open it within 15 minutes.",
        technical:
          "The sign-in link was 18 minutes old when you opened it. Links expire after 15 minutes. Request a new one and use the latest email to sign in.",
        engineer:
          "GET /auth/verify returned HTTP 401 (token_expired). The token was 1,080 seconds old and its lifetime is 900 seconds. Request a fresh link and redeem it before expiry.",
      },
    },
    explain: {
      text: {
        plain:
          "Someone wrote three versions of this paragraph. Choose a level and j11n picks the matching version. If a version is missing, it looks for a simpler one.",
        technical:
          "j11n chooses wording by technical level, much like a translation library chooses text by language. All three versions share the key “explain”. If the middle version is missing, you get the simplest one.",
        engineer:
          'In TypeScript, register.at("engineer").t("explain") resolves this message. If the engineer template is missing, j11n checks technical, then plain. The same voice generates a system prompt with prompt().',
      },
    },
  },
});
