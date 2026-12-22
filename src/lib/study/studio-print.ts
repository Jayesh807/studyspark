// Shared by the downloadable Studio PDF and browser print preview.
export const studioPrintStyles = `
  .doc-container {
    --ink: #142c40;
    --accent: #0b716e;
    --rule: #c9d9db;
    max-width: 210mm;
    padding: 12mm clamp(16px, 7vw, 19mm);
    color: var(--ink);
    font-size: 11pt;
    line-height: 1.58;
    overflow-wrap: anywhere;
    print-color-adjust: exact;
    -webkit-print-color-adjust: exact;
  }
  .doc-container :is(p, li, th, td, h3, span) {
    font-family: "Segoe UI", Arial, "HindiPDF", sans-serif;
  }
  .doc-container :is(h1, h2, h3), .doc-container .question {
    color: var(--ink);
    break-after: avoid;
    break-inside: avoid;
    line-height: 1.35;
    text-wrap: pretty;
  }
  .doc-container :is(h1,h2) {
    font-family: Georgia, "Times New Roman", "HindiPDF", serif;
    border: 0;
    padding: 0;
    margin: 18pt 0 9pt;
  }
  .doc-container h1 { font-size: 25pt; letter-spacing: -.35pt; margin-bottom: 10pt; }
  .doc-container h2 {
    font-size: 16pt;
    padding-bottom: 5pt;
    border-bottom: .8pt solid var(--rule);
  }
  .doc-container h3 {
    color: var(--accent);
    font-size: 12pt;
    margin: 12pt 0 4pt;
  }
  .doc-container h2 + h3 { margin-top: 6pt; }
  .doc-container .katex:has(> math[display="block"]) {
    display: block;
    font-size: 14pt;
    text-align: center;
    margin: 10pt 0;
    break-inside: avoid;
  }
  .doc-container math { font-family: "Cambria Math", math; color: var(--ink); }
  .doc-container p { margin: 0 0 7pt; color: #2b3b48; }
  .doc-container p.quotation {
    font: italic 12pt/1.5 Georgia, "Times New Roman", "HindiPDF", serif;
    color: #254b50;
    padding-left: 11pt;
    border-left: 2pt solid var(--accent);
  }
  .doc-container :is(p,li) { orphans: 3; widows: 3; }
  .doc-container .question { font-weight: 700; margin: 13pt 0 4pt; }
  .doc-container .question strong:first-child { color: var(--accent); }
  .doc-container .note-box {
    background: #f1f7f6;
    border: 0;
    border-left: 2pt solid var(--accent);
    border-radius: 0;
    margin: 10pt 0 14pt;
    padding: 11pt 14pt;
    break-inside: auto;
    box-decoration-break: clone;
  }
  .doc-container .note-box p {
    font: 12pt/1.55 Georgia, "Times New Roman", "HindiPDF", serif;
    color: #193d42;
  }
  .doc-container .note-box p:last-child { margin-bottom: 0; }
  .doc-container li::marker { color: var(--accent); font-weight: 700; }
  .doc-container table { font-size: 10pt; break-inside: auto; }
  .doc-container tr { break-inside: avoid; }
  .doc-container th { background: var(--ink); color: white; }
  .doc-container :is(th,td) { padding: 6pt 8pt; border-color: var(--rule); }
  .doc-container .code-block, .doc-container pre, .doc-container .inline-code {
    color: #173845;
    background: #f4f6f8;
    border-color: var(--rule);
  }
  .doc-container pre { word-break: normal; overflow-wrap: anywhere; tab-size: 4; }
  .doc-container pre code { font: inherit; }
  .doc-container > :first-child { margin-top: 0; }
  @media print {
    @page {
      size: A4;
      margin: 17mm 19mm 19mm;
      @bottom-right {
        content: counter(page) "  /  " counter(pages);
        font: 9pt Arial, sans-serif;
        color: #566d76;
      }
    }
    .doc-container { padding: 0 !important; }
  }
`;
