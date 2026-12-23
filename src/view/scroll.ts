const follow = (from: HTMLElement, to: HTMLElement) => (): void => {
  // 端数の丸めで互いに動かし合わないよう、1px までの差は無視する
  if (Math.abs(to.scrollTop - from.scrollTop) > 1) {
    to.scrollTop = from.scrollTop;
  }
};

/** コードの行と body の行が横にそろうよう、縦のスクロールをそろえる。戻り値は a に b を合わせる関数 */
export const linkVerticalScroll = (a: HTMLElement, b: HTMLElement): (() => void) => {
  const alignToA = follow(a, b);
  a.addEventListener("scroll", alignToA, { passive: true });
  b.addEventListener("scroll", follow(b, a), { passive: true });
  return alignToA;
};
