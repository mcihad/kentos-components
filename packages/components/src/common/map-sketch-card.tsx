import { TriangleAlertIcon, Undo2Icon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "../lib/utils";
import { useKitWords } from "../lib/words";
import { Button } from "../ui/button";

/*
 * What stands on a MapView while somebody draws on it, in the place of the card
 * of a chosen shape: what they draw, what the next press does or what they have
 * so far, and the way on and out. The application writes these words, because
 * only it knows what a place on a line means.
 *
 *   <MapView
 *     sketch={sketch}
 *     onSketchChange={(places) => setSketch({ ...sketch, places })}
 *     card={
 *       <MapSketchCard
 *         title="Vana ekle"
 *         status="Vananın yerine basın."
 *         onCancel={end}
 *         action={<Button size="sm" disabled={!place} onClick={next}>İleri</Button>}
 *       />
 *     }
 *   />
 */

/** The `card` of a `MapView` with a `sketch`: what somebody draws, what they have so far, and the buttons that end it. */
export function MapSketchCard({
  title,
  status,
  problem,
  onCancel,
  onUndo,
  undoDisabled = false,
  action,
  cancelLabel: ownCancelLabel,
  undoLabel: ownUndoLabel,
  className,
  children,
  ...props
}: Omit<ComponentProps<"div">, "title"> & {
  /** What somebody draws, such as "Vana ekle". */
  title: ReactNode;
  /** What the next press does, or what is drawn so far. It keeps the room of two lines, so the buttons stay where they are. */
  status: ReactNode;
  /** Why the drawing cannot stay as it is. It stands in the place of `status`. */
  problem?: ReactNode;
  onCancel: () => void;
  /** Takes the last step back, for a line of several corners. */
  onUndo?: () => void;
  undoDisabled?: boolean;
  /** The button that goes on with the drawing. */
  action?: ReactNode;
  cancelLabel?: string;
  undoLabel?: string;
}) {
  const say = useKitWords();
  const cancelLabel = ownCancelLabel ?? say("Vazgeç");
  const undoLabel = ownUndoLabel ?? say("Geri al");
  return (
    <div data-slot="map-sketch-card" className={cn("grid gap-3", className)} {...props}>
      <div className="grid gap-0.5">
        <p className="font-semibold text-strong">{title}</p>
        <output className="flex min-h-10 gap-1.5 text-muted-foreground text-sm leading-5">
          {problem ? (
            <>
              <TriangleAlertIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-(--status-warning-fg)" />
              <span className="min-w-0 text-(--status-warning-fg)">{problem}</span>
            </>
          ) : (
            <span className="min-w-0">{status}</span>
          )}
        </output>
      </div>
      {children}
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={onCancel}>
          {cancelLabel}
        </Button>
        {onUndo ? (
          <Button variant="ghost" size="sm" disabled={undoDisabled} onClick={onUndo}>
            <Undo2Icon aria-hidden />
            {undoLabel}
          </Button>
        ) : null}
        {action ? <div className="ml-auto">{action}</div> : null}
      </div>
    </div>
  );
}
