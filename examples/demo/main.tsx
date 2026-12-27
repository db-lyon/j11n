import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { createRegister } from "j11n";
import { createReact } from "j11n/react";
import definition from "./register.ts";

const register = createRegister(definition, { timeZone: "UTC" });
const { RegisterProvider, useVoice, useLevelPicker } = createReact(register);
type Level = (typeof definition.levels)[number]["id"];
import { vars } from "./sample.ts";
function Preview({ onChange }: { onChange: (id: Level) => void }) {
  const voice = useVoice();
  const { levels, inputProps } = useLevelPicker({
    value: voice.level,
    onChange,
    sample: (v) => v.t("load.failed", vars),
  });
  const active = levels[inputProps.value]!;
  return (
    <main>
      <header>
        <svg aria-hidden="true" width="34" height="34" viewBox="0 0 34 34">
          <rect width="34" height="34" rx="10" fill="currentColor" />
          <path
            d="M8 17h3l2-6 4 13 4-16 2 9h3"
            fill="none"
            stroke="white"
            strokeWidth="2.3"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </svg>
        <strong>j11n</strong>
        <span>i18n for jargon</span>
      </header>
      <section>
        <h1>
          <label htmlFor="level">Technical level</label>
        </h1>
        <p>Your choice changes the wording in chat. You keep the same access and controls.</p>
        <div className="scale">
          <input
            id="level"
            {...inputProps}
            style={{
              backgroundImage:
                "linear-gradient(to right, #3949db " +
                (inputProps.value / 3) * 100 +
                "%, #d5d9eb 0)",
            }}
          />
          <div className="labels" aria-hidden="true">
            {levels.map((l) => (
              <span key={l.id} className={l === active ? "selected" : ""}>
                {l.label}
              </span>
            ))}
          </div>
        </div>
        <article aria-live="polite" aria-atomic="true">
          <h2>{active.label}</h2>
          <p>{active.description}</p>
          <blockquote>{active.sample}</blockquote>
        </article>
      </section>
      <aside>
        <h2>System prompt</h2>
        <pre>{voice.prompt({ examples: ["load.failed"] })}</pre>
      </aside>
      <footer>
        <a href="./agent.md">Agent view and other levels</a>
      </footer>
    </main>
  );
}
function App() {
  const [level, setLevel] = useState<Level>("plain");
  return (
    <RegisterProvider level={level}>
      <Preview onChange={setLevel} />
    </RegisterProvider>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
