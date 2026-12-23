export type SnippetInput = Readonly<{
  name: string;
  prefix: string;
  description: string;
  code: string;
}>;

/** 出力の一部分。escaped はスニペットの構文を避けるためにエスケープした箇所 */
export type Segment = Readonly<{ text: string; escaped: boolean }>;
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

const plain = (text: string): Segment => ({ text, escaped: false });

const isSpecial = (text: string): boolean => text === "$" || text === "\\";

/** JSON の文字列に入れる形にする。両端の引用符は付けない */
const toJsonContent = (text: string): string => JSON.stringify(text).slice(1, -1);

/**
 * コードの 1 行を body の要素にする。
 *
 * VS Code と Zed は本文の `\$` を `$`、`\\` を `\` として挿入する。`$` をそのまま書くと、
 * VS Code では `$t` がカーソルの移動先になり、Zed では `$(` で構文エラーになる。
 * `}` が特別なのはプレースホルダーの中だけなので、エスケープしない。
 */
const toBodyElement = (codeLine: string): Line => [
  plain('"'),
  ...codeLine
    .split(/([$\\])/)
    .filter((part) => part !== "")
    .map((part) =>
      isSpecial(part)
        ? { text: toJsonContent(`\\${part}`), escaped: true }
        : plain(toJsonContent(part)),
    ),
  plain('"'),
];

export const createSnippet = ({ name, prefix, description, code }: SnippetInput): Snippet => {
  const trimmedName = name.trim();
  const trimmedPrefix = prefix.trim();
  const trimmedDescription = description.trim();
  const codeLines = code.split(/\r\n|\r|\n/);
  const hasDescription = trimmedDescription !== "";

  return {
    name: [plain(`  ${JSON.stringify(trimmedName || trimmedPrefix)}: {`)],
    prefix: [plain(`    "prefix": ${JSON.stringify(trimmedPrefix || trimmedName)},`)],
    bodyOpen: [plain('    "body": [')],
    body: codeLines.map((line, index) => [
      plain("      "),
      ...toBodyElement(line),
      ...(index < codeLines.length - 1 ? [plain(",")] : []),
    ]),
    bodyClose: [plain(hasDescription ? "    ]," : "    ]")],
    description: hasDescription
      ? [plain(`    "description": ${JSON.stringify(trimmedDescription)}`)]
      : null,
    close: [plain("  },")],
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
  snippet.body.flat().filter(({ escaped }) => escaped).length;

export const canCopy = ({ name, prefix, code }: SnippetInput): boolean =>
  (name.trim() !== "" || prefix.trim() !== "") && code.trim() !== "";
