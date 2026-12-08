import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  fromSignaturePoint,
  isSignatureEmpty,
  normalizeSignature,
  type SignatureData,
  SignaturePad,
  signatureFrame,
  signatureToPath,
  signatureToSvg,
  toSignaturePoint,
} from "./signature-pad";

const sample: SignatureData = {
  ratio: 2,
  strokes: [
    [
      [0.1, 0.5],
      [0.2, 0.25],
      [0.3, 0.75],
      [0.4, 0.5],
    ],
    [[0.5, 0.5]],
  ],
};
const nothing = () => {};

describe("isSignatureEmpty", () => {
  it("is empty without a value, strokes or points", () => {
    expect(isSignatureEmpty(null)).toBe(true);
    expect(isSignatureEmpty(undefined)).toBe(true);
    expect(isSignatureEmpty({ ratio: 2, strokes: [] })).toBe(true);
    expect(isSignatureEmpty({ ratio: 2, strokes: [[]] })).toBe(true);
  });

  it("is not empty with one dot", () => {
    expect(isSignatureEmpty({ ratio: 2, strokes: [[[0.5, 0.5]]] })).toBe(false);
    expect(isSignatureEmpty(sample)).toBe(false);
  });
});

describe("normalizeSignature", () => {
  it("returns null for anything that is not a signature", () => {
    for (const bad of [null, undefined, 3, "x", [], {}, { strokes: "no" }, { ratio: 2, strokes: [] }]) {
      expect(normalizeSignature(bad)).toBeNull();
    }
  });

  it("drops malformed points and empty strokes, keeping the rest", () => {
    const result = normalizeSignature({
      ratio: 1.5,
      strokes: [
        [[0.1, 0.2], [Number.NaN, 0.3], ["a", 1], [0.4], null, [0.5, 0.6]],
        [],
        "x",
        [[Number.POSITIVE_INFINITY, 0]],
      ],
    });
    expect(result).toEqual({
      ratio: 1.5,
      strokes: [
        [
          [0.1, 0.2],
          [0.5, 0.6],
        ],
      ],
    });
  });

  it("rounds to four decimals", () => {
    expect(normalizeSignature({ ratio: 1.23456789, strokes: [[[0.123456789, 0.987654321]]] })).toEqual({
      ratio: 1.2346,
      strokes: [[[0.1235, 0.9877]]],
    });
  });

  it("falls back to ratio 2 when the ratio is missing or unusable, and limits extremes", () => {
    expect(normalizeSignature({ strokes: [[[0, 0]]] })?.ratio).toBe(2);
    expect(normalizeSignature({ ratio: -3, strokes: [[[0, 0]]] })?.ratio).toBe(2);
    expect(normalizeSignature({ ratio: 500, strokes: [[[0, 0]]] })?.ratio).toBe(10);
    expect(normalizeSignature({ ratio: 0.001, strokes: [[[0, 0]]] })?.ratio).toBe(0.1);
  });

  it("leaves a clean signature as it is", () => {
    expect(normalizeSignature(sample)).toEqual(sample);
  });
});

describe("signatureFrame and point mapping", () => {
  it("fills a pad of the same proportions", () => {
    expect(signatureFrame(400, 200, 2)).toEqual({ x: 0, y: 0, width: 400, height: 200 });
  });

  it("centres vertically on a taller pad and horizontally on a wider one", () => {
    expect(signatureFrame(300, 300, 2)).toEqual({ x: 0, y: 75, width: 300, height: 150 });
    expect(signatureFrame(800, 200, 2)).toEqual({ x: 200, y: 0, width: 400, height: 200 });
  });

  it("is empty for a pad with no size", () => {
    expect(signatureFrame(0, 200, 2)).toEqual({ x: 0, y: 0, width: 0, height: 0 });
  });

  it("maps pixels to the signature and back", () => {
    const frame = signatureFrame(800, 200, 2);
    expect(toSignaturePoint(400, 100, frame)).toEqual([0.5, 0.5]);
    expect(toSignaturePoint(200, 0, frame)).toEqual([0, 0]);
    expect(fromSignaturePoint([1, 1], frame)).toEqual([600, 200]);
    const point = toSignaturePoint(333, 47, frame);
    const [x, y] = fromSignaturePoint(point, frame);
    expect(x).toBeCloseTo(333, 1);
    expect(y).toBeCloseTo(47, 1);
  });

  it("keeps a signature's shape when the pad changes width", () => {
    const drawn = signatureFrame(300, 200, 1.5);
    const point = toSignaturePoint(150, 100, drawn);
    const wide = signatureFrame(900, 200, 1.5);
    // Same height, so the point sits at the same distance from the frame's top-left.
    expect(fromSignaturePoint(point, wide)[1]).toBe(100);
    expect(wide.width / wide.height).toBeCloseTo(1.5);
  });

  it("returns the origin for a frame with no size", () => {
    expect(toSignaturePoint(10, 10, { x: 0, y: 0, width: 0, height: 0 })).toEqual([0, 0]);
  });
});

describe("signatureToPath", () => {
  it("is empty for an empty signature", () => {
    expect(signatureToPath(null)).toBe("");
    expect(signatureToPath({ ratio: 2, strokes: [] })).toBe("");
  });

  it("curves through midpoints: control at each point, end at the next midpoint", () => {
    const d = signatureToPath(
      {
        ratio: 1,
        strokes: [
          [
            [0, 0],
            [0.5, 0.5],
            [1, 0],
          ],
        ],
      },
      100,
    );
    expect(d).toBe("M0 0Q50 50 75 25L100 0");
  });

  it("joins two points with a straight line", () => {
    expect(
      signatureToPath(
        {
          ratio: 2,
          strokes: [
            [
              [0, 0],
              [1, 1],
            ],
          ],
        },
        50,
      ),
    ).toBe("M0 0L100 50");
  });

  it("draws a single point as a zero-length line (a dot with round caps)", () => {
    expect(signatureToPath({ ratio: 1, strokes: [[[0.5, 0.5]]] }, 10)).toBe("M5 5L5 5");
  });

  it("scales with the frame height and puts strokes one after another", () => {
    const small = signatureToPath(sample, 100);
    const large = signatureToPath(sample, 200);
    expect(small.match(/M/g)).toHaveLength(2);
    expect(small.startsWith("M20 50")).toBe(true);
    expect(large.startsWith("M40 100")).toBe(true);
  });
});

describe("signatureToSvg", () => {
  it("is empty for an empty signature", () => {
    expect(signatureToSvg(null)).toBe("");
  });

  it("crops to the strokes plus padding and half the pen", () => {
    const svg = signatureToSvg(
      {
        ratio: 1,
        strokes: [
          [
            [0.25, 0.25],
            [0.75, 0.75],
          ],
        ],
      },
      { height: 100, strokeWidth: 4, padding: 6 },
    );
    // Content 25..75 on both axes, margin 6 + 2.
    expect(svg).toContain('viewBox="17 17 66 66"');
    expect(svg).toContain('width="66" height="66"');
    expect(svg).toContain('stroke-width="4"');
    expect(svg).toContain('d="M25 25L75 75"');
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(svg.endsWith("</svg>")).toBe(true);
  });

  it("defaults to currentColor and Turkish label, and escapes what it is given", () => {
    const svg = signatureToSvg(sample);
    expect(svg).toContain('stroke="currentColor"');
    expect(svg).toContain('aria-label="İmza"');
    const odd = signatureToSvg(sample, { color: 'red" onload="x', label: "<İmza>" });
    expect(odd).toContain('stroke="red&quot; onload=&quot;x"');
    expect(odd).toContain('aria-label="&lt;İmza&gt;"');
    expect(odd).not.toContain('onload="x"');
  });

  it("survives data from outside that is not clean", () => {
    const svg = signatureToSvg({
      ratio: 2,
      strokes: [
        [
          [0.1, 0.1],
          [Number.NaN, 1],
        ],
      ],
    });
    expect(svg).toContain('d="M');
    expect(svg).not.toContain("NaN");
  });
});

describe("SignaturePad", () => {
  it("shows the placeholder, the baseline and disabled buttons when empty", () => {
    const html = renderToStaticMarkup(<SignaturePad value={null} onValueChange={nothing} />);
    expect(html).toContain("Buraya imzalayın");
    expect(html).toContain('data-slot="signature-pad-baseline"');
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="İmza"');
    expect(html).toContain("İmza atılmadı");
    expect(html).toContain("Geri al");
    expect(html).toContain("Temizle");
    expect(html.match(/<button[^>]*\sdisabled=""/g)).toHaveLength(2);
    expect(html).toContain("height:12rem");
  });

  it("limits touch-action to the canvas and sets the pen colour from a token", () => {
    const html = renderToStaticMarkup(<SignaturePad value={null} onValueChange={nothing} />);
    const canvas = html.match(/<canvas[^>]*>/)?.[0] ?? "";
    expect(canvas).toContain("touch-none");
    expect(canvas).toContain("color:var(--text-strong)");
    expect(canvas).toContain('aria-hidden="true"');
    expect(html.match(/touch-none/g)).toHaveLength(1);
  });

  it("describes a signature to screen readers and enables the buttons", () => {
    const html = renderToStaticMarkup(
      <SignaturePad value={sample} onValueChange={nothing} aria-label="Teslim alan imzası" />,
    );
    expect(html).toContain('aria-label="Teslim alan imzası"');
    expect(html).toContain("İmza atıldı, 2 çizgi");
    expect(html).not.toContain("Buraya imzalayın");
    expect(html).not.toMatch(/<button[^>]*\sdisabled=""/);
    const surface = html.match(/<div[^>]*signature-pad-surface[^>]*>/)?.[0] ?? "";
    const describedBy = surface.match(/aria-describedby="([^"]+)"/)?.[1] ?? "";
    expect(html).toContain(`id="${describedBy}"`);
  });

  it("starts from defaultValue when uncontrolled", () => {
    const html = renderToStaticMarkup(<SignaturePad defaultValue={sample} />);
    expect(html).toContain("İmza atıldı, 2 çizgi");
  });

  it("marks an invalid pad and keeps the caller's description", () => {
    const html = renderToStaticMarkup(
      <SignaturePad value={null} onValueChange={nothing} aria-invalid aria-describedby="sig-error" />,
    );
    const surface = html.match(/<div[^>]*signature-pad-surface[^>]*>/)?.[0] ?? "";
    expect(surface).toContain('aria-invalid="true"');
    expect(surface).toMatch(/aria-describedby="sig-error /);
  });

  it("disabled keeps the buttons but turns drawing and touch capture off", () => {
    const html = renderToStaticMarkup(<SignaturePad value={sample} onValueChange={nothing} disabled />);
    const canvas = html.match(/<canvas[^>]*>/)?.[0] ?? "";
    expect(canvas).not.toContain("touch-none");
    expect(html).toContain('data-disabled="true"');
    expect(html.match(/<button[^>]*\sdisabled=""/g)).toHaveLength(2);
  });

  it("readOnly shows the signature without buttons or placeholder", () => {
    const signed = renderToStaticMarkup(<SignaturePad value={sample} onValueChange={nothing} readOnly />);
    expect(signed).not.toContain("<button");
    expect(signed).not.toContain("touch-none");
    const empty = renderToStaticMarkup(<SignaturePad value={null} readOnly />);
    expect(empty).not.toContain("Buraya imzalayın");
  });

  it("takes other texts, a height in rem, className and native props", () => {
    const html = renderToStaticMarkup(
      <SignaturePad
        value={null}
        height={8}
        placeholder="Sign here"
        undoLabel="Undo"
        clearLabel="Clear"
        emptyText="Not signed"
        className="max-w-sm"
        data-testid="pad"
      />,
    );
    expect(html).toContain("height:8rem");
    expect(html).toContain("Sign here");
    expect(html).toContain("Undo");
    expect(html).toContain("Clear");
    expect(html).toContain("Not signed");
    expect(html).toContain("max-w-sm");
    expect(html).toContain('data-testid="pad"');
  });
});
