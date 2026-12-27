import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { createRegister } from "@db-lyon/j11n";
import { createReact } from "@db-lyon/j11n/react";
import definition, { examples, keys, type Example } from "./explain.ts";
import { Illustration } from "./illustration.tsx";

const register = createRegister(definition);
const { RegisterProvider, useVoice, useLevelPicker } = createReact(register);
type Level = (typeof definition.levels)[number]["id"];

function Preview({ onChange }: { onChange: (id: Level) => void }) {
  const [example, select] = useState<Example>("upload");
  const voice = useVoice();
  const { levels, inputProps } = useLevelPicker({
    value: voice.level,
    onChange,
    sample: (v) => v.t(example),
  });
  const active = levels[inputProps.value]!;
  return (
    <main>
      <header>
        <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
          <rect width="34" height="34" rx="10" fill="#5342df" />
          <path d="M8 12h18M8 22h18" stroke="white" strokeWidth="2" strokeLinecap="round" />
          <g fill="#ffdb71" stroke="#5342df" strokeWidth="1.6">
            <circle cx="14" cy="12" r="4.4" />
            <circle cx="21" cy="22" r="4.4" />
          </g>
        </svg>
        <strong>j11n</strong>
        <span>i18n for jargon</span>
        <a href="https://github.com/db-lyon/j11n">GitHub ↗</a>
      </header>
      <h1>How technical should it sound?</h1>
      <p>j11n lets you write one message at different levels of detail. Try the slider.</p>
      <section>
        <div role="group" aria-label="Example">
          {keys.map((key) => (
            <button key={key} aria-pressed={key === example} onClick={() => select(key)}>
              {examples[key]}
            </button>
          ))}
        </div>
        <article>
          <Illustration example={example} />
          <div className="variants">
            {levels.map((level) => (
              <span aria-hidden="true" key={level.id}>
                {level.sample}
              </span>
            ))}
            <blockquote aria-live="polite" aria-atomic="true">
              {active.sample}
            </blockquote>
          </div>
        </article>
        <div className="scale">
          <div className="track" aria-hidden="true">
            <div style={{ width: (100 * inputProps.value) / inputProps.max + "%" }} />
            {levels.map((l, i) => (
              <i className={i <= inputProps.value ? "filled" : ""} key={l.id} />
            ))}
          </div>
          <input aria-label="Technical level" {...inputProps} />
        </div>
        <div className="labels" aria-hidden="true">
          <span>{levels[0]!.label}</span>
          <span>{levels.at(-1)!.label}</span>
        </div>
      </section>
      <details>
        <summary>View the system prompt</summary>
        <pre>{voice.prompt({ examples: [example] })}</pre>
      </details>
      <footer>
        <a href="./agent.md">Agent view ↗</a>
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
