import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkMath from "remark-math";
import type { Root, RootContent } from "mdast";

const parser = unified().use(remarkParse).use(remarkMath);
export function parseNotes(source: string) {
  return parser.parse(source);
}

// Preserve the original source for everything except prose. Protected
// tokens never enter the translation engine, even when rendering is disabled.
type Token = { raw: string; prose: boolean };
function tokenize(source: string) {
  const tokens: Token[] = [];
  let cursor = 0;
  function visit(node: Root | RootContent) {
    if (node.type === "text" && node.position) {
      const start = node.position.start.offset!;
      const end = node.position.end.offset!;
      tokens.push({ raw: source.slice(cursor, start), prose: false });
      for (const line of source.slice(start, end).split(/(\r?\n)/)) {
        tokens.push({ raw: line, prose: Boolean(line.trim()) });
      }
      cursor = end;
    } else if ("children" in node && node.type !== "link") {
      node.children.forEach(visit);
    }
  }
  visit(parseNotes(source));
  tokens.push({ raw: source.slice(cursor), prose: false });
  return tokens;
}

interface LocalTranslator {
  translate(text: string, options: { signal: AbortSignal }): Promise<string>;
  destroy(): void;
}
interface TranslationAPI {
  create(options: {
    sourceLanguage: string;
    targetLanguage: string;
    signal: AbortSignal;
  }): Promise<LocalTranslator>;
}

export async function translateNotes(
  source: string,
  signal: AbortSignal,
  progress: (value: string) => void,
) {
  const api = (window as Window & { Translator?: TranslationAPI }).Translator;
  if (!api)
    throw new Error(
      "This browser has no on-device Hindi translator. Try desktop Chrome or edit the output manually.",
    );
  const tokens = tokenize(source);
  const parts = tokens.filter((t) => t.prose && /[a-z]/i.test(t.raw));
  if (!parts.length) throw new Error("No English prose found to translate.");
  progress(
    "Preparing Hindi translation. Your browser may download a language pack…",
  );
  const translator = await api.create({
    sourceLanguage: "en",
    targetLanguage: "hi",
    signal,
  });
  try {
    let done = 0;
    for (const part of parts) {
      signal.throwIfAborted();
      progress("Translating " + ++done + " of " + parts.length);
      const translated = await translator.translate(part.raw.trim(), {
        signal,
      });
      if (!translated.trim())
        throw new Error("The translator returned an empty result.");
      part.raw = part.raw.replace(part.raw.trim(), () => translated.trim());
    }
    return tokens.map((t) => t.raw).join("");
  } finally {
    translator.destroy();
  }
}

// Extract representative sentences locally, preserving their reading order.
export function summarize(source: string) {
  const prose = tokenize(source)
    .map((t) => (t.prose ? t.raw : " "))
    .join("");
  const sentences = prose
    .split(/(?<=[.!?।])\s+/u)
    .map((s) => s.trim())
    .filter(Boolean);
  const words = (s: string) =>
    s.toLowerCase().match(/[\p{L}\p{M}]{4,}/gu) ?? [];
  const frequency = new Map<string, number>();
  for (const word of words(prose))
    frequency.set(word, (frequency.get(word) ?? 0) + 1);
  const ranked = sentences.map((sentence, index) => {
    const terms = words(sentence);
    const score =
      terms.reduce((n, w) => n + (frequency.get(w) ?? 0), 0) /
      Math.sqrt(terms.length || 1);
    return { sentence, index, score };
  });
  const result = ranked
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.min(3, Math.ceil(sentences.length / 3)))
    .sort((a, b) => a.index - b.index)
    .map((s) => s.sentence)
    .join(" ");
  return result.length > 460
    ? result.slice(0, 457).replace(/\s+\S*$/, "") + "…"
    : result;
}
