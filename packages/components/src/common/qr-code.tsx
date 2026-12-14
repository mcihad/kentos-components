import * as React from "react";
import { type QrLevel, qrModules, qrPath } from "../lib/qr";
import { cn } from "../lib/utils";

/**
 * A QR code for a phone to read: a link, an authenticator's set-up address,
 * any text. Dark on a light ground in either theme, because a code drawn light
 * on dark is not read by every camera. Size it with `className` (default
 * `size-48`); `label` is what screen readers hear, never the value itself,
 * which may be a secret.
 */
export function QrCode({
  value,
  label,
  level = "M",
  margin = 4,
  tooLongLabel = "Bu içerik QR koda sığmıyor.",
  className,
  ...props
}: Omit<React.ComponentProps<"svg">, "children" | "viewBox"> & {
  /** What the code carries. */
  value: string;
  /** What the code is, for screen readers ("Kurulum kodu"). */
  label: string;
  /** Error correction (default M, 15%). */
  level?: QrLevel;
  /** Quiet zone in modules; 4 is the standard's. */
  margin?: number;
  /** Shown in the code's place when the value is too long for any QR code. */
  tooLongLabel?: string;
}) {
  const drawn = React.useMemo(() => {
    try {
      const modules = qrModules(value, level, margin);
      return { size: modules.length, path: qrPath(modules) };
    } catch {
      return null;
    }
  }, [value, level, margin]);

  if (!drawn)
    return (
      <div
        data-slot="qr-code"
        role="img"
        aria-label={label}
        className={cn(
          "grid size-48 place-items-center rounded-md border border-dashed p-3 text-center text-muted-foreground text-sm",
          className,
        )}
      >
        {tooLongLabel}
      </div>
    );

  return (
    <svg
      data-slot="qr-code"
      role="img"
      aria-label={label}
      viewBox={`0 0 ${drawn.size} ${drawn.size}`}
      shapeRendering="crispEdges"
      className={cn("size-48 shrink-0", className)}
      {...props}
    >
      {/* Light ground and dark modules whatever the theme: a camera reads dark on light. */}
      <rect width={drawn.size} height={drawn.size} rx={Math.min(2, margin / 2)} className="fill-white" />
      <path d={drawn.path} className="fill-black" />
    </svg>
  );
}
