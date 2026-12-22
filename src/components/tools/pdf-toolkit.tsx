"use client";
import { useEffect, useRef, useState } from "react";
import {
  Files,
  UploadCloud,
  Download,
  ArrowLeft,
  ArrowRight,
  RotateCw,
  Trash2,
  Plus,
} from "lucide-react";
import {
  previewFiles,
  exportPages,
  ranges,
  type Sheet,
} from "@/lib/tools/pdf-toolkit";
import "./student-tools.css";

export default function PdfToolkit({
  embedded = false,
}: {
  embedded?: boolean;
}) {
  const [pages, setPages] = useState<Sheet[]>([]);
  const [range, setRange] = useState<string | null>("");
  const [format, setFormat] = useState("pdf");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const job = useRef<AbortController | null>(null);
  const drag = useRef<number | null>(null);
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const pool = urls.current;
    return () => {
      job.current?.abort();
      pool.forEach((url) => URL.revokeObjectURL(url));
      pool.clear();
    };
  }, []);
  let groups: number[][] = [],
    invalid = "";
  try {
    if (range !== null) groups = ranges(range, pages.length);
  } catch (e) {
    invalid = (e as Error).message;
  }
  const selected = new Set(groups.flat());
  async function run(task: (signal: AbortSignal) => Promise<void>) {
    if (job.current) return;
    const controller = new AbortController();
    job.current = controller;
    setError("");
    setBusy("Preparing…");
    try {
      await task(controller.signal);
    } catch (e) {
      if (!controller.signal.aborted)
        setError(
          e instanceof Error
            ? e.message
            : "Unable to process these pages. Try an unlocked PDF.",
        );
    } finally {
      job.current = null;
      setBusy("");
    }
  }
  function load(files: File[]) {
    if (!files.length) return;
    const total = [
      ...new Set([...pages.map((p) => p.source), ...files]),
    ].reduce((n, f) => n + f.size, 0);
    if (total > 80 * 1024 * 1024) {
      setError("Choose up to 80 MB of PDFs in total.");
      return;
    }
    void run(async (signal) => {
      const added = await previewFiles(
        files,
        200 - pages.length,
        setBusy,
        signal,
      );
      added.forEach((p) => urls.current.add(p.thumb));
      setPages([...pages, ...added]);
      setRange("");
    });
  }
  function remove(list: Sheet[]) {
    for (const page of list) {
      URL.revokeObjectURL(page.thumb);
      urls.current.delete(page.thumb);
    }
    setPages(pages.filter((p) => !list.includes(p)));
    setRange("");
    setError("");
  }
  function move(from: number, to: number) {
    if (from === to || from < 0 || to < 0 || to >= pages.length || busy) return;
    const next = [...pages];
    next.splice(to, 0, ...next.splice(from, 1));
    setPages(next);
    setRange("");
  }
  function save() {
    const chosen = groups.map((group) => group.map((i) => pages[i]));
    const parts =
      format !== "split"
        ? [chosen.flat()]
        : range?.trim()
          ? chosen
          : pages.map((p) => [p]);
    void run((signal) => exportPages(parts, format, setBusy, signal));
  }
  return (
    <div
      className="student-tool kit"
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.dataTransfer.types.includes("Files")) setOver(true);
      }}
      onDragEnter={(e) => e.stopPropagation()}
      onDragLeave={(e) => {
        e.stopPropagation();
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setOver(false);
        load(Array.from(e.dataTransfer.files));
      }}
    >
      {!embedded && (
        <h1>
          <Files />
          PDF Toolkit
        </h1>
      )}
      <p>Merge, split and rearrange pages. Your PDFs stay in this browser.</p>
      <input
        hidden
        ref={input}
        type="file"
        multiple
        accept=".pdf,application/pdf"
        onChange={(e) => {
          load(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
      {busy && (
        <div className="st-status" role="status">
          {busy}
          <button onClick={() => job.current?.abort()}>Cancel</button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      <fieldset disabled={!!busy}>
        {!pages.length ? (
          <button
            className="st-drop"
            data-over={over}
            onClick={() => input.current?.click()}
          >
            <UploadCloud size={44} />
            <strong>Drop PDFs here</strong>
            <span>Unlocked files · Up to 80 MB and 200 pages total</span>
            <span className="st-primary">Choose PDFs</span>
          </button>
        ) : (
          <div className="st-columns">
            <section className="st-panel" data-over={over}>
              <div className="st-row">
                <h2>{pages.length} pages</h2>
                <button onClick={() => input.current?.click()}>
                  <Plus />
                  Add PDFs
                </button>
                <button onClick={() => remove(pages)}>Clear</button>
              </div>
              <p>
                Drag to reorder or use the arrows. Changing the order resets the
                page range.
              </p>
              <div className="st-pages">
                {pages.map((page, i) => (
                  <div
                    key={page.id}
                    className="st-sheet"
                    draggable={!busy}
                    onDragStart={(e) => {
                      drag.current = i;
                      e.dataTransfer.setData("text/plain", String(i));
                    }}
                    onDragEnd={() => (drag.current = null)}
                    onDrop={(e) => {
                      if (drag.current !== null) {
                        e.preventDefault();
                        e.stopPropagation();
                        move(drag.current, i);
                        drag.current = null;
                      }
                    }}
                    data-selected={selected.has(i)}
                  >
                    <label>
                      <input
                        type="checkbox"
                        checked={selected.has(i)}
                        onChange={() => {
                          if (selected.has(i)) selected.delete(i);
                          else selected.add(i);
                          setRange(
                            selected.size
                              ? [...selected]
                                  .sort((a, b) => a - b)
                                  .map((n) => n + 1)
                                  .join(", ")
                              : null,
                          );
                        }}
                      />
                      Page {i + 1}
                    </label>
                    <div
                      className="st-thumb"
                      style={{
                        transform: "rotate(" + page.turn + "deg)",
                        backgroundImage: "url(" + page.thumb + ")",
                      }}
                    />
                    <small title={page.source.name}>
                      {page.source.name} · {page.page + 1}
                    </small>
                    <div className="st-row">
                      <button
                        aria-label={"Move page " + (i + 1) + " earlier"}
                        disabled={!i}
                        onClick={() => move(i, i - 1)}
                      >
                        <ArrowLeft />
                      </button>
                      <button
                        aria-label={"Move page " + (i + 1) + " later"}
                        disabled={i === pages.length - 1}
                        onClick={() => move(i, i + 1)}
                      >
                        <ArrowRight />
                      </button>
                      <button
                        aria-label={"Rotate page " + (i + 1)}
                        onClick={() =>
                          setPages(
                            pages.map((p) =>
                              p === page
                                ? { ...p, turn: (p.turn + 90) % 360 }
                                : p,
                            ),
                          )
                        }
                      >
                        <RotateCw />
                      </button>
                      <button
                        aria-label={"Delete page " + (i + 1)}
                        onClick={() => remove([page])}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
            <section className="st-panel">
              <h2>Export pages</h2>
              <label>
                Format
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value)}
                >
                  <option value="pdf">One PDF · merge or extract</option>
                  <option value="split">Split into PDFs</option>
                  <option value="jpg">JPG images</option>
                  <option value="png">PNG images</option>
                </select>
              </label>
              <label>
                Page numbers
                <input
                  placeholder={
                    range === null ? "No pages selected" : "All pages"
                  }
                  value={range ?? ""}
                  onChange={(e) => setRange(e.target.value)}
                />
              </label>
              <p>
                {format === "split"
                  ? "Leave blank for one PDF per page. Enter 1-3, 4-6 to create two PDFs."
                  : "Leave blank for all pages, or enter a range like 1-3, 5."}{" "}
                Multiple files download as a ZIP.
              </p>
              <div className="st-row">
                <button onClick={() => setRange("")}>Select all</button>
                <button onClick={() => setRange(null)}>Deselect all</button>
              </div>
              {invalid && <p role="alert">{invalid}</p>}
              <button
                className="st-primary"
                disabled={!selected.size || !!invalid}
                onClick={save}
              >
                <Download />
                Download · {selected.size}{" "}
                {selected.size === 1 ? "page" : "pages"}
              </button>
            </section>
          </div>
        )}
      </fieldset>
    </div>
  );
}
