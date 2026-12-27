"use client";
import {
  createContext,
  useContext,
  useMemo,
  useState,
  Fragment,
  type ReactNode,
  type ChangeEvent,
} from "react";
import type { Levels, Ids, Voice, Register, Translation, VarsOf, Part } from "./types.js";

type ContextValue<L extends Levels, K extends string, T, M> = {
  register: Register<L, K, T, M>;
  voice: Voice<L, K, T, M>;
  translation?: Translation;
  visible: boolean;
};
const Context = createContext<unknown>(null);
function useCurrent<L extends Levels, K extends string, T, M>() {
  const value = useContext(Context);
  if (!value) throw new Error("useVoice requires a RegisterProvider");
  return value as ContextValue<L, K, T, M>;
}
type Props<L extends Levels, K extends string, T, M> = {
  register: Register<L, K, T, M>;
  level: NoInfer<Ids<L>>;
  translation?: Translation;
  children?: ReactNode;
};
export function RegisterProvider<L extends Levels, K extends string, T, M>({
  register,
  level,
  translation,
  children,
}: Props<L, K, T, M>) {
  const value = useMemo(() => {
    const voice = register.at(level, translation);
    return {
      voice,
      translation,
      register,
      visible: !!register.definition.levels.find((l) => l.id === voice.level)?.identifiers,
    };
  }, [register, level, translation]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
type UnboundVoice = Omit<Voice<Levels, string, Record<string, unknown>, unknown>, "t" | "parts"> & {
  t(key: string, vars?: Record<string, unknown>): string;
  parts(key: string, vars?: Record<string, unknown>): readonly Part[];
};
export function useVoice(): UnboundVoice {
  return useCurrent<Levels, string, Record<string, unknown>, unknown>().voice as UnboundVoice;
}
type TermPart = Extract<Part, { type: "term" }>;
function Reveal({ part }: { part: TermPart }) {
  const [open, set] = useState(false);
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={() => set(true)}
      onFocus={() => set(true)}
      onBlur={() => set(false)}
      onMouseEnter={() => set(true)}
      onMouseLeave={(e) => {
        if (!e.currentTarget.matches(":focus")) set(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") set(false);
      }}
    >
      {part.value}
      {open && <span> ({part.ids.join(", ")})</span>}
    </button>
  );
}
type MessageProps<K extends string, T, M> = {
  [P in keyof M & string]: { id: P; renderTerm?: (part: TermPart) => ReactNode } & (keyof VarsOf<
    M[P],
    K,
    T
  > extends never
    ? { vars?: never }
    : { vars: VarsOf<M[P], K, T> });
}[keyof M & string];

export function createReact<L extends Levels, K extends string, T, M>(base: Register<L, K, T, M>) {
  type V = Voice<L, K, T, M>;
  function Provider(
    props: Omit<Props<L, K, T, M>, "register"> & { register?: Register<L, K, T, M> },
  ) {
    return <RegisterProvider {...props} register={props.register ?? base} />;
  }
  function useVoice(): V {
    return useCurrent<L, K, T, M>().voice;
  }
  function Message({ id, vars, renderTerm }: MessageProps<K, T, M>) {
    const { voice, visible } = useCurrent<L, K, T, M>();
    const render = voice.parts as (id: string, vars: unknown) => readonly Part[];
    return (
      <>
        {render(id, vars).map((p, i) => (
          <Fragment key={i}>
            {p.type === "text" ? (
              p.value
            ) : renderTerm ? (
              renderTerm(p)
            ) : visible ? (
              p.value
            ) : (
              <Reveal key={JSON.stringify(p.ids)} part={p} />
            )}
          </Fragment>
        ))}
      </>
    );
  }
  function useLevelPicker({
    value,
    onChange,
    sample,
  }: {
    value: Ids<L>;
    onChange: (id: Ids<L>) => void;
    sample: (voice: V) => string;
  }) {
    const { register, translation } = useCurrent<L, K, T, M>();
    const levels = register.definition.levels.map((l) => ({
      id: l.id as Ids<L>,
      label: translation?.source("levels." + l.id + ".label") || l.label,
      description: translation?.source("levels." + l.id + ".description") || l.description,
      sample: sample(register.at(l.id, translation)),
    }));
    const index = Math.max(
      0,
      levels.findIndex((l) => l.id === value),
    );
    const inputProps = {
      type: "range",
      min: 0,
      max: levels.length - 1,
      step: 1,
      value: index,
      "aria-valuetext": levels[index]!.label,
      onChange: (e: ChangeEvent<HTMLInputElement>) =>
        onChange(levels[e.currentTarget.valueAsNumber]!.id),
    };
    return { levels, inputProps };
  }
  return { RegisterProvider: Provider, useVoice, useLevelPicker, Message };
}
