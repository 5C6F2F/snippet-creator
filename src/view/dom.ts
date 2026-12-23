/** index.html にあるはずの要素を取り出す。なければ、どの要素が足りないかを知らせる */
export const requireElement = <T extends HTMLElement>(
  id: string,
  constructor: abstract new () => T,
): T => {
  const element = document.getElementById(id);
  if (!(element instanceof constructor)) {
    throw new Error(`index.html に #${id}（${constructor.name}）がありません`);
  }
  return element;
};
