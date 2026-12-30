import { type ComponentProps, useId } from "react";
import type { MapKind, MapLayer } from "../lib/map-shapes";
import { cn } from "../lib/utils";
import { MapSign } from "./map-sign";

/*
 * The key of a map: what its colours, patterns and pictograms mean, by layer.
 * A MapView opens it with a button of its own as soon as one of its layers names
 * its `kinds`; it can also stand beside a map or on a printed page.
 *
 *   <MapKey layers={layers} />
 */

/** The kinds that the shown layers of a map name, each with its sign. Nothing without one. */
export function MapKey({
  layers,
  className,
  ...props
}: ComponentProps<"div"> & { layers: readonly MapLayer[] }) {
  const id = useId();
  const named = namedLayers(layers);
  if (named.length === 0) return null;
  return (
    <div data-slot="map-key" className={cn("@container grid gap-3", className)} {...props}>
      {named.map(({ id: layer, label, kinds = [], color, mark, pattern, icon }, at) => (
        <section
          key={layer}
          aria-labelledby={saysName(label, kinds) ? undefined : `${id}-${at}`}
          className="grid gap-1.5"
        >
          {saysName(label, kinds) ? null : (
            <h3 id={`${id}-${at}`} className="font-medium text-muted-foreground text-xs">
              {label}
            </h3>
          )}
          <ul className="grid gap-x-4 gap-y-1 @xs:grid-cols-2">
            {kinds.map((kind) => (
              <li key={kind.label} className="flex min-w-0 items-center gap-2 text-sm">
                {/* All names stand under one another, beside a wide field and beside a small dot. */}
                <span className="grid w-8 shrink-0 place-items-center">
                  <MapSign
                    wide
                    mark={kind.mark ?? mark}
                    color={kind.color ?? color}
                    pattern={kind.pattern ?? pattern}
                    icon={kind.icon ?? icon}
                  />
                </span>
                <span className="min-w-0 break-words leading-tight">{kind.label}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Whether the only kind of a layer has its name, such as "Su", which nobody needs to read twice. */
const saysName = (label: string, kinds: readonly MapKind[]) =>
  kinds.length === 1 && kinds[0]?.label === label;

/** The layers that a key has something to say about. */
export const namedLayers = (layers: readonly MapLayer[]) =>
  layers.filter(({ hidden, kinds }) => !hidden && kinds && kinds.length > 0);
