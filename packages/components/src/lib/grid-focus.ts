/** Where a tile of a wrapping grid stands. */
export interface TilePlace {
  left: number;
  top: number;
  width: number;
}

/**
 * The tile that a key leads to from another one, in a grid whose rows wrap as the screen allows; the same tile when the key
 * leads nowhere. Left and right go on over the end of a row, up and down to the nearest tile of the next row.
 */
export function tileAfter(tiles: readonly TilePlace[], from: number, key: string): number {
  const last = tiles.length - 1;
  const here = tiles[from];
  if (!here) return from;
  switch (key) {
    case "ArrowRight":
      return Math.min(last, from + 1);
    case "ArrowLeft":
      return Math.max(0, from - 1);
    case "Home":
      return 0;
    case "End":
      return last;
    case "ArrowDown":
    case "ArrowUp": {
      const down = key === "ArrowDown";
      const beyond = tiles.filter((tile) => (down ? tile.top > here.top + 1 : tile.top < here.top - 1));
      if (beyond.length === 0) return from;
      const row = (down ? Math.min : Math.max)(...beyond.map((tile) => tile.top));
      const middle = here.left + here.width / 2;
      const away = (tile: TilePlace) => Math.abs(tile.left + tile.width / 2 - middle);
      const nearest = beyond
        .filter((tile) => Math.abs(tile.top - row) <= 1)
        .reduce((best, tile) => (away(tile) < away(best) ? tile : best));
      return tiles.indexOf(nearest);
    }
    default:
      return from;
  }
}

/** The next name that begins with what was typed, after the one at `from` and round again; -1 when there is none. */
export function nameAfter(names: readonly string[], from: number, typed: string, locale = "tr"): number {
  const wanted = typed.toLocaleLowerCase(locale);
  // One more letter of the same word may still mean the tile the first letter led to.
  const first = typed.length > 1 ? 0 : 1;
  for (let step = first; step < names.length + first; step++) {
    const at = (from + step) % names.length;
    if (names[at]?.toLocaleLowerCase(locale).startsWith(wanted)) return at;
  }
  return -1;
}
