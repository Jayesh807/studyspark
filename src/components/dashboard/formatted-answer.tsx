import { memo, useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

const elements: Components = {
  h1: ({ children }) => <h3 className="text-xl font-bold leading-snug tracking-tight">{children}</h3>,
  h2: ({ children }) => <h4 className="text-lg font-semibold leading-snug">{children}</h4>,
  h3: ({ children }) => <h5 className="text-base font-semibold leading-snug">{children}</h5>,
  h4: ({ children }) => <h6 className="font-semibold">{children}</h6>,
  strong: ({ children }) => <strong className="font-bold">{children}</strong>,
  ul: ({ children }) => <ul className="list-disc space-y-1.5 pl-5 marker:text-cyan-400">{children}</ul>,
  ol: ({ children, start }) => <ol start={start} className="list-decimal space-y-1.5 pl-6 marker:font-semibold">{children}</ol>,
  hr: () => <hr className="border-slate-700" />,
  blockquote: ({ children }) => (
    <blockquote className="border-l-2 border-cyan-400/60 pl-3 italic text-slate-300">{children}</blockquote>
  ),
  table: ({ children }) => (
    <div className="max-w-full overflow-x-auto rounded-lg border border-slate-700" tabIndex={0} role="region" aria-label="Answer table">
      <table className="w-full border-collapse text-left text-sm leading-relaxed
        [&_th]:bg-slate-800 [&_th]:font-semibold [&_th]:text-slate-100
        [&_td]:border-t [&_td]:border-slate-700 [&_td]:align-top
        [&_tr:nth-child(even)]:bg-white/[0.025] [&_td]:min-w-28 [&_th]:min-w-28
        [&_td]:px-3 [&_td]:py-2 [&_th]:px-3 [&_th]:py-2">
        {children}
      </table>
    </div>
  ),
  pre: ({ children }) => (
    <pre className="overflow-x-auto rounded-lg border border-slate-700 bg-slate-950 p-3 text-xs leading-relaxed [&_code]:bg-transparent [&_code]:p-0">{children}</pre>
  ),
  code: ({ children }) => <code className="rounded bg-slate-800 px-1 py-0.5 font-mono text-[0.92em]">{children}</code>,
  a: ({ href, children }) => href
    ? <a href={href} target="_blank" rel="noopener noreferrer" className="text-cyan-300 underline underline-offset-2">{children}</a>
    : <>{children}</>,
  // Avoid fetching remote images embedded in model output.
  img: ({ alt }) => <>{alt}</>,
};

export const FormattedAnswer = memo(function FormattedAnswer({ text }: { text: string }) {
  const answer = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const reset = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(reset.current), []);

  async function copyAnswer() {
    const content = answer.current;
    if (!content) return;
    try {
      const plain = content.innerText;
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({
          "text/plain": new Blob([plain], { type: "text/plain" }),
          "text/html": new Blob([content.innerHTML], { type: "text/html" }),
        })]);
      } else {
        await navigator.clipboard.writeText(plain);
      }
      clearTimeout(reset.current);
      setCopied(true);
      reset.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn’t copy the answer. Select the text and copy it manually.");
    }
  }

  return (
    <div className="min-w-0">
      <div className="mb-1 flex justify-end">
        <button
          type="button"
          onClick={copyAnswer}
          aria-label={copied ? "Answer copied" : "Copy answer"}
          title={copied ? "Copied" : "Copy answer"}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-xs text-slate-300 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {copied ? <Check className="size-4 text-emerald-400" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <div ref={answer} className="min-w-0 space-y-3 leading-relaxed [overflow-wrap:anywhere] [&_li>ul]:mt-1 [&_li>ol]:mt-1 [&_h5]:mt-5 [&_h5:first-child]:mt-0">
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={elements} skipHtml>
          {text}
        </ReactMarkdown>
      </div>
    </div>
  );
});
