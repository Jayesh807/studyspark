import { Fragment, memo, useMemo, type ReactNode } from "react";
import type { RootContent } from "mdast";
import katex from "katex";
import { parseNotes } from "./document";

function Equation({ value, display }: { value: string; display: boolean }) {
  try {
    const html = katex.renderToString(value, {
      displayMode: display,
      trust: false,
      maxExpand: 300,
      maxSize: 20,
      throwOnError: true,
    });
    return (
      <span
        className={display ? "formula display" : "formula"}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  } catch {
    return <mark title="Check this LaTeX formula">{value}</mark>;
  }
}

// Render only supported nodes. Raw HTML, remote images and links stay inert.
export const PaperBody = memo(function PaperBody({
  source,
  code,
  math,
}: {
  source: string;
  code: boolean;
  math: boolean;
}) {
  const tree = useMemo(() => parseNotes(source), [source]);
  function render(node: RootContent, i: number): ReactNode {
    const children = "children" in node ? node.children.map(render) : null;
    const raw = () =>
      source.slice(node.position?.start.offset, node.position?.end.offset);
    switch (node.type) {
      case "heading": {
        const H = node.depth === 1 ? "h1" : node.depth === 2 ? "h2" : "h3";
        return <H key={i}>{children}</H>;
      }
      case "paragraph":
        return <p key={i}>{children}</p>;
      case "strong":
        return <strong key={i}>{children}</strong>;
      case "emphasis":
        return <em key={i}>{children}</em>;
      case "list":
        return node.ordered ? (
          <ol key={i} start={node.start ?? 1}>
            {children}
          </ol>
        ) : (
          <ul key={i}>{children}</ul>
        );
      case "listItem":
        return <li key={i}>{children}</li>;
      case "break":
        return <br key={i} />;
      case "thematicBreak":
        return <hr key={i} />;
      case "blockquote":
        return <blockquote key={i}>{children}</blockquote>;
      case "inlineCode":
        return code ? <code key={i}>{node.value}</code> : raw();
      case "code":
        return code ? (
          <pre key={i}>
            <code>{node.value}</code>
          </pre>
        ) : (
          <p key={i}>{raw()}</p>
        );
      case "inlineMath":
      case "math":
        return math ? (
          <Equation
            key={i}
            value={node.value}
            display={node.type === "math" || raw().startsWith("$$")}
          />
        ) : (
          raw()
        );
      case "text":
        return node.value;
      default:
        return children ? <Fragment key={i}>{children}</Fragment> : raw();
    }
  }
  return tree.children.map(render);
});
