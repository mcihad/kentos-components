/**
 * The older way to copy. Something of the page must be selected for it, so it selects a text of its own for a moment, and
 * the event of the copy hands over the words alone.
 */
function copySelected(text: string): boolean {
  const own = document.createElement("pre");
  own.textContent = text;
  own.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;overflow:hidden;user-select:text";
  const write = (event: ClipboardEvent) => {
    event.clipboardData?.setData("text/plain", text);
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  const selection = getSelection();
  const before = selection && selection.rangeCount > 0 ? selection.getRangeAt(0).cloneRange() : null;
  document.body.append(own);
  document.addEventListener("copy", write, { capture: true });
  try {
    selection?.selectAllChildren(own);
    return document.execCommand("copy");
  } finally {
    document.removeEventListener("copy", write, { capture: true });
    selection?.removeAllRanges();
    if (before) selection?.addRange(before);
    own.remove();
  }
}

/**
 * Puts a text into the clipboard and says whether it is there. A browser has `navigator.clipboard` only on a page with https,
 * and can refuse it, so without it the older way does the same. Call it in the click that asks for it.
 */
export async function writeClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return copySelected(text);
  }
}
