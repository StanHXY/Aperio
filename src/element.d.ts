declare module '*/element.js' {
  export function withText(raw: string, text: string): string;
  export function parse(raw: string): { title: string; text: string; code: string; kind: string | null; rel: Record<string, string> };
  export function parseBoard(raw: string): { title: string; route: [string, string][] };
}
