import katex from "katex";
import { escapeHtml } from "./pdf-unicode";

function equation(tex: string, displayMode: boolean) {
  try {
    // Native MathML keeps the print document self-contained and selectable.
    return katex.renderToString(tex.trim(), {
      output: "mathml", displayMode, trust: false, maxExpand: 300, maxSize: 20, throwOnError: true,
    });
  } catch {
    return '<code class="inline-code">' + escapeHtml(tex) + '</code>';
  }
}

function formatInlineMarkdown(text: string): string {
  // Tokenize before formatting emphasis so code and formula contents are untouched.
  const tokens = /\x60([^\x60]+)\x60|\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$([^\s$][^$]*?)\$/g;
  const plain = (value: string) => escapeHtml(value)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>");
  let result = "";
  let offset = 0;
  for (const match of text.matchAll(tokens)) {
    result += plain(text.slice(offset, match.index));
    result += match[1] !== undefined
      ? '<code class="inline-code">' + escapeHtml(match[1]) + '</code>'
      : equation(match[2] ?? match[3] ?? match[4] ?? match[5], !!(match[2] || match[3]));
    offset = match.index + match[0].length;
  }
  return result + plain(text.slice(offset));
}

function isQuestion(line: string) {
  const value = line.replace(/\*\*/g, "").trim();
  return /^(?:Q(?:uestion)?\.?\s*\d+|Q[:.]\s|प्रश्न\s*\d+)/i.test(value)
    || /[?？]$/.test(value);
}

// Plain notes can reach the renderer unchanged, even after a successful AI call.
function isTopicLine(text: string, first: boolean, separated: boolean) {
  if (text.length > 85 || text.split(/\s+/).length > 10) return false;
  if (!/^[\p{Lu}\p{Lo}][\p{L}\p{M}\p{N} &’'()/–—-]*:?$/u.test(text)) return false;
  if (/^(?:answer|ans|solution|उत्तर):?$/i.test(text)) return false;
  return first || text.endsWith(":") || separated;
}

function paragraph(text: string, topic: string) {
  const label = text.match(/^([\p{L}\p{M}][\p{L}\p{M}\d -]{0,38}:)(\s+.+)$/u);
  if (label) return "<strong>" + escapeHtml(label[1]) + "</strong>" + formatInlineMarkdown(label[2]);
  // Emphasize the actual subject when it opens a definition, without inventing keywords.
  if (topic.length > 2 && text.slice(0, topic.length).toLowerCase() === topic.toLowerCase()
      && /^[\s,:—-]/.test(text.slice(topic.length))) {
    return "<strong>" + escapeHtml(text.slice(0, topic.length)) + "</strong>" + formatInlineMarkdown(text.slice(topic.length));
  }
  return formatInlineMarkdown(text);
}

export function markdownToBodyHtml(markdown: string, inferTopics = true): string {
  const lines = markdown.trim().split(/\r?\n/);
  const out: string[] = [];
  let subject = "";

  let i = 0;
  let inCode = false;
  let codeLines: string[] = [];
  let inTable = false;
  let tableLines: string[] = [];

  const flushCode = () => {
    if (codeLines.length === 0) return;
    out.push(
      `<div class="code-block"><pre><code>${codeLines.map(escapeHtml).join("\n")}</code></pre></div>`
    );
    codeLines = [];
  };

  const flushTable = () => {
    if (tableLines.length === 0) return;
    const rows: string[][] = [];
    for (const tl of tableLines) {
      const cells = tl
        .replace(/^\|/, "")
        .replace(/\|$/, "")
        .split(/(?<!\\)\|/)
        .map((c) => c.trim().replace(/\\\|/g, "|"));
      if (rows.length === 1 && cells.every(c => /^:?-+:?$/.test(c))) continue;
      rows.push(cells.map(formatInlineMarkdown));
    }
    if (rows.length === 0) {
      tableLines = [];
      return;
    }
    let tHtml = "<table><thead><tr>";
    for (const cell of rows[0]) tHtml += `<th>${cell}</th>`;
    tHtml += "</tr></thead><tbody>";
    for (let r = 1; r < rows.length; r++) {
      tHtml += "<tr>";
      for (const cell of rows[r]) tHtml += `<td>${cell}</td>`;
      tHtml += "</tr>";
    }
    tHtml += "</tbody></table>";
    out.push(tHtml);
    tableLines = [];
  };

  while (i < lines.length) {
    const raw = lines[i];
    const line = raw.trimEnd();

    if (line.trimStart().startsWith("```")) {
      if (inCode) {
        flushCode();
        inCode = false;
      } else {
        inCode = true;
      }
      i++;
      continue;
    }
    if (inCode) {
      codeLines.push(raw);
      i++;
      continue;
    }

    if (line.trimStart().startsWith("|")) {
      inTable = true;
      tableLines.push(line.trim());
      i++;
      continue;
    } else if (inTable) {
      flushTable();
      inTable = false;
    }

    if (!line.trim()) {
      i++;
      continue;
    }

    const trimmed = line.trim();
    const delimiter = trimmed === "$$" ? "$$" : trimmed === "\\[" ? "\\]" : null;
    if (delimiter) {
      const close = lines.findIndex((value, index) => index > i && value.trim() === delimiter);
      if (close > i) {
        out.push(equation(lines.slice(i + 1, close).join("\n"), true));
        i = close + 1;
        continue;
      }
    }

    const heading = trimmed.match(/^(#{1,3})\s+(.+)$/);
    // Some responses use standalone bold labels instead of Markdown headings.
    const topic = trimmed.match(/^\*\*([^*]{1,100})\*\*$/)?.[1];
    const content = heading?.[2] ?? trimmed;
    const isTitle = heading?.[1] === "#" && out.length === 0;
    const numbered = /^(?:\*\*)?(?:Q\.?\s*\d|Question\s*\d|प्रश्न\s*\d|\d+[.)]\s)/i.test(content);
    if (isQuestion(content) && (!isTitle || numbered)) {
      out.push('<p class="question">' + formatInlineMarkdown(content) + '</p>');
      i++;
      continue;
    }
    if (heading) {
      const tag = "h" + heading[1].length;
      subject = content.replace(/\*\*/g, "");
      out.push("<" + tag + ">" + formatInlineMarkdown(content) + "</" + tag + ">");
      i++;
      continue;
    }
    const standalone = inferTopics && i < lines.length - 1 &&
      isTopicLine(trimmed, out.length === 0, !lines[i - 1]?.trim());
    if (standalone || (topic && !/[.!?।]$/.test(topic) && !/^(?:answer|ans|solution|उत्तर)\b/i.test(topic))) {
      const tag = out.length === 0 ? "h1" : "h2";
      subject = (topic ?? trimmed).replace(/:$/, "");
      out.push("<" + tag + ">" + formatInlineMarkdown(topic ?? trimmed) + "</" + tag + ">");
      i++;
      continue;
    }

    if (/^>\s?/.test(line.trim())) {
      const quoteLines: string[] = [];
      while (i < lines.length) {
        const curr = lines[i].trim();
        if (!curr.startsWith(">")) break;
        const cleaned = curr.replace(/^>\s?/, "");
        if (cleaned) {
          quoteLines.push(formatInlineMarkdown(cleaned));
        }
        i++;
      }
      if (quoteLines.length > 0) {
        out.push(
          `<div class="note-box">${quoteLines.map((l) => `<p>${l}</p>`).join("")}</div>`
        );
      }
      continue;
    }

    if (/^[-*+]\s/.test(line.trim())) {
      const listItems: string[] = [];
      while (i < lines.length && /^[-*+]\s/.test(lines[i].trim())) {
        const itemText = lines[i].trim().replace(/^[-*+]\s/, "");
        listItems.push(`<li>${formatInlineMarkdown(itemText)}</li>`);
        i++;
      }
      out.push(`<ul>${listItems.join("")}</ul>`);
      continue;
    }

    if (/^\d+[.)]\s/.test(line.trim())) {
      const listItems: string[] = [];
      while (i < lines.length && /^\d+[.)]\s/.test(lines[i].trim()) && !isQuestion(lines[i])) {
        const itemText = lines[i].trim().replace(/^\d+[.)]\s/, "");
        listItems.push(`<li>${formatInlineMarkdown(itemText)}</li>`);
        i++;
      }
      out.push(`<ol>${listItems.join("")}</ol>`);
      continue;
    }

    if (/^---+$/.test(line.trim())) {
      out.push('<hr style="border: none; border-top: 1px solid #cbd5e1; margin: 16px 0;">');
      i++;
      continue;
    }

    if (inferTopics && /^["“].+["”]$/.test(trimmed)) {
      out.push('<p class="quotation">' + formatInlineMarkdown(trimmed) + '</p>');
    } else {
      out.push("<p>" + (inferTopics ? paragraph(trimmed, subject) : formatInlineMarkdown(line)) + "</p>");
    }
    i++;
  }

  if (inCode) flushCode();
  if (inTable) flushTable();

  return out.join("\n");
}
