import { describe, expect, it } from "vitest";
import {
  canCopy,
  countEscapes,
  createSnippet,
  snippetToText,
  type SnippetInput,
} from "../src/domain/snippet";
import { expandInVsCode, loadFixtures, parseSnippetFile, type SnippetDefinition } from "./editors";

const input = (overrides: Partial<SnippetInput>): SnippetInput => ({
  name: "name",
  prefix: "prefix",
  description: "",
  code: "code",
  ...overrides,
});

/** 出力を既存のスニペットファイルに貼った状態を作り、エディタと同じ読み方をする */
const readBack = (snippetInput: SnippetInput): readonly [string, SnippetDefinition] => {
  const text = snippetToText(createSnippet(snippetInput));
  const entries = Object.entries(parseSnippetFile(`{\n${text}\n}\n`));
  const [entry] = entries;
  if (entry === undefined || entries.length !== 1) {
    throw new Error(`定義が 1 つではありません: ${text}`);
  }
  return entry;
};

const fixtures = loadFixtures();

describe("AtCoder のスニペット", () => {
  it("28 個を読み込めている", () => {
    expect(fixtures).toHaveLength(28);
  });

  it.each(fixtures)("%s を元のコードから作り直せる", (name, original) => {
    const code = expandInVsCode(original.body).text;
    const [actualName, actual] = readBack({
      name,
      prefix: original.prefix,
      description: original.description ?? "",
      code,
    });

    // 既存の定義でエスケープが漏れているのは IntervalSet の `$(` だけ
    const expected = {
      ...original,
      body: original.body.map((line) => line.replace(/(?<!\\)\$\(/g, "\\$(")),
    };
    expect(actualName).toBe(name);
    expect(actual).toEqual(expected);
    expect(expandInVsCode(actual.body)).toEqual({ text: code, dynamicParts: 0 });
  });

  it("元の定義と本文が変わるのは IntervalSet だけ", () => {
    const changed = fixtures
      .filter(([, { body }]) => readBack(input({ code: expandInVsCode(body).text }))[1].body.join("\n") !== body.join("\n"))
      .map(([name]) => name);
    expect(changed).toEqual(["IntervalSet"]);
  });
});

describe("本文のエスケープ", () => {
  it("マクロの $t を \\\\$t にする", () => {
    expect(snippetToText(createSnippet(input({ code: "impl IntervalKey for $t {" })))).toContain(
      String.raw`"impl IntervalKey for \\$t {"`,
    );
  });

  it.each([
    ["マクロの繰り返し", "($($t:ty),*) => { $( <$t>::MIN )* }"],
    ["プレースホルダーの形", "${1:x} $0 $1 ${2|a,b|}"],
    ["既定の変数の形", "$UUID ${TM_FILENAME} $CLIPBOARD"],
    ["変換の形", "${TM_FILENAME/(.*)/${1:/upcase}/}"],
    ["二重のバックスラッシュ", String.raw`Regex::new("\\d+\\.\\d+")`],
    ["エスケープ済みに見えるコード", String.raw`\$t \\$t \} \\`],
    ["行末のバックスラッシュ", "#define A \\\n  b\\"],
    ["改行の表記", String.raw`println!("a\tb\n");`],
    ["引用符", `'"' "\\"" \`x\``],
    ["タブの字下げ", "if x {\n\treturn;\n}"],
    ["制御文字", "a\u0000b\u001bc\u007f"],
    ["日本語と絵文字", "// 区間 [l, r) 𠮷 🦀"],
    ["閉じ波括弧だけの行", "}\n}}\n};"],
    ["前後の空行", "\n\n  a\n\n"],
    ["ドル記号だけ", "$"],
    ["ドル記号の連続", "$$ $$$1 $\\$"],
  ])("%s がそのまま挿入される", (_, code) => {
    const [, { body }] = readBack(input({ code }));
    expect(expandInVsCode(body)).toEqual({ text: code, dynamicParts: 0 });
  });

  it("コードの 1 行が body の 1 要素になり、字下げと末尾の改行を残す", () => {
    expect(readBack(input({ code: "    a\n\n    b\n" }))[1].body).toEqual(["    a", "", "    b", ""]);
  });

  it("CRLF と CR を改行として扱う", () => {
    expect(readBack(input({ code: "a\r\nb\rc" }))[1].body).toEqual(["a", "b", "c"]);
  });
});

describe("名前、プレフィックス、説明", () => {
  it("$ と \\ はスニペットの構文ではないので JSON のエスケープだけにする", () => {
    const [name, { prefix, description }] = readBack(
      input({ name: 'a"$b\\', prefix: "$p\\", description: "O(N) $x \\ \"y\"" }),
    );
    expect({ name, prefix, description }).toEqual({
      name: 'a"$b\\',
      prefix: "$p\\",
      description: 'O(N) $x \\ "y"',
    });
  });

  it("片方が空なら、もう片方を使う", () => {
    expect(readBack(input({ name: "", prefix: "bfs" }))[0]).toBe("bfs");
    expect(readBack(input({ name: "bfs", prefix: " " }))[1].prefix).toBe("bfs");
  });

  it("説明が空ならキーを省く", () => {
    expect(readBack(input({ description: "  " }))[1]).not.toHaveProperty("description");
  });
});

describe("出力の形", () => {
  it("既存のファイルと同じ字下げと順番で、末尾にカンマを付ける", () => {
    expect(
      snippetToText(
        createSnippet({ name: "bfs", prefix: "b", description: "幅優先探索", code: "a\n$b" }),
      ),
    ).toBe(
      [
        '  "bfs": {',
        '    "prefix": "b",',
        '    "body": [',
        '      "a",',
        String.raw`      "\\$b"`,
        "    ],",
        '    "description": "幅優先探索"',
        "  },",
      ].join("\n"),
    );
  });

  it("変換で足したエスケープの数を数える", () => {
    expect(countEscapes(createSnippet(input({ code: 'a $t\n"\\n" $' })))).toBe(3);
    expect(countEscapes(createSnippet(input({ name: "$", code: '"a"' })))).toBe(0);
  });
});

describe("コピーできる条件", () => {
  it.each([
    [{ name: "a", prefix: "", code: "x" }, true],
    [{ name: "", prefix: "a", code: "x" }, true],
    [{ name: "", prefix: " ", code: "x" }, false],
    [{ name: "a", prefix: "a", code: "" }, false],
    [{ name: "a", prefix: "a", code: " \n" }, false],
  ])("%o は %s", (overrides, expected) => {
    expect(canCopy(input(overrides))).toBe(expected);
  });
});
