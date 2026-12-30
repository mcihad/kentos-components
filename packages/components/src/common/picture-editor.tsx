import {
  CropIcon,
  EyeOffIcon,
  ImageOffIcon,
  type LucideIcon,
  MessageSquareTextIcon,
  MousePointer2Icon,
  MoveUpRightIcon,
  PencilIcon,
  Redo2Icon,
  SquareIcon,
  Trash2Icon,
  Undo2Icon,
} from "lucide-react";
import {
  type ComponentProps,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  boxBetween,
  boxInside,
  isTiny,
  type MarkHandle,
  type MarkSetting,
  type MarkShape,
  markBox,
  markColors,
  markHandles,
  markShapes,
  markUnit,
  moveInside,
  moveMark,
  newMarkId,
  noteLayout,
  noteNumbers,
  noteSizes,
  numberColor,
  type PictureBox,
  type PictureDrawing,
  type PictureMark,
  type PicturePoint,
  pointInside,
  resizeMark,
  textMeasure,
} from "../lib/picture-marks";
import { type DragStep, startPointerDrag } from "../lib/pointer-drag";
import { matchesShortcut } from "../lib/shortcut";
import { useIsNarrow } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import { type KitSay, useKitWords } from "../lib/words";
import { Skeleton } from "../ui/skeleton";
import { Toolbar, ToolbarButton, ToolbarGroup, ToolbarToggleGroup, ToolbarToggleItem } from "./toolbar";

/*
 * A picture on which somebody shows what they mean: a line of a pen, an arrow,
 * a frame, a note with its number, a cover over what nobody else should see,
 * and a crop. The picture itself stays as it is; what is drawn is plain data
 * (lib/picture-marks), and `drawPicture` makes the finished file of both.
 *
 *   const [drawing, setDrawing] = useState(emptyDrawing);
 *   <PictureEditor picture={file} value={drawing} onValueChange={setDrawing} />
 *   const finished = await drawPicture(file, drawing);
 */

type Tool = "select" | "pen" | "arrow" | "frame" | "note" | "cover" | "crop";
type NoteMark = Extract<PictureMark, { kind: "note" }>;
type Shown = { url: string; width: number; height: number };

const colors: readonly string[] = Object.values(markColors);

const toolsOf = (say: KitSay): readonly { tool: Tool; label: string; icon: LucideIcon }[] => [
  { tool: "select", label: say("Seç"), icon: MousePointer2Icon },
  { tool: "pen", label: say("Kalem"), icon: PencilIcon },
  { tool: "arrow", label: say("Ok"), icon: MoveUpRightIcon },
  { tool: "frame", label: say("Çerçeve"), icon: SquareIcon },
  { tool: "note", label: say("Not"), icon: MessageSquareTextIcon },
  { tool: "cover", label: say("Gizle"), icon: EyeOffIcon },
  { tool: "crop", label: say("Kırp"), icon: CropIcon },
];

const colorsOf = (say: KitSay): readonly { value: string; label: string }[] => [
  { value: markColors.red, label: say("Kırmızı") },
  { value: markColors.yellow, label: say("Sarı") },
  { value: markColors.green, label: say("Yeşil") },
  { value: markColors.blue, label: say("Mavi") },
];

/** The dot of a colour, as the icon of its button. */
const dots = new Map(
  colors.map((color) => [
    color,
    ({ className }: { className?: string }) => (
      <span
        aria-hidden
        className={cn("size-4 rounded-full ring-1 ring-foreground/15 forced-color-adjust-none", className)}
        style={{ background: color }}
      />
    ),
  ]),
);

/** The picture at an address of its own, with its size; `null` while it loads, "failed" when it is no picture. */
function useShown(picture: Blob): Shown | "failed" | null {
  const [shown, setShown] = useState<{ of: Blob; as: Shown | "failed" } | null>(null);
  useEffect(() => {
    let isGone = false;
    const url = URL.createObjectURL(picture);
    const show = (as: Shown | "failed") => {
      if (!isGone) setShown({ of: picture, as });
    };
    const image = new Image();
    image.src = url;
    const loaded = image.decode().then(
      () => show({ url, width: image.naturalWidth, height: image.naturalHeight }),
      () => show("failed"),
    );
    return () => {
      isGone = true;
      // An address that is gone while its picture still loads is an error in the console.
      loaded.then(() => URL.revokeObjectURL(url));
    };
  }, [picture]);
  return shown?.of === picture ? shown.as : null;
}

/** A picture to draw on: pen, arrow, frame, numbered note, cover and crop, with undo. The value is what was drawn. */
export function PictureEditor({
  picture,
  value,
  onValueChange,
  actions,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children" | "onChange"> & {
  /** The picture, which stays as it is. */
  picture: Blob;
  value: PictureDrawing;
  onValueChange: (value: PictureDrawing) => void;
  /** Controls at the end of the tools, such as a button that takes another picture. */
  actions?: ReactNode;
}) {
  const say = useKitWords();
  const shown = useShown(picture);
  return (
    <div
      data-slot="picture-editor"
      className={cn("flex min-h-0 min-w-0 flex-1 flex-col", className)}
      {...props}
    >
      {shown === null || shown === "failed" ? (
        <div className="grid min-h-60 flex-1 place-items-center bg-(--surface-muted) p-4">
          {shown ? (
            <p role="alert" className="flex items-center gap-2 text-muted-foreground text-sm">
              <ImageOffIcon aria-hidden className="size-5" />
              {say("Bu dosya resim olarak açılamadı.")}
            </p>
          ) : (
            <Skeleton className="aspect-video w-full max-w-3xl" />
          )}
        </div>
      ) : (
        <Surface
          key={shown.url}
          shown={shown}
          value={value}
          onValueChange={onValueChange}
          actions={actions}
        />
      )}
    </div>
  );
}

function Surface({
  shown,
  value,
  onValueChange,
  actions,
}: {
  shown: Shown;
  value: PictureDrawing;
  onValueChange: (value: PictureDrawing) => void;
  actions: ReactNode;
}) {
  const say = useKitWords();
  const { marks, crop } = value;
  const [tool, setTool] = useState<Tool>("pen");
  const [color, setColor] = useState<string>(markColors.red);
  const [selected, setSelected] = useState<string | null>(null);
  /** What a drag draws, moves, or cuts right now. */
  const [draft, setDraft] = useState<PictureMark | null>(null);
  const [cut, setCut] = useState<PictureBox | null>(null);
  /** The note whose words are being typed; it is part of the picture once they are there. */
  const [writing, setWriting] = useState<NoteMark | null>(null);
  const [history, setHistory] = useState<{ past: PictureDrawing[]; future: PictureDrawing[] }>({
    past: [],
    future: [],
  });
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const bar = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const surface = useRef<SVGSVGElement>(null);
  /** A note that was chosen already when somebody pressed it. */
  const pressedAgain = useRef<NoteMark | null>(null);
  const labelled = !useIsNarrow(bar, 48);
  const measure = useMemo(() => textMeasure(), []);
  const id = useId();

  useEffect(() => {
    const box = stage.current;
    if (!box) return;
    const watch = new ResizeObserver(([entry]) => {
      if (entry) setRoom({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    watch.observe(box);
    return () => watch.disconnect();
  }, []);

  const whole: PictureBox = { x: 0, y: 0, width: shown.width, height: shown.height };
  // Somebody who cuts sees all of the picture again, and may take another part of it.
  const frame = tool === "crop" ? whole : (crop ?? whole);
  const setting: MarkSetting = { frame, measure };
  const unit = markUnit(frame);
  // A small part is not blown up beyond twice its size.
  const scale = Math.max(0, Math.min(room.width / frame.width, room.height / frame.height, 2));

  const isKnown = draft !== null && marks.some(({ id: known }) => known === draft.id);
  const drawn = [
    ...marks.map((mark) => (draft?.id === mark.id ? draft : mark)),
    ...(draft && !isKnown ? [draft] : []),
  ].filter(({ id: known }) => known !== writing?.id);
  const numbers = noteNumbers(marks);
  const numberOf = (mark: string) => numbers.get(mark) ?? numbers.size + 1;
  const chosen = drawn.find((mark) => mark.id === selected);

  const change = (next: PictureDrawing) => {
    setHistory(({ past }) => ({ past: [...past, value], future: [] }));
    onValueChange(next);
  };
  const keep = (mark: PictureMark) =>
    change({
      ...value,
      marks: marks.some((known) => known.id === mark.id)
        ? marks.map((known) => (known.id === mark.id ? mark : known))
        : [...marks, mark],
    });
  const remove = (mark: string) => {
    setSelected(null);
    change({ ...value, marks: marks.filter((known) => known.id !== mark) });
  };
  const undo = () => {
    const last = history.past.at(-1);
    if (!last) return;
    setSelected(null);
    setHistory({ past: history.past.slice(0, -1), future: [value, ...history.future] });
    onValueChange(last);
  };
  const redo = () => {
    const [next, ...future] = history.future;
    if (!next) return;
    setSelected(null);
    setHistory({ past: [...history.past, value], future });
    onValueChange(next);
  };
  const take = (next: Tool) => {
    setTool(next);
    setSelected(null);
  };
  const paint = (next: string) => {
    setColor(next);
    if (chosen && "color" in chosen && chosen.color !== next) keep({ ...chosen, color: next });
  };

  /** Ends the typing of a note: without words nothing stays of it. */
  const written = () => {
    if (!writing) return;
    setWriting(null);
    const before = marks.find((mark) => mark.id === writing.id);
    const text = writing.text.trim();
    if (!text) {
      if (before) remove(before.id);
      return;
    }
    if (before?.kind !== "note" || before.text !== text) keep({ ...writing, text });
  };
  const write = (mark: NoteMark) => {
    setSelected(null);
    setWriting(mark);
  };

  const placeOf = ({ x, y }: { x: number; y: number }): PicturePoint => {
    const box = surface.current?.getBoundingClientRect();
    if (!box?.width || !box.height) return [frame.x, frame.y];
    return pointInside(
      [
        frame.x + ((x - box.left) / box.width) * frame.width,
        frame.y + ((y - box.top) / box.height) * frame.height,
      ],
      frame,
    );
  };

  /** Follows a drag that makes a mark, and keeps what it made. */
  const draw = (
    event: PointerEvent,
    make: (step: DragStep) => PictureMark,
    { threshold, onClick }: { threshold?: number; onClick?: () => void } = {},
  ) => {
    let last: PictureMark | null = null;
    startPointerDrag(event, {
      threshold,
      onMove: (step) => {
        last = make(step);
        setDraft(last);
      },
      onEnd: () => {
        setDraft(null);
        if (!last || isTiny(last, unit)) return;
        keep(last);
        if (last.kind !== "pen") setSelected(last.id);
      },
      onCancel: () => setDraft(null),
      onClick,
    });
  };

  const press = (event: PointerEvent<SVGSVGElement>) => {
    if (event.button !== 0 || !event.isPrimary) return;
    const start = placeOf({ x: event.clientX, y: event.clientY });
    const target = event.target as Element;
    const handle = target.closest<SVGElement>("[data-handle]")?.dataset.handle as MarkHandle | undefined;
    if (handle && chosen) {
      draw(event, (step) => resizeMark(chosen, handle, placeOf(step)));
      return;
    }
    const pressed = marks.find((mark) => mark.id === target.closest<SVGElement>("[data-mark]")?.dataset.mark);
    if (pressed) {
      const wasChosen = pressed.id === selected;
      setSelected(pressed.id);
      const box = markBox(pressed, setting);
      draw(
        event,
        (step) => {
          const [x, y] = placeOf(step);
          return moveMark(pressed, ...moveInside(box, frame, x - start[0], y - start[1]));
        },
        {
          onClick: () => {
            if (wasChosen && pressed.kind === "note") pressedAgain.current = pressed;
          },
        },
      );
      return;
    }
    setSelected(null);
    const fresh = newMarkId(marks);
    switch (tool) {
      case "pen": {
        const points: PicturePoint[] = [start];
        draw(
          event,
          ({ through }) => {
            for (const place of through) {
              const [point, before] = [placeOf(place), points.at(-1) ?? start];
              if (Math.hypot(point[0] - before[0], point[1] - before[1]) >= 1.5 * unit) points.push(point);
            }
            return { id: fresh, kind: "pen", color, points: [...points] };
          },
          { threshold: 0, onClick: () => keep({ id: fresh, kind: "pen", color, points }) },
        );
        return;
      }
      case "arrow":
        draw(event, (step) => ({ id: fresh, kind: "arrow", color, from: start, to: placeOf(step) }));
        return;
      case "frame":
        draw(event, (step) => ({ id: fresh, kind: "frame", color, box: boxBetween(start, placeOf(step)) }));
        return;
      case "cover":
        draw(event, (step) => ({ id: fresh, kind: "cover", box: boxBetween(start, placeOf(step)) }));
        return;
      case "crop": {
        let last: PictureBox | null = null;
        startPointerDrag(event, {
          onMove: (step) => {
            last = boxBetween(start, placeOf(step));
            setCut(last);
          },
          onEnd: () => {
            setCut(null);
            const part = last && boxInside(last, whole);
            if (!part || part.width < 24 * unit || part.height < 24 * unit) return;
            change({
              ...value,
              crop: {
                x: Math.floor(part.x),
                y: Math.floor(part.y),
                width: Math.ceil(part.width),
                height: Math.ceil(part.height),
              },
            });
            take("select");
          },
          onCancel: () => setCut(null),
        });
      }
    }
  };

  /** A mark in the middle, for somebody who draws with the keyboard and then moves it with the arrows. */
  const drawInMiddle = () => {
    const [x, y] = [frame.x + frame.width / 2, frame.y + frame.height / 2];
    const [w, h] = [frame.width / 6, frame.height / 6];
    const box = { x: x - w, y: y - h, width: 2 * w, height: 2 * h };
    const fresh = newMarkId(marks);
    if (tool === "note") return write({ id: fresh, kind: "note", color, at: [x, y], text: "" });
    const mark: PictureMark | null =
      tool === "frame"
        ? { id: fresh, kind: "frame", color, box }
        : tool === "cover"
          ? { id: fresh, kind: "cover", box }
          : tool === "arrow"
            ? { id: fresh, kind: "arrow", color, from: [x - w, y + h], to: [x, y] }
            : null;
    if (!mark) return;
    keep(mark);
    setSelected(mark.id);
  };

  const keys = (event: KeyboardEvent) => {
    if (writing) return;
    const done = (action: () => void) => {
      event.preventDefault();
      event.stopPropagation();
      action();
    };
    if (matchesShortcut(event, "mod+z")) return done(undo);
    if (matchesShortcut(event, "mod+y") || matchesShortcut(event, "mod+shift+z")) return done(redo);
    // The other keys belong to the control that has the focus, such as a tool.
    if (!surface.current?.contains(event.target as Node)) return;
    if (!chosen) {
      if (event.key === "Enter" && event.target === surface.current) done(drawInMiddle);
      return;
    }
    const way: Record<string, PicturePoint> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const [dx, dy] = way[event.key] ?? [0, 0];
    if (dx || dy) {
      const step = (event.shiftKey ? 20 : 4) * unit;
      return done(() =>
        keep(moveMark(chosen, ...moveInside(markBox(chosen, setting), frame, dx * step, dy * step))),
      );
    }
    if (event.key === "Delete" || event.key === "Backspace") done(() => remove(chosen.id));
    else if (event.key === "Escape") done(() => setSelected(null));
    else if (event.key === "Enter" && chosen.kind === "note") done(() => write(chosen));
  };

  const kindName: Record<PictureMark["kind"], string> = {
    pen: say("Çizgi"),
    arrow: say("Ok"),
    frame: say("Çerçeve"),
    note: say("Not"),
    cover: say("Gizlenen yer"),
  };
  /** A length on the screen, in pixels of the picture. */
  const onScreen = (pixels: number) => (scale > 0 ? pixels / scale : 0);
  const left = cut ?? (tool === "crop" ? crop : null);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the shortcuts of an editor work wherever in it the focus is.
    <div className="flex min-h-0 flex-1 flex-col" onKeyDown={keys}>
      <div ref={bar} className="flex items-start gap-2 border-b bg-card px-2 py-1.5 sm:px-3">
        {/* With little room the colours go on in a second row, and nothing hides behind a button. */}
        <Toolbar
          aria-label={say("Çizim araçları")}
          framed={false}
          className="h-auto min-w-0 flex-1 flex-wrap gap-x-3 gap-y-1 max-md:overflow-visible md:h-auto *:h-auto *:flex-wrap [&_button]:h-[max(var(--control-h-sm),2.25rem)] md:[&_button]:h-(--control-h-sm)"
        >
          <ToolbarToggleGroup
            type="single"
            value={tool}
            onValueChange={(next) => (next ? take(next as Tool) : undefined)}
            aria-label={say("Araçlar")}
          >
            {toolsOf(say).map(({ tool: name, label, icon }) => (
              <ToolbarToggleItem key={name} value={name} icon={icon} label={label} showLabel={labelled} />
            ))}
          </ToolbarToggleGroup>
          <ToolbarToggleGroup
            type="single"
            value={color}
            onValueChange={(next) => (next ? paint(next) : undefined)}
            aria-label={say("Renk")}
          >
            {colorsOf(say).map(({ value: one, label }) => (
              <ToolbarToggleItem key={one} value={one} icon={dots.get(one)} label={label} />
            ))}
          </ToolbarToggleGroup>
          <ToolbarGroup className="ml-auto">
            <ToolbarButton
              icon={Undo2Icon}
              label={say("Geri al")}
              disabled={history.past.length === 0}
              onClick={undo}
            />
            <ToolbarButton
              icon={Redo2Icon}
              label={say("Yinele")}
              disabled={history.future.length === 0}
              onClick={redo}
            />
            <ToolbarButton
              icon={Trash2Icon}
              label={say("Sil")}
              tone="danger"
              disabled={!chosen}
              onClick={() => (chosen ? remove(chosen.id) : undefined)}
            />
          </ToolbarGroup>
        </Toolbar>
        {actions}
      </div>
      <div className="flex min-h-60 flex-1 bg-(--surface-muted) p-3 sm:p-4">
        <div ref={stage} className="relative grid min-h-0 min-w-0 flex-1 place-items-center">
          {scale > 0 ? (
            <div
              className="absolute shadow-(--shadow-md) ring-1 ring-black/10"
              style={{ width: frame.width * scale, height: frame.height * scale }}
            >
              {/* biome-ignore lint/a11y/useSemanticElements: a drawing with controls in it is no fieldset. */}
              {/* biome-ignore lint/a11y/useKeyWithClickEvents: the keys belong to the whole editor, see `keys`. */}
              <svg
                ref={surface}
                role="group"
                aria-label={say("Resim")}
                aria-describedby={`${id}-help`}
                // biome-ignore lint/a11y/noNoninteractiveTabindex: somebody draws on it with the keyboard as well.
                tabIndex={0}
                data-slot="picture-editor-surface"
                viewBox={`${frame.x} ${frame.y} ${frame.width} ${frame.height}`}
                onPointerDown={press}
                onClick={(event) => {
                  // The words of a note open with the click after a press: only that opens the keyboard of a phone.
                  const again = pressedAgain.current;
                  pressedAgain.current = null;
                  if (again) return write(again);
                  const target = event.target as Element;
                  if (tool !== "note" || writing || target.closest("[data-mark],[data-handle]")) return;
                  write({
                    id: newMarkId(marks),
                    kind: "note",
                    color,
                    at: placeOf({ x: event.clientX, y: event.clientY }),
                    text: "",
                  });
                }}
                className={cn(
                  "block size-full select-none bg-white outline-none focus-visible:shadow-(--focus-shadow)",
                  tool === "select" ? "touch-manipulation" : "cursor-crosshair touch-none",
                )}
              >
                <image href={shown.url} width={shown.width} height={shown.height} />
                {drawn.map((mark) => (
                  <Mark
                    key={mark.id}
                    mark={mark}
                    setting={{ ...setting, number: numberOf(mark.id) }}
                    name={
                      mark.kind === "note"
                        ? `${kindName.note} ${numberOf(mark.id)}: ${mark.text}`
                        : kindName[mark.kind]
                    }
                    isChosen={mark.id === selected}
                    // With a tool in hand only the last mark can be taken, so that another one may begin on an older one.
                    isGrabbable={tool === "select" || (mark.id === selected && tool !== "pen")}
                    reach={onScreen(14)}
                    onFocus={() => setSelected(mark.id)}
                  />
                ))}
                {chosen && !draft ? <Handles mark={chosen} setting={setting} onScreen={onScreen} /> : null}
                {left ? (
                  <path
                    data-slot="picture-editor-cut"
                    fillRule="evenodd"
                    d={`M0 0H${whole.width}V${whole.height}H0ZM${left.x} ${left.y}h${left.width}v${left.height}h${-left.width}Z`}
                    className="pointer-events-none fill-black/50 stroke-white"
                    strokeWidth={1.5}
                    vectorEffect="non-scaling-stroke"
                  />
                ) : null}
              </svg>
              {writing ? (
                <NoteField
                  note={writing}
                  number={numberOf(writing.id)}
                  setting={setting}
                  scale={scale}
                  onValueChange={(text) => setWriting({ ...writing, text })}
                  onDone={() => {
                    written();
                    surface.current?.focus({ preventScroll: true });
                  }}
                  onLeave={written}
                />
              ) : null}
            </div>
          ) : null}
          <p id={`${id}-help`} className="sr-only">
            {say("Enter seçili aracı resmin ortasına koyar, ok tuşları taşır, Delete siler.")}
          </p>
        </div>
      </div>
    </div>
  );
}

const Shape = ({ shape }: { shape: MarkShape }) =>
  shape.kind === "path" ? (
    <path
      d={shape.path}
      fill={shape.fill ?? "none"}
      stroke={shape.stroke}
      strokeWidth={shape.width}
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity={shape.opacity}
    />
  ) : (
    <text
      x={shape.x}
      y={shape.y}
      fill={shape.fill}
      fontSize={shape.size}
      fontWeight={shape.weight}
      textAnchor={shape.anchor}
    >
      {/* The space keeps the number and the lines of a note apart for a reader of the words; it is never drawn. */}
      {`${shape.text} `}
    </text>
  );

function Mark({
  mark,
  setting,
  name,
  isChosen,
  isGrabbable,
  reach,
  onFocus,
}: {
  mark: PictureMark;
  setting: MarkSetting;
  name: string;
  isChosen: boolean;
  isGrabbable: boolean;
  /** How far around a line a pointer still finds it. */
  reach: number;
  onFocus: () => void;
}) {
  const shapes = markShapes(mark, setting);
  const outline = shapes[0];
  const box = markBox(mark, setting);
  return (
    // biome-ignore lint/a11y/useSemanticElements: a drawing holds no HTML button.
    <g
      role="button"
      aria-label={name}
      aria-pressed={isChosen}
      tabIndex={isGrabbable ? 0 : -1}
      data-mark={isGrabbable ? mark.id : undefined}
      onFocus={isGrabbable ? onFocus : undefined}
      className={cn("outline-none", isGrabbable ? "cursor-move touch-none" : "pointer-events-none")}
    >
      {shapes.map((shape, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the shapes of a mark always come in the same order.
        <Shape key={i} shape={shape} />
      ))}
      {isGrabbable && outline?.kind === "path" ? (
        <path
          d={outline.path}
          fill={outline.fill ? "transparent" : "none"}
          stroke="transparent"
          strokeWidth={Math.max(reach, outline.width ?? 0)}
          pointerEvents={outline.fill ? "all" : "stroke"}
        />
      ) : null}
      {isChosen && isGrabbable ? (
        <rect x={box.x} y={box.y} width={box.width} height={box.height} fill="transparent" />
      ) : null}
    </g>
  );
}

const cursors: Record<MarkHandle, string> = {
  nw: "cursor-nwse-resize",
  se: "cursor-nwse-resize",
  ne: "cursor-nesw-resize",
  sw: "cursor-nesw-resize",
  from: "cursor-crosshair",
  to: "cursor-crosshair",
};

/** The handles of the chosen mark, or a thin line around one that has none. */
function Handles({
  mark,
  setting,
  onScreen,
}: {
  mark: PictureMark;
  setting: MarkSetting;
  onScreen: (pixels: number) => number;
}) {
  const handles = markHandles(mark);
  const { x, y, width, height } = markBox(mark, setting);
  const gap = onScreen(3);
  if (!handles.length)
    return (
      <rect
        x={x - gap}
        y={y - gap}
        width={width + 2 * gap}
        height={height + 2 * gap}
        rx={onScreen(4)}
        fill="none"
        strokeWidth={1.5}
        strokeDasharray="4 3"
        vectorEffect="non-scaling-stroke"
        className="pointer-events-none stroke-(--ring)"
      />
    );
  return handles.map(({ handle, at: [cx, cy] }) => (
    <g key={handle} data-handle={handle} className={cn("touch-none", cursors[handle])}>
      <circle cx={cx} cy={cy} r={onScreen(14)} fill="transparent" />
      <circle
        cx={cx}
        cy={cy}
        r={onScreen(5)}
        strokeWidth={2}
        vectorEffect="non-scaling-stroke"
        className="fill-white stroke-(--ring)"
      />
    </g>
  ));
}

/** The words of a note while somebody types them, where the note will stand. */
function NoteField({
  note,
  number,
  setting,
  scale,
  onValueChange,
  onDone,
  onLeave,
}: {
  note: NoteMark;
  number: number;
  setting: MarkSetting;
  scale: number;
  onValueChange: (text: string) => void;
  onDone: () => void;
  onLeave: () => void;
}) {
  const say = useKitWords();
  const field = useRef<HTMLTextAreaElement>(null);
  const { frame } = setting;
  const { text: size, line, badge, corner, start, end, width: most } = noteSizes;
  const unit = markUnit(frame) * scale;
  const { lines } = noteLayout(note, setting);
  const [x, y] = [(note.at[0] - frame.x) * scale, (note.at[1] - frame.y) * scale];
  const [toRight, toLeft] = [frame.width * scale - x, x].map((room) => room - (start + end) * unit) as [
    number,
    number,
  ];
  const isBefore = toRight < most * unit && toLeft > toRight;
  const width = (corner + start + end) * unit + Math.min(most * unit, Math.max(toRight, toLeft));
  // The focus comes in the same moment as the press, or a phone does not open its keyboard.
  useEffect(() => {
    const now = field.current;
    now?.focus({ preventScroll: true });
    now?.setSelectionRange(now.value.length, now.value.length);
  }, []);
  return (
    <div
      data-slot="picture-editor-note"
      className={cn(
        "absolute flex items-start bg-white text-black shadow-(--shadow-lg)",
        isBefore && "flex-row-reverse",
      )}
      style={{
        [isBefore ? "right" : "left"]: isBefore ? frame.width * scale - x - corner * unit : x - corner * unit,
        top: y - corner * unit,
        width,
        borderRadius: corner * unit,
        boxShadow: `0 0 0 ${1.5 * unit}px ${note.color}`,
        padding: (corner - badge) * unit,
      }}
    >
      <span
        aria-hidden
        className="grid shrink-0 place-items-center rounded-full font-bold leading-none"
        style={{
          width: 2 * badge * unit,
          height: 2 * badge * unit,
          fontSize: 12 * unit,
          background: note.color,
          color: numberColor(note.color),
        }}
      >
        {number}
      </span>
      <textarea
        ref={field}
        aria-label={say("Not {0}", number)}
        placeholder={say("Notunuzu yazın")}
        value={note.text}
        rows={Math.max(1, lines.length)}
        maxLength={300}
        onChange={(event) => onValueChange(event.target.value)}
        onBlur={onLeave}
        onKeyDown={(event) => {
          const isDone = event.key === "Escape" || (event.key === "Enter" && !event.shiftKey);
          if (!isDone) return;
          // Escape ends the note, and not the window around the picture.
          event.preventDefault();
          event.stopPropagation();
          onDone();
        }}
        className="relative min-w-0 flex-1 resize-none overflow-hidden bg-transparent font-medium outline-none placeholder:text-black/45"
        style={{
          fontSize: size * unit,
          lineHeight: `${line * unit}px`,
          marginInline: `${(start - badge) * unit}px ${(end - corner + badge) * unit}px`,
        }}
      />
    </div>
  );
}
