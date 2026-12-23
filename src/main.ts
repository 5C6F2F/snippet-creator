import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/biz-udgothic/400.css";
import "./styles/main.css";
import { canCopy, countEscapes, createSnippet, snippetToText, type SnippetInput } from "./domain/snippet";
import { requireElement } from "./view/dom";
import { createOutputView } from "./view/output";
import { linkVerticalScroll } from "./view/scroll";

const COPIED_LABEL_MS = 2000;

const form = requireElement("form", HTMLFormElement);
const nameField = requireElement("name", HTMLInputElement);
const prefixField = requireElement("prefix", HTMLInputElement);
const descriptionField = requireElement("description", HTMLInputElement);
const codeField = requireElement("code", HTMLTextAreaElement);
const copyButton = requireElement("copy", HTMLButtonElement);
const note = requireElement("note", HTMLParagraphElement);
const announcement = requireElement("announcement", HTMLParagraphElement);
const output = createOutputView();
const alignOutput = linkVerticalScroll(codeField, output.body);

const readInput = (): SnippetInput => ({
  name: nameField.value,
  prefix: prefixField.value,
  description: descriptionField.value,
  code: codeField.value,
});

const createNote = (ready: boolean, escapes: number): readonly (Node | string)[] => {
  if (!ready) {
    return ["名前かプレフィックスと、コードを入力するとコピーできます"];
  }
  if (escapes === 0) {
    return [];
  }
  const sample = document.createElement("mark");
  sample.textContent = "黄色";
  return [sample, `は \\ を足した箇所です（${escapes}\u00a0か所）`];
};

const resetCopyLabel = (): void => {
  copyButton.textContent = "コピー";
};

// 続けてコピーしたとき、前のタイマーが新しい表示を消さないように覚えておく
let resetTimer: number | undefined;

const showCopied = (): void => {
  window.clearTimeout(resetTimer);
  copyButton.textContent = "コピーしました";
  resetTimer = window.setTimeout(resetCopyLabel, COPIED_LABEL_MS);
};

const update = (): void => {
  const input = readInput();
  const snippet = createSnippet(input);
  const ready = canCopy(input);
  output.render(snippet, ready);
  alignOutput();
  note.replaceChildren(...createNote(ready, countEscapes(snippet)));
  announcement.textContent = "";
  copyButton.disabled = !ready;
  resetCopyLabel();
};

const copy = async (): Promise<void> => {
  const text = snippetToText(createSnippet(readInput()));
  try {
    await navigator.clipboard.writeText(text);
  } catch (error) {
    // 権限がないときや HTTPS でないときは、手でコピーできるようにする
    console.error("クリップボードに書き込めませんでした", error);
    output.selectAll();
    const message = "コピーできませんでした。選択した出力をキーボードでコピーしてください";
    note.textContent = message;
    announcement.textContent = message;
    return;
  }
  showCopied();
  announcement.textContent = "コピーしました";
};

form.addEventListener("input", update);
form.addEventListener("submit", (event) => event.preventDefault());
copyButton.addEventListener("click", () => void copy());
// 戻る操作などでブラウザが入力を復元したときも、出力を合わせる
window.addEventListener("pageshow", update);
update();
