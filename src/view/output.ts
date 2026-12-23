import type { Line, Segment, Snippet } from "../domain/snippet";
import { requireElement } from "./dom";

const tagNames = { syntax: "span", content: null, escape: "mark" } as const;

const segmentToNode = ({ kind, text }: Segment): Node => {
  const tagName = tagNames[kind];
  if (tagName === null) {
    return document.createTextNode(text);
  }
  const element = document.createElement(tagName);
  element.textContent = text;
  return element;
};

const linesToNodes = (lines: readonly Line[]): readonly Node[] =>
  lines.flatMap((line, index) => [
    ...(index > 0 ? [document.createTextNode("\n")] : []),
    ...line.map(segmentToNode),
  ]);

export const createOutputView = () => {
  const pre = (id: string): HTMLPreElement => requireElement(id, HTMLPreElement);
  const root = requireElement("output", HTMLElement);
  const name = pre("out-name");
  const prefix = pre("out-prefix");
  const bodyOpen = pre("out-body-open");
  const body = pre("out-body");
  const bodyClose = pre("out-body-close");
  const description = pre("out-description");
  const close = pre("out-close");

  const render = (snippet: Snippet, ready: boolean): void => {
    root.classList.toggle("is-ready", ready);
    name.replaceChildren(...linesToNodes([snippet.name]));
    prefix.replaceChildren(...linesToNodes([snippet.prefix]));
    bodyOpen.replaceChildren(...linesToNodes([snippet.bodyOpen]));
    body.replaceChildren(...linesToNodes(snippet.body));
    bodyClose.replaceChildren(...linesToNodes([snippet.bodyClose]));
    description.replaceChildren(
      ...linesToNodes(snippet.description === null ? [] : [snippet.description]),
    );
    close.replaceChildren(...linesToNodes([snippet.close]));
  };

  const selectAll = (): void => {
    window.getSelection()?.selectAllChildren(root);
  };

  return { body, render, selectAll } as const;
};
