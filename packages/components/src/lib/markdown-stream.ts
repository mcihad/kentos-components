/**
 * Markdown that is still arriving, made safe to draw: while a model streams
 * its answer the text often ends inside a code fence, a code span, bold text
 * or a link. Closing them for the moment keeps the half-written part from
 * flashing as raw asterisks and backticks, or turning the rest into code.
 */

const fence = /^ {0,3}(`{3,}|~{3,})/;

/** The fence that is still open at the end of the text (e.g. "```"), or null. */
export function openFence(text: string): string | null {
  let open: string | null = null;
  for (const line of text.split("\n")) {
    const match = fence.exec(line);
    if (!match) continue;
    const marker = match[1] ?? "";
    if (open === null) open = marker;
    else if (marker[0] === open[0] && marker.length >= open.length && line.trim() === marker) open = null;
  }
  return open;
}

/** The last paragraph: the text after the last blank line. */
function lastParagraph(text: string): string {
  const at = text.lastIndexOf("\n\n");
  return at === -1 ? text : text.slice(at + 2);
}

/** Number of backtick runs of length one in the text (the code spans' edges). */
function codeTicks(text: string): number {
  return (text.match(/(?<!`)`(?!`)/g) ?? []).length;
}

/**
 * Closes the constructs a streamed Markdown text has opened but not yet
 * closed: a code fence, an inline code span, `**bold**`, and a link whose
 * address is still coming (shown as its text until it is complete). Text
 * that is already well formed comes back unchanged.
 */
export function closeStreamingMarkdown(text: string): string {
  const fenceOpen = openFence(text);
  if (fenceOpen) return `${text.endsWith("\n") ? text : `${text}\n`}${fenceOpen}`;

  let out = text;
  // A link whose address is being written: keep the text, drop the rest.
  out = out.replace(/!?\[([^\]\n]*)\]\([^)\s]*$/, "$1");
  // A link whose text is being written: show the text so far.
  out = out.replace(/(^|[^!\\])\[([^\]\n]*)$/, "$1$2");

  const paragraph = lastParagraph(out);
  let suffix = "";
  if (codeTicks(paragraph) % 2 === 1) suffix += "`";
  // Bold markers outside code spans; an odd count leaves one open.
  const outsideCode = (codeTicks(paragraph) % 2 === 1 ? `${paragraph}\`` : paragraph).replace(/`[^`]*`/g, "");
  const bold = (outsideCode.match(/\*\*/g) ?? []).length;
  if (bold % 2 === 1) {
    // "**" with nothing after it yet draws as text: drop it instead.
    if (/\*\*\s*$/.test(out) && !suffix) return out.replace(/\*\*\s*$/, "");
    suffix += "**";
  }
  return out + suffix;
}
