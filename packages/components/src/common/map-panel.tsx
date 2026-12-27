import { XIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "../lib/utils";
import { useKitWords } from "../lib/words";
import { Button } from "../ui/button";

/*
 * What a page says beside the MapView that fills it: the numbers of an answer
 * that the map draws, or a thing that somebody looks at for longer than the
 * card on the map lets them. At the right of the map, and under it on a phone,
 * where it scrolls before it takes half of the screen from the map.
 *
 *   <PageWrapper padded={false} bodyClassName="flex flex-col md:flex-row">
 *     <MapView className="h-auto min-h-0 flex-1 rounded-none border-0" … />
 *     <MapPanel label="Suyun yolu" title="KB4" description="Baca" onClose={close}>
 *       …
 *     </MapPanel>
 *   </PageWrapper>
 */

/** A panel beside the map of a whole page, under it on a phone: a title with a close button, and a body that scrolls. */
export function MapPanel({
  label,
  title,
  description,
  onClose,
  closeLabel: ownCloseLabel,
  className,
  children,
  ...props
}: Omit<ComponentProps<"aside">, "title"> & {
  /** What the panel is for, for screen readers: its title names the thing that it is about now. */
  label: string;
  /** In one line, such as the name of the thing or the way to it. */
  title: ReactNode;
  /** A quiet line under the title. */
  description?: ReactNode;
  onClose: () => void;
  closeLabel?: string;
}) {
  const say = useKitWords();
  const closeLabel = ownCloseLabel ?? say("Kapat");
  return (
    <aside
      data-slot="map-panel"
      aria-label={label}
      className={cn(
        "relative flex shrink-0 flex-col gap-4 overflow-y-auto overscroll-contain bg-card p-4 *:shrink-0 max-md:max-h-[45dvh] max-md:border-t md:w-80 md:border-l",
        className,
      )}
      {...props}
    >
      <div data-slot="map-panel-header" className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">{title}</div>
          {description ? <div className="text-muted-foreground text-xs">{description}</div> : null}
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={closeLabel}
          title={closeLabel}
          onClick={onClose}
          className="-mt-1 -mr-1 shrink-0"
        >
          <XIcon aria-hidden />
        </Button>
      </div>
      {children}
    </aside>
  );
}
