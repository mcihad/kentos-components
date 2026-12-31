/** True when a PDF can be printed from a hidden frame (not Safari, and a PDF viewer is on). */
export function canPrintPdfInFrame(
  nav: (Pick<Navigator, "userAgent"> & { pdfViewerEnabled?: boolean }) | undefined = typeof navigator ===
  "undefined"
    ? undefined
    : navigator,
): boolean {
  const agent = nav?.pdfViewerEnabled === true ? nav.userAgent : null;
  if (agent === null) {
    return false;
  }
  return !(/safari/i.test(agent) && !/(chrome|chromium|crios|fxios|edg|android)/i.test(agent));
}

/** So long the browser keeps the file: people choose a printer and count copies while it is open. */
const kept = 10 * 60_000;

/**
 * Prints a PDF that the application holds: the print window of the browser opens over the page. Where a frame cannot be
 * printed, such as on a phone, the file opens in a tab of its own, which prints it.
 */
export function printFile(file: Blob): void {
  const address = URL.createObjectURL(file);
  setTimeout(() => URL.revokeObjectURL(address), kept);
  const openBeside = () => void window.open(address, "_blank", "noopener");
  if (!canPrintPdfInFrame()) {
    openBeside();
    return;
  }
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  // Without any size of its own: a browser does not print a frame that is not displayed.
  frame.style.cssText = "position:fixed;inset:auto 0 0 auto;width:0;height:0;border:0";
  frame.onload = () => {
    try {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    } catch {
      // A browser whose PDF viewer belongs to another origin does not let the page print it.
      openBeside();
    }
  };
  frame.src = address;
  document.body.append(frame);
  setTimeout(() => frame.remove(), kept);
}
