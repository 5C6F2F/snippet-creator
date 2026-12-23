import { readdirSync, readFileSync } from "node:fs";
import { parse, type ParseError } from "jsonc-parser";
import { Placeholder, SnippetParser, Variable, type Marker } from "./vendor/snippetParser";

export type SnippetDefinition = Readonly<{
  prefix: string;
  body: readonly string[];
  description?: string;
}>;

const fixtureDir = new URL("./fixtures/", import.meta.url);

/** エディタと同じく、コメントと末尾のカンマを許して読む */
export const parseSnippetFile = (source: string): Readonly<Record<string, SnippetDefinition>> => {
  const errors: ParseError[] = [];
  const data: unknown = parse(source, errors, { allowTrailingComma: true });
  if (errors.length > 0 || typeof data !== "object" || data === null) {
    throw new Error(`スニペットファイルを読めません: ${JSON.stringify(errors)}`);
  }
  return data as Readonly<Record<string, SnippetDefinition>>;
};

export const loadFixtures = (): readonly (readonly [string, SnippetDefinition])[] =>
  readdirSync(fixtureDir)
    .filter((file) => file.endsWith(".code-snippets"))
    .flatMap((file) => Object.entries(parseSnippetFile(readFileSync(new URL(file, fixtureDir), "utf8"))));

export type Expansion = Readonly<{ text: string; dynamicParts: number }>;

/** VS Code 本体のパーサーで展開する。dynamicParts はカーソルの移動先と変数の数 */
export const expandInVsCode = (body: readonly string[]): Expansion => {
  const snippet = new SnippetParser().parse(body.join("\n"));
  const countDynamic = (markers: readonly Marker[]): number =>
    markers.reduce(
      (total, marker) =>
        total +
        (marker instanceof Placeholder || marker instanceof Variable ? 1 : 0) +
        countDynamic(marker.children),
      0,
    );
  return { text: snippet.toString(), dynamicParts: countDynamic(snippet.children) };
};
