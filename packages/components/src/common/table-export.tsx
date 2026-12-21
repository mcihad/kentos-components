import {
  CheckIcon,
  DownloadIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  type LucideIcon,
  SheetIcon,
  TablePropertiesIcon,
  XIcon,
} from "lucide-react";
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { formatNumber } from "../lib/format";
import { saveFile } from "../lib/save-file";
import { type TableFileFormat, type TableFileValue, tableFile, tableFileName } from "../lib/table-file";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";
import { ActionMenu, type MenuEntry } from "./action-menu";
import { Spinner } from "./spinner";

/*
 * "Dışa aktar": saves what a table lists as an Excel, OpenOffice, CSV or text file, made in the
 * browser. DataTable has it in its footer by itself; use it directly for a list of another kind.
 *
 *   <TableExport
 *     title="Abonelikler"
 *     columns={["Abone", "Tüketim"]}
 *     scopes={[{ id: "all", label: "Tüm kayıtlar", count: rows.length,
 *       rows: () => rows.map((r) => [r.name, r.usage]) }]}
 *   />
 */

/** How a long load reports back and hears that the user stopped it. */
export type TableExportLoad = {
  signal: AbortSignal;
  /** Shown beside the button: "300 / 1.245". */
  onProgress: (done: number, total?: number) => void;
};

/** A choice of records for the file: those on the screen, or all that the list holds. */
export type TableExportScope = {
  id: "shown" | "all";
  label: string;
  /** How many records; left out where nobody knows before they are loaded. */
  count?: number;
  /** The most records that it can bring; with more the choice is off, and the menu asks to narrow the list. */
  limit?: number;
  /** The values of the rows, in the order of the columns. The message of a plain `Error` shows as it is, so make it Turkish. */
  rows: (load: TableExportLoad) => TableExportRows | Promise<TableExportRows>;
};

type TableExportRows = readonly (readonly TableFileValue[])[];

/** What an export takes out of the application, for `onExport`. */
export type TableExportInfo = {
  title: string;
  fileName: string;
  format: TableFileFormat;
  scope: "shown" | "all";
  /** The number of records in the file. */
  count: number;
  columns: readonly string[];
};

/**
 * Runs before the file is saved, such as to record the export; when it fails, no file is saved. Once it is done, the file
 * is saved in any case, so the record is true. The stop button aborts `signal`, for a handler that waits before it records.
 */
export type TableExportHandler = (info: TableExportInfo, signal: AbortSignal) => void | Promise<void>;

const ExportContext = createContext<TableExportHandler | undefined>(undefined);

/** Gives every table below it the same `onExport`, unless a table has its own. */
export function TableExportProvider({
  onExport,
  children,
}: {
  onExport: TableExportHandler;
  children: ReactNode;
}) {
  return <ExportContext.Provider value={onExport}>{children}</ExportContext.Provider>;
}

const formats: { format: TableFileFormat; label: string; icon: LucideIcon }[] = [
  { format: "xlsx", label: "Excel", icon: FileSpreadsheetIcon },
  { format: "ods", label: "OpenOffice tablosu", icon: SheetIcon },
  { format: "csv", label: "CSV", icon: TablePropertiesIcon },
  { format: "txt", label: "Metin belgesi", icon: FileTextIcon },
];

const tooMany = (scope: TableExportScope) => scope.limit !== undefined && (scope.count ?? 0) > scope.limit;

const limitText = (limit = 0) =>
  `Bir dosyaya en çok ${formatNumber(limit)} kayıt sığar. Listeyi filtrelerle daraltın.`;

const nameOf = (scope: TableExportScope) =>
  scope.count === undefined ? scope.label : `${scope.label} (${formatNumber(scope.count)})`;

/**
 * A button whose menu saves the records of a list as a file: which records, then the kind of file.
 * While it loads the rest of a long list, it counts beside the button and can be stopped.
 */
export function TableExport({
  title,
  fileName = title,
  columns,
  scopes,
  onExport,
  disabled = false,
  iconOnly = false,
  mobile,
  className,
}: {
  /** What the file lists: the name of its sheet, the heading of the text document. */
  title: string;
  /** The name of the file, without the day and the ending that it gets; the title by default. */
  fileName?: string;
  /** The headers of the columns. */
  columns: readonly string[];
  /** One choice of records, or two; the last one that is not too long is chosen first. */
  scopes: readonly [TableExportScope, ...TableExportScope[]];
  onExport?: TableExportHandler;
  disabled?: boolean;
  /** Draws only the icon, where a phone has no room for the text. */
  iconOnly?: boolean;
  /** Forces the bottom sheet (true) or the dropdown (false). */
  mobile?: boolean;
  className?: string;
}) {
  const onEveryExport = useContext(ExportContext);
  const [chosen, setChosen] = useState<string>();
  const [work, setWork] = useState<{ done: number; total?: number } | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const running = useRef<AbortController | null>(null);

  useEffect(() => () => running.current?.abort(), []);
  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(null), 2500);
    return () => clearTimeout(timer);
  }, [saved]);

  const open = scopes.filter((scope) => !tooMany(scope));
  const scope = open.find((s) => s.id === chosen) ?? open.at(-1);
  const long = scopes.find(tooMany);

  const save = async (format: TableFileFormat) => {
    if (running.current || !scope) return;
    const control = new AbortController();
    running.current = control;
    setSaved(null);
    setWork({ done: 0 });
    try {
      const rows = await scope.rows({
        signal: control.signal,
        onProgress: (done, total) => setWork({ done, total }),
      });
      // A list without a count shows only now that it is too long.
      if (scope.limit !== undefined && rows.length > scope.limit) throw new Error(limitText(scope.limit));
      const name = tableFileName(fileName, format);
      const file = await tableFile(format, { title, columns, rows });
      control.signal.throwIfAborted();
      const info = { title, fileName: name, format, scope: scope.id, count: rows.length, columns };
      await (onExport ?? onEveryExport)?.(info, control.signal);
      saveFile(name, file);
      setSaved(name);
    } catch (error) {
      if (!control.signal.aborted) {
        // Only a plain Error was written for people; a TypeError and the like is a fault of the program.
        const written = error instanceof Error && error.name === "Error";
        if (!written) reportError(error);
        toast.error("Dosya hazırlanamadı", {
          description: written ? error.message : "Beklenmeyen bir hata oluştu.",
          // The records and columns of that moment, not those of the failed attempt.
          action: { label: "Yeniden dene", onClick: () => void latestSave.current(format) },
        });
      }
    } finally {
      running.current = null;
      setWork(null);
    }
  };

  const latestSave = useRef(save);
  latestSave.current = save;

  const entries: MenuEntry[] = [
    scopes.length > 1
      ? {
          type: "radio",
          label: "Kayıtlar",
          value: scope?.id ?? "",
          onValueChange: setChosen,
          options: scopes.map((s) => ({ value: s.id, label: nameOf(s), disabled: tooMany(s) })),
        }
      : { type: "label", label: nameOf(scopes[0]) },
    ...(long
      ? [
          {
            type: "label",
            label: limitText(long.limit),
          } satisfies MenuEntry,
        ]
      : []),
    { type: "separator" },
    ...formats.map(({ format, label, icon }) => ({
      label,
      icon,
      shortcut: `.${format}`,
      description: `.${format}`,
      disabled: !scope || work !== null,
      onSelect: () => void save(format),
    })),
  ];

  return (
    <div
      data-slot="table-export"
      data-saving={work !== null || undefined}
      className={cn("flex shrink-0 items-center gap-1", className)}
    >
      <ActionMenu
        entries={entries}
        title="Dışa aktar"
        align="start"
        mobile={mobile}
        contentClassName="w-60 [&_[data-slot$=label]]:whitespace-normal"
      >
        <Button
          variant="ghost"
          size={iconOnly ? "icon-sm" : "sm"}
          disabled={disabled}
          aria-label={iconOnly ? "Dışa aktar" : undefined}
          aria-busy={work !== null || undefined}
        >
          {work ? (
            <Spinner label={null} />
          ) : saved ? (
            <CheckIcon className="text-brand-ink" />
          ) : (
            <DownloadIcon />
          )}
          {iconOnly ? null : "Dışa aktar"}
        </Button>
      </ActionMenu>
      {work ? (
        <>
          <span role="status" className="text-muted-foreground text-xs tabular">
            {work.total === undefined
              ? "Hazırlanıyor…"
              : `${formatNumber(work.done)} / ${formatNumber(work.total)}`}
          </span>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Dışa aktarmayı durdur"
            title="Durdur"
            onClick={() => running.current?.abort()}
          >
            <XIcon />
          </Button>
        </>
      ) : null}
      <span role="status" className="sr-only">
        {saved ? `${saved} kaydedildi` : ""}
      </span>
    </div>
  );
}
