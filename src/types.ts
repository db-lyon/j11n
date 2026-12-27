export type LevelDef = {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  /** Writing rules, used in the LLM prompt. */
  readonly style: readonly string[];
  readonly identifiers?: boolean;
};
export type Levels = readonly LevelDef[];
export type Ids<L extends Levels> = L[number]["id"];
export type Low<L extends Levels> = L[0]["id"];
export type ByLevel<L extends Levels, V> = { readonly [P in Low<L>]: V } & {
  readonly [P in Exclude<Ids<L>, Low<L>>]?: V;
};

/** `other` may contain `#`, replaced by the count. */
export type TermForm = string | { readonly one: string; readonly other: string };
export type VarType = "string" | "number" | "date" | "term" | "terms";
export type VarSpec<L extends Levels> = VarType | { readonly type: VarType; readonly from: Ids<L> };

export type MessageDef<L extends Levels> = {
  readonly vars?: Readonly<Record<string, VarSpec<L>>>;
  readonly critical?: boolean;
  readonly note?: string;
  readonly text: ByLevel<L, string>;
};
export type TermDef<L extends Levels, K extends string> = {
  readonly kind: K;
  readonly text?: { readonly [P in Ids<L>]?: TermForm };
};
export type JargonDef<L extends Levels> = { readonly from: Ids<L>; readonly instead: string };

export interface Definition<L extends Levels, K extends string, T, M> {
  readonly locale: string;
  readonly levels: L;
  readonly kinds: Record<K, ByLevel<L, TermForm>>;
  readonly terms: T;
  readonly jargon?: Readonly<Record<string, JargonDef<L>>>;
  readonly messages: M;
}

export function defineRegister<
  const L extends readonly [LevelDef, ...LevelDef[]],
  K extends string,
  const T extends Record<string, TermDef<NoInfer<L>, NoInfer<K>>>,
  const M extends Record<string, MessageDef<NoInfer<L>>>,
>(d: {
  locale: string;
  levels: L;
  kinds: Record<K, ByLevel<NoInfer<L>, TermForm>>;
  terms: T;
  jargon?: Readonly<Record<string, JargonDef<NoInfer<L>>>>;
  messages: M;
}): Definition<L, K, T, M> {
  return d;
}

export type TermRef<K extends string, T> =
  (keyof T & string) | { readonly id: string; readonly kind: K };
export type TypeOf<S> = S extends { type: infer X } ? X : S;
export type ValueOf<S, K extends string, T> =
  TypeOf<S> extends "number"
    ? number
    : TypeOf<S> extends "date"
      ? Date | number
      : TypeOf<S> extends "term"
        ? TermRef<K, T>
        : TypeOf<S> extends "terms"
          ? readonly TermRef<K, T>[]
          : string;
export type VarsOf<Msg, K extends string, T> = Msg extends { readonly vars: infer V }
  ? { [P in keyof V]: ValueOf<V[P], K, T> }
  : {};
export type Args<V> = keyof V extends never ? [] : [vars: V];

export type Part =
  | { readonly type: "text"; readonly value: string }
  | {
      readonly type: "term";
      readonly value: string;
      readonly ids: readonly string[];
      readonly kind: string;
    };

export type Violation = {
  readonly type: "identifier" | "jargon";
  readonly match: string;
  readonly index: number;
  readonly suggestion: string;
};

/** A register bound to one level and locale. */
export interface Voice<L extends Levels, K extends string, T, M> {
  readonly level: Ids<L>;
  readonly locale: string;
  t<Key extends keyof M & string>(key: Key, ...args: Args<VarsOf<M[Key], K, T>>): string;
  parts<Key extends keyof M & string>(
    key: Key,
    ...args: Args<VarsOf<M[Key], K, T>>
  ): readonly Part[];
  term(ref: TermRef<K, T>): string;
  /** System prompt section for an LLM. */
  prompt(options?: { terms?: readonly TermRef<K, T>[]; examples?: readonly string[] }): string;
  /** Finds leaked identifiers and jargon in generated text. */
  check(text: string, options?: { terms?: readonly TermRef<K, T>[] }): readonly Violation[];
}

/** Returns the raw, unformatted ICU string for an id, or undefined if there is none. */
export type MessageSource = (id: string) => string | undefined;
export type Translation = { readonly locale: string; readonly source: MessageSource };

export interface Register<L extends Levels, K extends string, T, M> {
  readonly definition: Definition<L, K, T, M>;
  at(level: Ids<L>, translation?: Translation): Voice<L, K, T, M>;
  /** Returns a new register with runtime terms added. Never mutates. */
  withTerms(terms: Readonly<Record<string, TermDef<L, K>>>): Register<L, K, T, M>;
}

export type Options = {
  timeZone?: string;
  onIssue?: (issue: { code: string; message: string; key?: string }) => void;
};
export type Schema = Definition<
  Levels,
  string,
  Record<string, TermDef<Levels, string>>,
  Record<string, MessageDef<Levels>>
>;
