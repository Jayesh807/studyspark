"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTextDraft } from "@/hooks/use-text-draft";
import {
  Bold,
  Italic,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  CodeXml,
  Sigma,
  Clipboard,
  Trash2,
  Printer,
  FileText,
  PencilLine,
  Eye,
  ShieldCheck,
} from "lucide-react";
import { summarize, translateNotes } from "./document";
import { PaperBody } from "./paper";
import "@fontsource/noto-sans/latin-400.css";
import "@fontsource/noto-sans/latin-700.css";
import "@fontsource/jetbrains-mono/latin-400.css";
import "katex/dist/katex.min.css";
import "./editor.css";

const limit = 10000;

const blankDraft = { source: "", output: null as string | null, custom: null as string | null, hindi: false, summary: false, below: false };

function readNotes(raw: string): typeof blankDraft {
  if (!raw) return blankDraft;
  try {
    const data = JSON.parse(raw);
    if (typeof data?.source !== "string") return blankDraft;
    return {
      source: data.source.slice(0, limit),
      output: typeof data.output === "string" ? data.output : null,
      custom: typeof data.custom === "string" ? data.custom : null,
      hindi: data.hindi === true,
      summary: data.summary === true,
      below: data.below === true,
    };
  } catch {
    return blankDraft;
  }
}
const example = [
  "# Light and energy",
  "Light carries energy in small packets called **photons**. Each photon has energy $E = h\\nu$.",
  "## Key ideas",
  "- Higher frequency means more energy.\n- The speed of light is constant in a vacuum.",
  "### Photon energy",
  "$$E = \\frac{hc}{\\lambda}$$",
  "```python\ndef energy(h, frequency):\n    return h * frequency\n```",
  "**याद रखें** — आवृत्ति बढ़ने पर ऊर्जा बढ़ती है।",
].join("\n\n");
const tools = [
  [Heading1, "Heading 1", "# "],
  [Heading2, "Heading 2", "## "],
  [Heading3, "Heading 3", "### "],
  [Bold, "Bold", "**"],
  [Italic, "Italic", "*"],
  [List, "Bullet list", "- "],
  [ListOrdered, "Numbered list", "1. "],
  [CodeXml, "Code", "`"],
  [Sigma, "Equation", "$"],
] as const;

export default function Editor({ embedded = false }: { embedded?: boolean }) {
  const input = useRef<HTMLTextAreaElement>(null);
  const job = useRef<AbortController | null>(null);
  const [raw, save, failed] = useTextDraft("notes");
  const draft = useMemo(() => readNotes(raw), [raw]);
  const { source, output, custom, hindi, summary, below } = draft;
  function update(patch: Partial<typeof blankDraft>) {
    const next = { ...draft, ...patch };
    save(next.source || next.summary && !source ? JSON.stringify(next) : "");
  }
  const [edit, setEdit] = useState(false);
  const [preview, setPreview] = useState(false);
  const [code, setCode] = useState(true);
  const [math, setMath] = useState(true);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const current = output ?? source;
  const [stable, setStable] = useState("");
  const pending = stable !== current;

  useEffect(() => {
    const timer = setTimeout(() => setStable(current), 200);
    return () => clearTimeout(timer);
  }, [current]);
  useEffect(() => () => job.current?.abort(), []);
  const extract = useMemo(
    () => (summary ? summarize(stable) : ""),
    [stable, summary],
  );
  const abstract = custom ?? extract;
  const summaryBox =
    summary && abstract.trim() ? (
      <section className="abstract">
        <h2>{hindi ? "सारांश" : "Summary"}</h2>
        <p>{abstract}</p>
      </section>
    ) : null;

  function change(text: string) {
    setNotice(
      text.length > limit
        ? "Only the first 10,000 characters fit. Split longer notes into parts."
        : "",
    );
    update({ source: text.slice(0, limit) });
  }

  function insert(text: string, select = false) {
    const field = input.current!;
    const { selectionStart: start, selectionEnd: end, value } = field;
    const space = limit - value.length + end - start;
    if (select && text.length > space) {
      setNotice("Make room for the formatting marks first.");
      return;
    }
    const added = text.slice(0, space);
    change(value.slice(0, start) + added + value.slice(end));
    if (added.length < text.length)
      setNotice("Paste shortened to the 10,000 character limit.");
    field.focus();
    requestAnimationFrame(() =>
      field.setSelectionRange(
        start + (select ? 0 : added.length),
        start + added.length,
      ),
    );
  }

  function format(mark: string) {
    const field = input.current!;
    const selection = source.slice(field.selectionStart, field.selectionEnd);
    const text = selection || "Text";
    if (mark.endsWith(" ")) {
      const line = source.lastIndexOf("\n", field.selectionStart - 1) + 1;
      const next = source.indexOf("\n", field.selectionEnd);
      const end = next < 0 ? source.length : next;
      field.setSelectionRange(line, end);
      insert(
        (source.slice(line, end) || "Text")
          .split("\n")
          .map(
            (s, i) =>
              (mark === "1. " ? i + 1 + ". " : mark) +
              s.replace(/^(#{1,3}|-|\d+\.) /, ""),
          )
          .join("\n"),
        true,
      );
    } else if (mark === "`" && text.includes("\n")) {
      insert("```\n" + text + "\n```", true);
    } else insert(mark + text + mark, true);
  }

  function restore() {
    job.current?.abort();
    update({ output: null, hindi: false, custom: null });
    setEdit(false);
    setNotice("");
    setPreview(false);
  }

  async function translate() {
    const task = new AbortController();
    job.current = task;
    setNotice("");
    try {
      const result = await translateNotes(source, task.signal, setBusy);
      if (task.signal.aborted) return;
      update({ output: result, hindi: true, custom: null });
      setPreview(true);
    } catch (error) {
      if (!task.signal.aborted)
        setNotice(
          (error instanceof Error && error.name === "Error"
            ? error.message
            : "Hindi translation unavailable. Check your browser’s language pack or edit manually.") +
            " Original notes kept.",
        );
    } finally {
      if (job.current === task) setBusy("");
    }
  }

  async function print() {
    setBusy("Preparing fonts for print…");
    try {
      await document.fonts.ready;
      window.print();
    } catch {
      setNotice("Printing was blocked. Try the browser’s Print menu.");
    } finally {
      setBusy("");
    }
  }

  const locked = output !== null || !!busy;
  return (
    <div className="notes-pdf" data-preview={preview}>
      <style>{"@page { size: A4; margin: 16mm; }"}</style>
      <header className="np-head">
        <div>
          {!embedded && <h1>Text to PDF</h1>}
          <p>
            <ShieldCheck size={16} /> {failed ? "Autosave unavailable. Copy your notes before leaving." : source ? "Draft saved in this browser." : "Your notes stay in this browser."}
          </p>
        </div>
        <button
          className="primary"
          onClick={print}
          disabled={!current.trim() || !!busy || pending || edit}
        >
          <Printer size={17} />
          Print / Save PDF
        </button>
      </header>
      <div className="np-options">
        <select
          aria-label="Language"
          value={hindi ? "hi" : "original"}
          disabled={!!busy || !source.trim() || (output !== null && !hindi)}
          onChange={(e) =>
            e.target.value === "hi" ? void translate() : restore()
          }
        >
          <option value="original">Keep original</option>
          <option value="hi">Translate English prose to Hindi</option>
        </select>
        <label>
          <input
            type="checkbox"
            checked={code}
            onChange={(e) => setCode(e.target.checked)}
          />
          Code
        </label>
        <label>
          <input
            type="checkbox"
            checked={math}
            onChange={(e) => setMath(e.target.checked)}
          />
          Maths
        </label>
        <label>
          <input
            type="checkbox"
            checked={summary}
            onChange={(e) => update({ summary: e.target.checked })}
          />
          Summary
        </label>
        {output !== null && (
          <button onClick={restore}>
            Discard output edits &amp; restore original
          </button>
        )}
      </div>
      {busy && (
        <div role="status" className="np-status">
          {busy}{" "}
          {busy.startsWith("Translat") || busy.startsWith("Preparing Hindi") ? (
            <button onClick={restore}>Cancel</button>
          ) : null}
        </div>
      )}
      {notice && (
        <p role="alert" className="np-warning">
          {notice}
        </p>
      )}
      {summary && (
        <div className="np-summary">
          <div className="np-row">
            <b>Summary</b>
            <select
              aria-label="Summary position"
              value={below ? "bottom" : "top"}
              onChange={(e) => update({ below: e.target.value === "bottom" })}
            >
              <option value="top">Above notes</option>
              <option value="bottom">Below notes</option>
            </select>
            <button onClick={() => update({ custom: null })}>Regenerate</button>
          </div>
          <textarea
            aria-label="Edit summary"
            rows={3}
            value={abstract}
            onChange={(e) => update({ custom: e.target.value })}
            placeholder="No prose to summarize yet. Add notes or write your own summary."
          />
          <small>
            {custom !== null
              ? "Edited summary kept. Regenerate to replace it with sentences from the latest notes."
              : "Key sentences selected locally. Review before printing."}
          </small>
        </div>
      )}
      <div className="np-tabs">
        <button aria-pressed={!preview} onClick={() => setPreview(false)}>
          Editor
        </button>
        <button aria-pressed={preview} onClick={() => setPreview(true)}>
          A4 preview
        </button>
      </div>

      <div className="np-grid">
        <section className="np-input">
          <div className="np-bar">
            <b>
              <FileText size={16} />
              Original notes
            </b>
            <button
              disabled={locked}
              onClick={async () => {
                try {
                  insert(await navigator.clipboard.readText());
                } catch {
                  setNotice(
                    "Clipboard access unavailable. Paste directly into the editor.",
                  );
                }
              }}
            >
              <Clipboard size={15} />
              Paste
            </button>
            <button disabled={locked || !source} onClick={() => change("")}>
              <Trash2 size={15} />
              Clear
            </button>
          </div>
          <div
            className="np-row np-tools"
            role="group"
            aria-label="Format selection"
          >
            {tools.map(([Icon, label, mark]) => (
              <button
                key={label}
                title={label}
                aria-label={label}
                disabled={locked}
                onClick={() => format(mark)}
              >
                <Icon size={17} />
              </button>
            ))}
          </div>
          <textarea
            ref={input}
            aria-label="Original notes"
            readOnly={locked}
            maxLength={limit}
            value={source}
            placeholder={
              "Write or paste your notes here…\n\n# Heading\nUse **bold**, *italics* or a list.\nTry $E=mc^2$ for an equation."
            }
            onPaste={(e) => {
              e.preventDefault();
              if (!locked)
                insert(
                  e.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n"),
                );
            }}
            onChange={(e) => change(e.target.value)}
          />
          {output !== null && (
            <small>
              Original saved. Use Edit output to make corrections, or restore
              the original to resume typing here.
            </small>
          )}
          <div className="np-count">
            {!source && (
              <button onClick={() => change(example)}>Try an example</button>
            )}
            {source.length >= 9500 && (
              <span role="status" className="np-warning">
                {limit - source.length} remaining
              </span>
            )}
            <span>{source.length.toLocaleString("en-US")} / 10,000</span>
          </div>
        </section>
        <section className="np-output">
          <div className="np-bar">
            <b>
              <Eye size={17} />
              A4 preview
            </b>
            <button disabled={!!busy || !source} onClick={() => setEdit(!edit)}>
              <PencilLine size={15} />
              {edit ? "Done editing" : "Edit output"}
            </button>
          </div>
          {edit && (
            <textarea
              className="np-edit"
              aria-label="Edit output Markdown"
              value={current}
              onChange={(e) => update({ output: e.target.value })}
            />
          )}
          <div
            className="np-stage"
            data-edit={edit}
            aria-busy={!!busy || pending}
          >
            {busy && !busy.startsWith("Preparing fonts") && (
              <div className="np-skeleton" aria-hidden />
            )}
            <article className="np-paper">
              {!current.trim() && (
                <div className="np-empty">
                  <FileText size={38} />
                  Your formatted notes will appear here
                </div>
              )}
              {!below && summaryBox}
              <PaperBody source={stable} code={code} math={math} />
              {below && summaryBox}
            </article>
          </div>
        </section>
      </div>
      <p className="np-help">
        Choose <b>Save as PDF</b> · A4 · Default margins (16 mm) · Scale 100% ·
        Turn off headers and footers. Check page breaks in print preview.
      </p>
    </div>
  );
}
