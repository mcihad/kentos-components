import { EraserIcon, Undo2Icon, XIcon } from "lucide-react";
import {
  type ComponentProps,
  type PointerEvent,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";

/*
 * A signature surface for field work (delivery receipts, notification
 * records): draw with a finger, a pen or the mouse. Only the surface stops
 * touch scrolling, so the page scrolls everywhere else. Strokes are kept as
 * plain point data (0–1 fractions of the pad), redrawn crisply on any size,
 * and can be turned into an SVG with `signatureToSvg` for saving or showing.
 *
 *   <SignaturePad value={signature} onValueChange={setSignature} aria-label="Teslim alan imzası" />
 *   <div dangerouslySetInnerHTML={{ __html: signatureToSvg(signature) }} />
 */

/** One point of a stroke: x and y as fractions (0–1) of the signature frame. */
export type SignaturePoint = [x: number, y: number];

/** A line drawn without lifting the pen; a single point is a dot. */
export type SignatureStroke = SignaturePoint[];

/** A signature: its strokes and the width ÷ height of the frame they were drawn in. */
export type SignatureData = {
  /** Width divided by height of the frame the points are fractions of. */
  ratio: number;
  /** Strokes in drawing order. */
  strokes: SignatureStroke[];
};

/** The part of a pad that holds the signature, in the pad's own pixels. */
export type SignatureFrame = { x: number; y: number; width: number; height: number };

const defaultRatio = 2;
const precision = 4;

const round = (n: number, digits = precision) => {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
};

const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

/** Whether there is nothing to show: no value, or no stroke with a point. */
export function isSignatureEmpty(value: SignatureData | null | undefined): boolean {
  return (
    !value || !Array.isArray(value.strokes) || !value.strokes.some((s) => Array.isArray(s) && s.length > 0)
  );
}

/** Cleans signature data from outside (JSON, a database): drops bad points, rounds to 4 decimals, `null` when nothing is left. */
export function normalizeSignature(input: unknown): SignatureData | null {
  if (typeof input !== "object" || input === null) return null;
  const { ratio, strokes } = input as { ratio?: unknown; strokes?: unknown };
  if (!Array.isArray(strokes)) return null;
  const clean: SignatureStroke[] = [];
  for (const stroke of strokes) {
    if (!Array.isArray(stroke)) continue;
    const points: SignatureStroke = [];
    for (const point of stroke) {
      if (Array.isArray(point) && finite(point[0]) && finite(point[1])) {
        points.push([round(point[0]), round(point[1])]);
      }
    }
    if (points.length) clean.push(points);
  }
  if (!clean.length) return null;
  return {
    ratio: finite(ratio) && ratio > 0 ? round(Math.min(Math.max(ratio, 0.1), 10)) : defaultRatio,
    strokes: clean,
  };
}

/** The area of a pad a signature of this `ratio` fills: as large as fits, same proportions, centred. */
export function signatureFrame(width: number, height: number, ratio: number): SignatureFrame {
  if (!(width > 0) || !(height > 0)) return { x: 0, y: 0, width: 0, height: 0 };
  const r = ratio > 0 ? ratio : width / height;
  const w = Math.min(width, height * r);
  const h = w / r;
  return { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h };
}

/** Pad pixels to a point of the signature (the inverse of `fromSignaturePoint`). */
export function toSignaturePoint(x: number, y: number, frame: SignatureFrame): SignaturePoint {
  if (!frame.width || !frame.height) return [0, 0];
  return [round((x - frame.x) / frame.width), round((y - frame.y) / frame.height)];
}

/** A point of the signature to pad pixels. */
export function fromSignaturePoint(point: SignaturePoint, frame: SignatureFrame): [x: number, y: number] {
  return [frame.x + point[0] * frame.width, frame.y + point[1] * frame.height];
}

type Pen = {
  move: (x: number, y: number) => void;
  line: (x: number, y: number) => void;
  quad: (cx: number, cy: number, x: number, y: number) => void;
};

// Smooth line: quadratic curves whose control points are the drawn points and
// whose ends are the midpoints between them. The canvas and the SVG share it.
function traceStroke(points: readonly (readonly [number, number])[], pen: Pen) {
  const n = points.length;
  const first = points[0];
  const last = points[n - 1];
  if (!first || !last) return;
  pen.move(first[0], first[1]);
  if (n === 1) {
    pen.line(first[0], first[1]);
    return;
  }
  for (let i = 1; i < n - 1; i++) {
    const c = points[i];
    const next = points[i + 1];
    if (c && next) pen.quad(c[0], c[1], (c[0] + next[0]) / 2, (c[1] + next[1]) / 2);
  }
  pen.line(last[0], last[1]);
}

const num = (n: number) => String(Number(n.toFixed(2)));

function strokePath(points: readonly (readonly [number, number])[]): string {
  let d = "";
  traceStroke(points, {
    move: (x, y) => {
      d += `M${num(x)} ${num(y)}`;
    },
    line: (x, y) => {
      d += `L${num(x)} ${num(y)}`;
    },
    quad: (cx, cy, x, y) => {
      d += `Q${num(cx)} ${num(cy)} ${num(x)} ${num(y)}`;
    },
  });
  return d;
}

/** An SVG path (`d`) of the smoothed signature, in pixels of a frame `height` tall; `""` when empty. */
export function signatureToPath(data: SignatureData | null | undefined, height = 100): string {
  const clean = normalizeSignature(data);
  if (!clean) return "";
  const width = clean.ratio * height;
  return clean.strokes.map((stroke) => strokePath(stroke.map(([x, y]) => [x * width, y * height]))).join("");
}

const escapeAttribute = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** A standalone SVG cropped to the strokes, for saving, an `<img>` or a print; `""` when empty. */
export function signatureToSvg(
  data: SignatureData | null | undefined,
  { height = 160, strokeWidth = 2.5, padding = 8, color = "currentColor", label = "İmza" } = {},
): string {
  const clean = normalizeSignature(data);
  if (!clean) return "";
  const width = clean.ratio * height;
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const stroke of clean.strokes) {
    for (const [x, y] of stroke) {
      minX = Math.min(minX, x * width);
      maxX = Math.max(maxX, x * width);
      minY = Math.min(minY, y * height);
      maxY = Math.max(maxY, y * height);
    }
  }
  const margin = padding + strokeWidth / 2;
  const box = [minX - margin, minY - margin, maxX - minX + 2 * margin, maxY - minY + 2 * margin].map(num);
  const path = signatureToPath(clean, height);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(" ")}" width="${box[2]}" height="${box[3]}" ` +
    `fill="none" stroke="${escapeAttribute(color)}" stroke-width="${num(strokeWidth)}" ` +
    `stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${escapeAttribute(label)}">` +
    `<path d="${path}"/></svg>`
  );
}

type LiveStroke = {
  id: number;
  ratio: number;
  frame: SignatureFrame;
  points: SignatureStroke;
  last: [number, number];
};

function drawStroke(
  ctx: CanvasRenderingContext2D,
  stroke: SignatureStroke,
  frame: SignatureFrame,
  pen: number,
) {
  const points = stroke.map((p) => fromSignaturePoint(p, frame));
  const first = points[0];
  if (!first) return;
  ctx.beginPath();
  if (points.length === 1) {
    ctx.arc(first[0], first[1], pen / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  traceStroke(points, {
    move: (x, y) => ctx.moveTo(x, y),
    line: (x, y) => ctx.lineTo(x, y),
    quad: (cx, cy, x, y) => ctx.quadraticCurveTo(cx, cy, x, y),
  });
  ctx.stroke();
}

// Draws everything crisply for the screen's pixel density. The pen colour is
// read from the canvas's own `color` (set to a token) on every draw, so a
// change of mode or accent shows on the next frame.
function paintSignature(
  canvas: HTMLCanvasElement,
  size: { width: number; height: number },
  data: SignatureData | null,
  live: LiveStroke | null,
  pen: number,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx || !size.width || !size.height) return;
  const density = window.devicePixelRatio || 1;
  const pixelWidth = Math.round(size.width * density);
  const pixelHeight = Math.round(size.height * density);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  ctx.setTransform(density, 0, 0, density, 0, 0);
  ctx.clearRect(0, 0, size.width, size.height);
  const color = getComputedStyle(canvas).color;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = pen;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const frame = signatureFrame(
    size.width,
    size.height,
    data?.ratio ?? live?.ratio ?? size.width / size.height,
  );
  for (const stroke of data?.strokes ?? []) drawStroke(ctx, stroke, frame, pen);
  if (live) drawStroke(ctx, live.points, live.frame, pen);
}

/** A signature surface: draw with finger, pen or mouse; value is plain stroke data, `null` when empty. */
export function SignaturePad({
  value,
  onValueChange,
  defaultValue,
  height = 12,
  penWidth = 2.5,
  penToken = "--text-strong",
  disabled = false,
  readOnly = false,
  placeholder = "Buraya imzalayın",
  undoLabel = "Geri al",
  clearLabel = "Temizle",
  signedText = (strokes) => `İmza atıldı, ${strokes} çizgi`,
  emptyText = "İmza atılmadı",
  "aria-label": ariaLabel = "İmza",
  "aria-labelledby": ariaLabelledby,
  "aria-describedby": ariaDescribedby,
  "aria-invalid": ariaInvalid,
  className,
  ...props
}: Omit<ComponentProps<"div">, "defaultValue" | "onChange" | "role" | "children"> & {
  /** Controlled signature; `null` is an empty pad. */
  value?: SignatureData | null;
  onValueChange?: (value: SignatureData | null) => void;
  /** Uncontrolled starting signature. */
  defaultValue?: SignatureData | null;
  /** Height of the drawing surface in rem. */
  height?: number;
  /** Pen width in pixels. */
  penWidth?: number;
  /** CSS custom property holding the pen colour, read on every draw. */
  penToken?: string;
  disabled?: boolean;
  /** Shows the signature without the buttons and without drawing. */
  readOnly?: boolean;
  placeholder?: string;
  undoLabel?: string;
  clearLabel?: string;
  /** Screen-reader description of a signed pad, from the number of strokes. */
  signedText?: (strokes: number) => string;
  /** Screen-reader description of an empty pad. */
  emptyText?: string;
}) {
  const [inner, setInner] = useState(() => normalizeSignature(defaultValue));
  const controlled = value !== undefined;
  const data = useMemo(() => (controlled ? normalizeSignature(value) : inner), [controlled, value, inner]);
  const signed = !isSignatureEmpty(data);
  const editable = !disabled && !readOnly;
  const [drawing, setDrawing] = useState(false);
  const descriptionId = useId();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const size = useRef({ width: 0, height: 0 });
  const live = useRef<LiveStroke | null>(null);
  const latest = useRef({ data, penWidth });
  const frameRequest = useRef(0);

  const paint = useCallback(() => {
    frameRequest.current = 0;
    const canvas = canvasRef.current;
    if (canvas)
      paintSignature(canvas, size.current, latest.current.data, live.current, latest.current.penWidth);
  }, []);
  const schedule = useCallback(() => {
    if (!frameRequest.current) frameRequest.current = requestAnimationFrame(paint);
  }, [paint]);

  useEffect(() => {
    latest.current = { data, penWidth };
    schedule();
  }, [data, penWidth, schedule]);

  // Redraw from the stored points whenever the surface changes size, and when
  // <html> changes look (mode, accent), which can change the pen colour.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = new ResizeObserver(([entry]) => {
      if (!entry) return;
      size.current = { width: entry.contentRect.width, height: entry.contentRect.height };
      schedule();
    });
    resize.observe(canvas);
    const look = new MutationObserver(schedule);
    look.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "style", "data-theme"],
    });
    return () => {
      resize.disconnect();
      look.disconnect();
      cancelAnimationFrame(frameRequest.current);
      frameRequest.current = 0;
    };
  }, [schedule]);

  const change = (next: SignatureData | null) => {
    if (!controlled) setInner(next);
    onValueChange?.(next);
  };

  // Pointer position in the pad's own pixels, kept inside the surface.
  const padPosition = (clientX: number, clientY: number): [number, number] => {
    const canvas = canvasRef.current;
    if (!canvas) return [0, 0];
    const rect = canvas.getBoundingClientRect();
    if (!size.current.width) size.current = { width: rect.width, height: rect.height };
    const { width, height: tall } = size.current;
    const x = rect.width ? ((clientX - rect.left) * width) / rect.width : 0;
    const y = rect.height ? ((clientY - rect.top) * tall) / rect.height : 0;
    return [Math.min(Math.max(x, 0), width), Math.min(Math.max(y, 0), tall)];
  };

  const start = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!editable || live.current) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const [x, y] = padPosition(e.clientX, e.clientY);
    const ratio =
      latest.current.data?.ratio ??
      (size.current.height ? size.current.width / size.current.height : defaultRatio);
    const frame = signatureFrame(size.current.width, size.current.height, ratio);
    live.current = { id: e.pointerId, ratio, frame, points: [toSignaturePoint(x, y, frame)], last: [x, y] };
    setDrawing(true);
    schedule();
  };

  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    const stroke = live.current;
    if (!stroke || stroke.id !== e.pointerId) return;
    const coalesced = e.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const event of coalesced.length ? coalesced : [e.nativeEvent]) {
      const [x, y] = padPosition(event.clientX, event.clientY);
      // Points closer than a pixel add data and no line.
      if ((x - stroke.last[0]) ** 2 + (y - stroke.last[1]) ** 2 < 1) continue;
      stroke.points.push(toSignaturePoint(x, y, stroke.frame));
      stroke.last = [x, y];
    }
    schedule();
  };

  const end = (e: PointerEvent<HTMLCanvasElement>, commit: boolean) => {
    const stroke = live.current;
    if (!stroke || stroke.id !== e.pointerId) return;
    live.current = null;
    setDrawing(false);
    if (commit)
      change({ ratio: stroke.ratio, strokes: [...(latest.current.data?.strokes ?? []), stroke.points] });
    schedule();
  };

  const undo = () => {
    if (!data) return;
    const strokes = data.strokes.slice(0, -1);
    change(strokes.length ? { ratio: data.ratio, strokes } : null);
  };

  const strokeCount = data?.strokes.length ?? 0;
  return (
    <div
      data-slot="signature-pad"
      data-disabled={disabled || undefined}
      data-readonly={readOnly || undefined}
      className={cn("grid gap-2", className)}
      {...props}
    >
      <div
        data-slot="signature-pad-surface"
        role="img"
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledby}
        aria-describedby={ariaDescribedby ? `${ariaDescribedby} ${descriptionId}` : descriptionId}
        aria-invalid={ariaInvalid}
        data-signed={signed || undefined}
        style={{ height: `${height}rem` }}
        className={cn(
          "relative isolate w-full select-none overflow-hidden rounded-md border border-(--input-border) bg-(--input-bg) transition-[border-color,box-shadow] duration-(--duration-fast)",
          editable && "hover:border-(--input-border-hover)",
          disabled && "cursor-not-allowed bg-(--surface-muted) opacity-70",
          "aria-invalid:border-(--input-border-invalid) aria-invalid:bg-(--input-bg-invalid)",
        )}
      >
        <canvas
          ref={canvasRef}
          data-slot="signature-pad-canvas"
          aria-hidden
          // Only this surface stops touch scrolling; the page scrolls everywhere else.
          className={cn("absolute inset-0 block size-full", editable && "cursor-crosshair touch-none")}
          style={{ color: `var(${penToken})` }}
          onPointerDown={editable ? start : undefined}
          onPointerMove={editable ? move : undefined}
          onPointerUp={editable ? (e) => end(e, true) : undefined}
          onPointerCancel={editable ? (e) => end(e, false) : undefined}
          onLostPointerCapture={editable ? (e) => end(e, true) : undefined}
          onContextMenu={editable ? (e) => e.preventDefault() : undefined}
        />
        <div
          aria-hidden
          data-slot="signature-pad-baseline"
          className="pointer-events-none absolute inset-x-4 bottom-[28%] flex items-end gap-2 border-(--border-strong) border-b border-dashed pb-1"
        >
          <XIcon className="size-4 shrink-0 text-subtle" />
          {!signed && !drawing && !readOnly ? (
            <span className="truncate text-sm text-subtle">{placeholder}</span>
          ) : null}
        </div>
      </div>
      <span id={descriptionId} className="sr-only">
        {signed ? signedText(strokeCount) : emptyText}
      </span>
      {readOnly ? null : (
        <div data-slot="signature-pad-actions" className="flex gap-2 sm:justify-end">
          <Button
            type="button"
            variant="outline"
            className="flex-1 sm:flex-none"
            disabled={!editable || !signed}
            onClick={undo}
          >
            <Undo2Icon aria-hidden />
            {undoLabel}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="flex-1 sm:flex-none"
            disabled={!editable || !signed}
            onClick={() => change(null)}
          >
            <EraserIcon aria-hidden />
            {clearLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
