declare module '*/element.js' {
  export type Item = { id: string; src: string; from: number; to: number; twin: boolean };
  export type Element = { id: string; title: string; text: string; code: string; kind: string | null; rel: Record<string, string> };
  export function split(raw: string): { src: string; title: string; lead: string; items: Item[] };
  export function parse(raw: string): Element;
  export function withText(raw: string, text: string): string;
  export function withItem(raw: string, id: string, src: string | null): string | null;
  export function putBack(raw: string, src: string, before: string | undefined): string;
  export function slug(title: string): string;
}
