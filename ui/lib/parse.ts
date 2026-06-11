// Parsers puros (sem Node) que transformam texto colado em memórias.
// Usados pelo painel de import e pela API route.

import type { ContextKind } from "./shared";

export type ImportFormat = "markdown" | "chat" | "json";

export interface ParsedItem {
  title?: string;
  value: string;
  kind: ContextKind;
}

function guessKind(text: string): ContextKind {
  const t = text.toLowerCase();
  if (/\b(decid|decis|resolv|vamos de|escolh)/.test(t)) return "decision";
  if (/\b(descob|achei|finding|pesquis|conclu|aprend)/.test(t)) return "finding";
  if (/(\[ ?\]|\btodo\b|\btarefa\b|\bimplementar\b|\bfazer\b|\bcriar\b)/.test(t))
    return "task";
  if (/\b(prefiro|gosto|sempre uso|padrão|prefer)/.test(t)) return "preference";
  if (/\b(é |são |fato|funciona|status|estado)/.test(t)) return "fact";
  return "note";
}

function shorten(s: string, n = 70): string {
  const clean = s.replace(/\s+/g, " ").trim();
  return clean.length > n ? clean.slice(0, n - 1) + "…" : clean;
}

/** Markdown / CLAUDE.md: headings viram seções, bullets viram memórias. */
function parseMarkdown(text: string): ParsedItem[] {
  const items: ParsedItem[] = [];
  const lines = text.split(/\r?\n/);
  let currentHeading = "";
  let buffer: string[] = [];

  const flush = () => {
    const body = buffer.join(" ").replace(/\s+/g, " ").trim();
    buffer = [];
    if (body.length < 4) return;
    items.push({
      title: currentHeading || shorten(body),
      value: body,
      kind: guessKind(`${currentHeading} ${body}`),
    });
  };

  for (const raw of lines) {
    const line = raw.trim();
    const heading = line.match(/^#{1,4}\s+(.*)$/);
    const bullet = line.match(/^[-*]\s+(.*)$/);
    if (heading) {
      flush();
      currentHeading = heading[1].replace(/[#*`]/g, "").trim();
    } else if (bullet) {
      const b = bullet[1].replace(/`/g, "").trim();
      if (b.length >= 4) {
        items.push({
          title: shorten(b),
          value: b,
          kind: guessKind(`${currentHeading} ${b}`),
        });
      }
    } else if (line === "") {
      flush();
    } else {
      buffer.push(line);
    }
  }
  flush();
  return items;
}

/** Transcript de chat: cada turno substancial vira uma memória. */
function parseChat(text: string): ParsedItem[] {
  const blocks = text
    .split(/\r?\n(?=(?:user|assistant|você|voce|claude|eu|tu)\s*[:>-])/i)
    .flatMap((b) => b.split(/\n{2,}/));
  const items: ParsedItem[] = [];
  for (const block of blocks) {
    const body = block
      .replace(/^(user|assistant|você|voce|claude|eu|tu)\s*[:>-]\s*/i, "")
      .replace(/\s+/g, " ")
      .trim();
    if (body.length < 12) continue;
    items.push({ title: shorten(body), value: body, kind: guessKind(body) });
  }
  return items;
}

/** JSON exportado de outro cofre: {entries:[...]} ou array de itens. */
function parseJson(text: string): ParsedItem[] {
  const data = JSON.parse(text);
  const arr: unknown[] = Array.isArray(data)
    ? data
    : Array.isArray(data?.entries)
      ? data.entries
      : [];
  return arr
    .map((raw): ParsedItem | null => {
      const o = raw as Record<string, unknown>;
      const value = typeof o.value === "string" ? o.value : "";
      if (!value) return null;
      return {
        title: typeof o.title === "string" ? o.title : undefined,
        value,
        kind: (typeof o.kind === "string"
          ? o.kind
          : guessKind(value)) as ContextKind,
      };
    })
    .filter((x): x is ParsedItem => x !== null);
}

export function parseImport(text: string, format: ImportFormat): ParsedItem[] {
  if (!text.trim()) return [];
  if (format === "json") return parseJson(text);
  if (format === "chat") return parseChat(text);
  return parseMarkdown(text);
}
