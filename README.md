# スニペット作成ツール

コードを VS Code と Zed のスニペット（JSON）に変換する Web ページです。Cloudflare Workers で静的ファイルとして配信します。入力した内容はブラウザの中だけで処理し、どこにも送りません。

公開先: https://5c6f2f.com/tools/snippet-creator/

## 使い方

1. 名前、プレフィックス、説明、コードを入力します。右側の出力は入力に合わせて変わります。
2. 「コピー」を押します。
3. スニペットファイルの一番外側の `{ }` の中に貼り付けます。

| エディタ | ファイル |
| --- | --- |
| VS Code（プロジェクト） | `.vscode/好きな名前.code-snippets` |
| VS Code（ユーザー） | コマンドパレットの「スニペットの構成」で開くファイル |
| Zed | `~/.config/zed/snippets/rust.json` のような言語名のファイル。全言語で使うなら `snippets.json` |

名前とプレフィックスは、片方が空ならもう片方の値を使います。説明が空なら `description` を省きます。

## 変換の決まり

- 本文の `$` を `\\$` に、`\` を `\\\\` に変換します（JSON での表記）。変換した箇所は出力に黄色で表示します。
- `$` をそのまま書くと、VS Code では `$t` がカーソルの移動先になり、`$UUID` のような変数は値に置き換わります。Zed では `$(` が構文エラーになり、そのスニペットが読み込まれません。
- `\\` をそのまま書くと、どちらのエディタでも `\` が 1 つ減ります。
- `}` が特別な意味を持つのはプレースホルダーの中だけなので、変換しません。
- 行頭の字下げ、空行、末尾の改行は入力したまま残します。
- `$1` や `${1:x}` もコードの一部として扱います。カーソルの移動先を指定する機能はありません。

VS Code 1.151.1 と Zed 1.33.0 のソースコードをもとにしています。

## 開発

ホストに Node.js がなくても、`.devcontainer/` の開発コンテナで作業できます。

```sh
npm run dev        # 開発サーバー（http://localhost:5173/tools/snippet-creator/）
npm test           # Vitest
npm run typecheck  # tsc --noEmit
npm run build      # dist/ に出力
npm run preview    # ビルドして wrangler dev で確認（http://localhost:8787/tools/snippet-creator/）
```

テストでは、`tests/fixtures/` にある AtCoder 用のスニペット 28 個を元のコードに戻し、もう一度変換して同じ定義になるかを確かめます。出力は `tests/vendor/` に取り込んだ VS Code のパーサーで展開し、元のコードと一致するかも確かめます。

## デプロイ

1. `npx wrangler login` で Cloudflare にログインします。開発コンテナの中では `npx wrangler login --device` を実行し、表示された URL をホストのブラウザで開いて許可します。
2. `npm run deploy` を実行します。テストとビルドが通ったときだけアップロードします。

公開するパスは `vite.config.ts` の `base` と `wrangler.jsonc` の `assets.base_path` で決めています。パスを変えるときは、この 2 つと `wrangler.jsonc` の `routes`、`public/_headers`、`public/404.html` を直してください。

## 構成

```
src/domain/   変換の処理（DOM を使わない純粋な関数）
src/view/     出力の表示とスクロールの連動
src/styles/   CSS
tests/        変換のテスト
public/       _headers、404 ページ、フォントのライセンス表示
```

## 第三者のライセンス

- `tests/vendor/` の VS Code のソースコード: MIT License（`tests/vendor/LICENSE.vscode.txt`）
- フォント（JetBrains Mono、BIZ UDGothic）: SIL Open Font License 1.1（`public/third-party-notices.txt`）
