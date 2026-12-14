/*
 * QR codes for `common/qr-code`: the only place `uqr` is imported. It is an
 * optional peer dependency, so an application that draws no QR code installs
 * nothing. The rest is a plain function from the module grid to one SVG path,
 * tested without a browser.
 */

import { encode } from "uqr";

/** Error correction: L recovers 7% of a damaged code, M 15%, Q 25%, H 30%. */
export type QrLevel = "L" | "M" | "Q" | "H";

/**
 * A code's modules, `true` for dark, with `margin` modules of quiet zone on
 * every side (4 is the standard's). Throws when the value does not fit the
 * largest QR code at that level.
 */
export function qrModules(value: string, level: QrLevel = "M", margin = 4): boolean[][] {
  return encode(value, { ecc: level, border: Math.max(0, Math.round(margin)) }).data;
}

/**
 * One SVG path for every dark module, each run of dark neighbours in a row as
 * one rectangle: a few hundred commands rather than a thousand rects, and no
 * seam between two modules when the code is scaled.
 */
export function qrPath(modules: readonly (readonly boolean[])[]): string {
  let path = "";
  modules.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (!row[x]) {
        x++;
        continue;
      }
      const start = x;
      while (x < row.length && row[x]) x++;
      path += `M${start} ${y}h${x - start}v1h${start - x}z`;
    }
  });
  return path;
}
