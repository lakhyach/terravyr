/**
 * Copilot response presentation layer (V18.1 Issue 4).
 *
 * The intelligence engines and the LLM emit lightweight markdown + internal
 * markers (bold `**`, italic `_`, `---` rules, `[Name](supplier:ID)` citation
 * links, table pipes, the deterministic "_(Generated …)_" note). Rendered raw,
 * those look like developer output. This normalizes the text into polished,
 * customer-facing prose. Pure + idempotent, safe to call on streaming partials.
 */

export function formatAssistantText(raw: string): string {
  if (!raw) return "";
  let text = raw;

  // Citations render as clickable chips separately — convert inline citation
  // links to plain entity names so no markup leaks into the prose.
  text = text.replace(/\[([^\]]+)\]\((?:supplier|plot|evidence|report):[^)]+\)/g, "$1");
  // Any remaining markdown links → their label.
  text = text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
  // Citation-parser leftover marker "Name↗".
  text = text.replace(/↗/g, "");

  // Markdown tables → readable lines: drop separator rows, turn pipes into " · ".
  text = text
    .split("\n")
    .filter((line) => !/^\s*\|?[\s:|-]*\|[\s:|-]*\|?\s*$/.test(line) || !/-{2,}/.test(line))
    .map((line) => (line.includes("|") ? line.replace(/^\s*\|/, "").replace(/\|\s*$/, "").replace(/\s*\|\s*/g, " · ").trim() : line))
    .join("\n");

  // Horizontal rules / separator runs.
  text = text.replace(/^\s*([-*_=]\s*){3,}\s*$/gm, "");

  // Headings (#, ##) → plain emphasis line.
  text = text.replace(/^\s{0,3}#{1,6}\s+/gm, "");

  // Bold / italic / inline-code markers — strip the marks, keep the words.
  text = text.replace(/\*\*([^*]+)\*\*/g, "$1");
  text = text.replace(/(?<!\w)_([^_]+)_(?!\w)/g, "$1");
  text = text.replace(/`([^`]+)`/g, "$1");

  // Normalize bullets to a clean glyph (BEFORE stripping stray asterisks, so
  // list markers like "* item" aren't mistaken for emphasis).
  text = text.replace(/^\s*[-*•]\s+/gm, "• ");
  // Keep numbered lists but tidy spacing.
  text = text.replace(/^\s*(\d+)\.\s+/gm, "$1. ");

  // Stray emphasis characters left from streaming partials.
  text = text.replace(/\*\*?/g, "");

  // Strip internal/report-style header labels the model sometimes emits, while
  // keeping any content that follows them (V19 — customer-facing voice).
  text = text.replace(
    /^\s*(?:current limitation|what you can do next|what you can do|why it helps|why it matters|where you stand|recommended actions?|next steps?|synthesis|investigation|analysis|summary)\s*[:\-–—]\s*/gim,
    "",
  );
  // Drop "(N agents)" / "Deep research:" lead-ins if they survive.
  text = text.replace(/^\s*deep research\s*[:\-–—].*$/gim, "");

  // Collapse excessive punctuation / whitespace.
  text = text.replace(/ {2,}/g, " ");
  text = text.replace(/\n{3,}/g, "\n\n");
  text = text.replace(/[ \t]+\n/g, "\n");

  return text.trim();
}
