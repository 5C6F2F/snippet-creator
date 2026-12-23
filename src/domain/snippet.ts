export type SnippetInput = Readonly<{
  name: string;
  prefix: string;
  description: string;
  code: string;
}>;

/**
 * syntax: JSON の引用符、括弧、キー
 * content: 入力した文字（JSON のエスケープを含む）
 * escape: エディタに構文と解釈されないよう `\` を足した `$` と `\`
 */
export type SegmentKind = "syntax" | "content" | "escape";
export type Segment = Readonly<{ kind: SegmentKind; text: string }>;
export type Line = readonly Segment[];

/** 入力欄と同じ並びの出力。description は省いたとき null */
export type Snippet = Readonly<{
  name: Line;
  prefix: Line;
  bodyOpen: Line;
  body: readonly Line[];
  bodyClose: Line;
  description: Line | null;
  close: Line;
}>;

const syntax = (text: string): Segment => ({ kind: "syntax", text });

const isSpecial = (text: string): boolean => text === "$" || text === "\\";

/** JSON の文字列に入れる形にする。両端の引用符は付けない */
const toJsonContent = (text: string): string => JSON.stringify(text).slice(1, -1);

const toJsonString = (text: string): Line => [
  syntax('"'),
  { kind: "content", text: toJsonContent(text) },
  syntax('"'),
];

/**
 * コードの 1 行を body の要素にする。
 *
 * VS Code と Zed は本文の `\$` を `$`、`\\` を `\` として挿入する。`$` をそのまま書くと、
 * VS Code では `$t` がカーソルの移動先になり、Zed では `$(` で構文エラーになる。
 * `}` が特別なのはプレースホルダーの中だけなので、エスケープしない。
 */
const toBodyElement = (codeLine: string): Line => [
  syntax('"'),
  ...codeLine
    .split(/([$\\])/)
    .filter((part) => part !== "")
    .map(
      (part): Segment =>
        isSpecial(part)
          ? { kind: "escape", text: toJsonContent(`\\${part}`) }
          : { kind: "content", text: toJsonContent(part) },
    ),
  syntax('"'),
];

export const createSnippet = ({ name, prefix, description, code }: SnippetInput): Snippet => {
  const trimmedName = name.trim();
  const trimmedPrefix = prefix.trim();
  const trimmedDescription = description.trim();
  const codeLines = code.split(/\r\n|\r|\n/);
  const hasDescription = trimmedDescription !== "";

  return {
    name: [syntax("  "), ...toJsonString(trimmedName || trimmedPrefix), syntax(": {")],
    prefix: [
      syntax('    "prefix": '),
      ...toJsonString(trimmedPrefix || trimmedName),
      syntax(","),
    ],
    bodyOpen: [syntax('    "body": [')],
    body: codeLines.map((line, index) => [
      syntax("      "),
      ...toBodyElement(line),
      ...(index < codeLines.length - 1 ? [syntax(",")] : []),
    ]),
    bodyClose: [syntax(hasDescription ? "    ]," : "    ]")],
    description: hasDescription
      ? [syntax('    "description": '), ...toJsonString(trimmedDescription)]
      : null,
    close: [syntax("  },")],
  };
};

const toLines = (snippet: Snippet): readonly Line[] => [
  snippet.name,
  snippet.prefix,
  snippet.bodyOpen,
  ...snippet.body,
  snippet.bodyClose,
  ...(snippet.description === null ? [] : [snippet.description]),
  snippet.close,
];

export const lineToText = (line: Line): string => line.map(({ text }) => text).join("");

export const snippetToText = (snippet: Snippet): string =>
  toLines(snippet).map(lineToText).join("\n");

export const countEscapes = (snippet: Snippet): number =>
  snippet.body.flat().filter(({ kind }) => kind === "escape").length;

export const canCopy = ({ name, prefix, code }: SnippetInput): boolean =>
  (name.trim() !== "" || prefix.trim() !== "") && code.trim() !== "";
