// biome-ignore-all lint/a11y/useSemanticElements: a windowed table is absolutely positioned divs; <table> layout cannot window rows and columns.
// biome-ignore-all lint/a11y/useFocusableInteractive: cells and headers are not widgets here; the check boxes inside them take focus.
import { ChevronRightIcon, LockIcon } from "lucide-react";
import {
  type ComponentProps,
  memo,
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  grantState,
  hasPermission,
  type Permission,
  type PermissionGrants,
  type PermissionRole,
  type PermissionRow,
  permissionChanges,
  permissionRows,
  setPermissions,
  visibleColumns,
} from "../lib/permissions";
import { matchesQuery } from "../lib/search";
import { useIsMobile } from "../lib/use-mobile";
import { useVirtualizer } from "../lib/use-virtual";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import { Combobox } from "./combobox";
import { SearchInput } from "./input-group";

/*
 * The role × permission table (yetki matrisi). Built for hundreds of both:
 * rows and columns are windowed, the permission names and the role names
 * stay in view (sticky), and permissions fold by group. On phones one role
 * is edited at a time, picked from a searchable list.
 *
 *   <PermissionMatrix roles={roles} permissions={permissions} value={grants} onValueChange={setGrants} baseline={saved} />
 */

/** The texts of `PermissionMatrix`. */
export type PermissionMatrixLabels = {
  label: string;
  permission: string;
  searchPermissions: string;
  searchRoles: string;
  role: string;
  empty: string;
  noRoles: string;
  locked: string;
  changed: string;
  summary: (permissions: number, roles: number) => string;
  changes: (count: number) => string;
  undo: string;
  cell: (role: string, permission: string) => string;
  column: (role: string) => string;
  group: (role: string, group: string) => string;
};

const defaultLabels: PermissionMatrixLabels = {
  label: "Yetki matrisi",
  permission: "İzin",
  searchPermissions: "İzin ara",
  searchRoles: "Rol ara",
  role: "Rol",
  empty: "Aramaya uyan izin yok.",
  noRoles: "Aramaya uyan rol yok.",
  locked: "Değiştirilemez",
  changed: "değişti",
  summary: (p, r) => `${p} izin · ${r} rol`,
  changes: (n) => `${n} kaydedilmemiş değişiklik`,
  undo: "Değişiklikleri geri al",
  cell: (role, permission) => `${role}: ${permission}`,
  column: (role) => `${role}: gösterilen izinlerin tümü`,
  group: (role, group) => `${role}: ${group} grubunun tümü`,
};

// Sizes the windowing counts with; the cells take them as inline widths.
const NAME_WIDTH = 256;
const COLUMN_WIDTH = 96;
const HEAD_HEIGHT = 64;
const ROW_HEIGHT = 36;
const PHONE_ROW_HEIGHT = 52;

const nameCell = (isMobile: boolean) =>
  cn("flex min-w-0 items-center gap-2 px-3", isMobile ? "flex-1" : "sticky start-0 z-10 shrink-0 border-e");

/** What the head and the rows need to draw their cells. */
type Cells = {
  /** The roles in view. */
  columns: readonly PermissionRole[];
  /** Room of the roles before them (px). */
  before: number;
  value: PermissionGrants;
  readOnly: boolean;
  isMobile: boolean;
  texts: PermissionMatrixLabels;
  onToggle: (role: string, permissions: readonly string[], on: boolean) => void;
};

const checkedOf = (state: "none" | "some" | "all") =>
  state === "all" ? true : state === "some" ? ("indeterminate" as const) : false;

function Before({ width }: { width: number }): ReactNode {
  return width ? <div aria-hidden style={{ width }} className="shrink-0" /> : null;
}

// The head and the rows are remembered: a scroll draws only the rows and the columns that come into view, not every
// check box again.
const MatrixHead = memo(function MatrixHead({
  permissions,
  columns,
  before,
  value,
  readOnly,
  isMobile,
  texts,
  onToggle,
}: Cells & {
  /** Ids of the permissions shown, also those in closed groups. */
  permissions: readonly string[];
}) {
  return (
    <div
      role="row"
      aria-rowindex={1}
      className="flex border-b bg-(--surface-muted)"
      style={{ height: isMobile ? undefined : HEAD_HEIGHT }}
    >
      <div
        role="columnheader"
        className={cn(
          nameCell(isMobile),
          "bg-(--surface-muted) py-2 font-medium text-muted-foreground text-xs",
        )}
        style={{ width: isMobile ? undefined : NAME_WIDTH }}
      >
        {texts.permission}
      </div>
      <Before width={before} />
      {columns.map((role) => {
        const grants = new Set(value[role.id]);
        const held = permissions.filter((p) => grants.has(p)).length;
        return (
          <div
            key={role.id}
            role="columnheader"
            title={role.description ? `${role.label} · ${role.description}` : role.label}
            className="grid shrink-0 content-center justify-items-center gap-1 border-e px-1.5 py-1.5 last:border-e-0"
            style={{ width: COLUMN_WIDTH }}
          >
            <span className="flex items-center gap-1 text-center font-medium text-xs leading-tight">
              {role.locked ? (
                <LockIcon aria-label={texts.locked} className="size-3 shrink-0 text-muted-foreground" />
              ) : null}
              {isMobile ? null : <span className="line-clamp-2">{role.label}</span>}
            </span>
            <span className="flex items-center gap-1.5">
              <Checkbox
                aria-label={texts.column(role.label)}
                checked={held === 0 ? false : held === permissions.length ? true : "indeterminate"}
                disabled={readOnly || role.locked || !permissions.length}
                onCheckedChange={(on) => onToggle(role.id, permissions, on === true)}
              />
              <span className="text-2xs text-muted-foreground tabular">
                {held}/{permissions.length}
              </span>
            </span>
          </div>
        );
      })}
    </div>
  );
});

const GroupCells = memo(function GroupCells({
  row,
  foldable,
  onFold,
  columns,
  before,
  value,
  readOnly,
  isMobile,
  texts,
  onToggle,
}: Cells & {
  row: Extract<PermissionRow, { kind: "group" }>;
  /** Off during a search, which opens every group. */
  foldable: boolean;
  onFold: (group: string) => void;
}) {
  return (
    <>
      <div
        role="rowheader"
        className={cn(nameCell(isMobile), "bg-(--surface-muted)")}
        style={{ width: isMobile ? undefined : NAME_WIDTH }}
      >
        <button
          type="button"
          aria-expanded={row.open}
          disabled={!foldable}
          onClick={() => onFold(row.group)}
          className="relative -mx-1 flex min-w-0 flex-1 items-center gap-1.5 rounded-sm px-1 py-1 text-start font-medium text-sm outline-none after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] focus-visible:shadow-(--focus-shadow) disabled:cursor-default max-md:after:-inset-y-2.5"
        >
          <ChevronRightIcon
            aria-hidden
            className={cn(
              "size-4 shrink-0 text-muted-foreground transition-transform duration-(--duration-fast) motion-reduce:transition-none",
              row.open && "rotate-90",
            )}
          />
          <span className="truncate">{row.group}</span>
          <span className="ms-auto shrink-0 font-normal text-muted-foreground text-xs tabular">
            {row.permissions.length}
          </span>
        </button>
      </div>
      <Before width={before} />
      {columns.map((role) => (
        <div
          key={role.id}
          role="cell"
          className="grid shrink-0 place-items-center bg-(--surface-muted)"
          style={{ width: COLUMN_WIDTH }}
        >
          <Checkbox
            aria-label={texts.group(role.label, row.group)}
            checked={checkedOf(grantState(value, role.id, row.permissions))}
            disabled={readOnly || role.locked}
            onCheckedChange={(on) => onToggle(role.id, row.permissions, on === true)}
          />
        </div>
      ))}
    </>
  );
});

const PermissionCells = memo(function PermissionCells({
  permission: p,
  changed,
  columns,
  before,
  value,
  readOnly,
  isMobile,
  texts,
  onToggle,
}: Cells & {
  permission: Permission;
  /** `role\u0000permission` of the cells that differ from the saved grants. */
  changed: ReadonlySet<string>;
}) {
  return (
    <>
      <div
        role="rowheader"
        title={p.description ?? p.label}
        className={cn(nameCell(isMobile), "bg-card")}
        style={{ width: isMobile ? undefined : NAME_WIDTH }}
      >
        <span className={cn("grid min-w-0", p.group && !isMobile && "ps-5.5")}>
          <span className="truncate text-sm">{p.label}</span>
          {isMobile && p.description ? (
            <span className="truncate text-muted-foreground text-xs">{p.description}</span>
          ) : null}
        </span>
      </div>
      <Before width={before} />
      {columns.map((role) => {
        const isChanged = changed.has(`${role.id}\u0000${p.id}`);
        return (
          <div
            key={role.id}
            role="cell"
            data-changed={isChanged || undefined}
            className="grid shrink-0 place-items-center data-changed:bg-(--status-warning-bg)"
            style={{ width: COLUMN_WIDTH }}
          >
            <Checkbox
              aria-label={`${texts.cell(role.label, p.label)}${isChanged ? ` (${texts.changed})` : ""}`}
              checked={hasPermission(value, role.id, p.id)}
              disabled={readOnly || role.locked}
              onCheckedChange={(on) => onToggle(role.id, [p.id], on === true)}
            />
          </div>
        );
      })}
    </>
  );
});

/**
 * Edits which permissions each role holds. `value` maps a role id to its
 * permission ids; with `baseline` (the saved grants) changed cells are
 * tinted and counted, and can be undone. Each column header ticks the
 * permissions shown (after a search) for that role; each group heading
 * ticks its group.
 */
export function PermissionMatrix({
  roles,
  permissions,
  value,
  onValueChange,
  baseline,
  readOnly = false,
  roleSearch,
  labels,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children" | "defaultValue"> & {
  /** The columns. */
  roles: readonly PermissionRole[];
  /** The rows, grouped by `group`. */
  permissions: readonly Permission[];
  value: PermissionGrants;
  onValueChange: (value: Record<string, string[]>) => void;
  /** The saved grants: cells that differ are tinted and counted. */
  baseline?: PermissionGrants;
  readOnly?: boolean;
  /** Shows "Rol ara" above the table; on by default past 8 roles. */
  roleSearch?: boolean;
  /** Texts to change; the Turkish defaults for the rest. */
  labels?: Partial<PermissionMatrixLabels>;
}) {
  const texts = useMemo(() => ({ ...defaultLabels, ...labels }), [labels]);
  const isMobile = useIsMobile();
  const scroll = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [roleQuery, setRoleQuery] = useState("");
  const [closed, setClosed] = useState<string[]>([]);
  const [active, setActive] = useState<string | null>((roles.find((r) => !r.locked) ?? roles[0])?.id ?? null);
  const [strip, setStrip] = useState({ left: 0, width: 0 });

  const rows = useMemo(() => permissionRows(permissions, { query, closed }), [permissions, query, closed]);
  const shownPermissions = useMemo(
    () => rows.flatMap((r) => (r.kind === "permission" ? [r.permission.id] : r.open ? [] : r.permissions)),
    [rows],
  );
  const filteredRoles = useMemo(
    () => roles.filter((r) => matchesQuery(roleQuery, r.label, [r.id, r.description ?? ""])),
    [roles, roleQuery],
  );
  const activeRole = roles.find((r) => r.id === active) ?? roles[0];
  const columns = useMemo(
    () => (isMobile ? (activeRole ? [activeRole] : []) : filteredRoles),
    [isMobile, activeRole, filteredRoles],
  );
  const changes = useMemo(
    () =>
      baseline
        ? permissionChanges(
            baseline,
            value,
            roles.map((r) => r.id),
          )
        : [],
    [baseline, value, roles],
  );
  const changed = useMemo(() => new Set(changes.map((c) => `${c.role}\u0000${c.permission}`)), [changes]);

  const rowHeight = isMobile ? PHONE_ROW_HEIGHT : ROW_HEIGHT;
  const v = useVirtualizer({ count: rows.length, estimate: rowHeight, scrollRef: scroll });

  useLayoutEffect(() => {
    const el = scroll.current;
    if (!el) return;
    const read = () => {
      const left = el.scrollLeft;
      const width = el.clientWidth;
      // The same object while only the rows move.
      setStrip((was) => (was.left === left && was.width === width ? was : { left, width }));
    };
    read();
    el.addEventListener("scroll", read, { passive: true });
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", read);
      ro.disconnect();
    };
  }, []);

  const [first, last] = isMobile
    ? [0, columns.length - 1]
    : visibleColumns(
        Math.max(0, strip.left),
        Math.max(0, strip.width - NAME_WIDTH),
        COLUMN_WIDTH,
        columns.length,
      );
  const shown = useMemo(() => columns.slice(first, last + 1), [columns, first, last]);
  const before = isMobile ? 0 : first * COLUMN_WIDTH;
  const width = isMobile ? undefined : NAME_WIDTH + columns.length * COLUMN_WIDTH;

  const toggle = useCallback(
    (role: string, ids: readonly string[], on: boolean) =>
      onValueChange(setPermissions(value, role, ids, on)),
    [value, onValueChange],
  );
  const fold = useCallback(
    (group: string) => setClosed((c) => (c.includes(group) ? c.filter((g) => g !== group) : [...c, group])),
    [],
  );
  const cells: Cells = { columns: shown, before, value, readOnly, isMobile, texts, onToggle: toggle };
  const searching = Boolean(query.trim());
  const showRoleSearch = !isMobile && (roleSearch ?? roles.length > 8);

  return (
    <div data-slot="permission-matrix" className={cn("grid min-w-0 gap-3", className)} {...props}>
      <div className="grid gap-2 md:flex md:flex-wrap md:items-center">
        {isMobile ? (
          <Combobox
            aria-label={texts.role}
            title={texts.role}
            options={roles.map((r) => ({ value: r.id, label: r.label, description: r.description }))}
            value={activeRole?.id ?? null}
            onValueChange={(id) => id && setActive(id)}
          />
        ) : null}
        <SearchInput
          aria-label={texts.searchPermissions}
          placeholder={texts.searchPermissions}
          value={query}
          onValueChange={setQuery}
          className="md:w-64"
        />
        {showRoleSearch ? (
          <SearchInput
            aria-label={texts.searchRoles}
            placeholder={texts.searchRoles}
            value={roleQuery}
            onValueChange={setRoleQuery}
            className="md:w-48"
          />
        ) : null}
        <div className="flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground text-xs md:ms-auto">
          <span className="tabular">{texts.summary(permissions.length, roles.length)}</span>
          {changes.length ? (
            <>
              <span aria-live="polite" className="font-medium text-(--status-warning-fg) tabular">
                {texts.changes(changes.length)}
              </span>
              {baseline && !readOnly ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    onValueChange(
                      Object.fromEntries(Object.entries(baseline).map(([k, ids]) => [k, [...ids]])),
                    )
                  }
                >
                  {texts.undo}
                </Button>
              ) : null}
            </>
          ) : null}
        </div>
      </div>

      <div
        ref={scroll}
        role="table"
        aria-label={texts.label}
        aria-rowcount={rows.length + 1}
        aria-colcount={columns.length + 1}
        data-slot="permission-matrix-table"
        className="relative max-h-[min(70svh,40rem)] overflow-auto overscroll-contain rounded-md border bg-card"
      >
        <div role="rowgroup" className="sticky top-0 z-20" style={{ width }}>
          <MatrixHead permissions={shownPermissions} {...cells} />
        </div>

        <div role="rowgroup" className="relative" style={{ height: v.totalSize, width }}>
          {v.items.map((item) => {
            const row = rows[item.index];
            if (!row) return null;
            return (
              <div
                key={row.kind === "group" ? `g:${row.group}` : `p:${row.permission.id}`}
                role="row"
                aria-rowindex={item.index + 2}
                className="absolute inset-x-0 flex border-b"
                style={{ top: item.start, height: rowHeight }}
              >
                {row.kind === "group" ? (
                  <GroupCells row={row} foldable={!searching} onFold={fold} {...cells} />
                ) : (
                  <PermissionCells permission={row.permission} changed={changed} {...cells} />
                )}
              </div>
            );
          })}
        </div>

        {rows.length === 0 ? (
          <p className="px-3 py-6 text-center text-muted-foreground text-sm">{texts.empty}</p>
        ) : null}
        {!isMobile && rows.length > 0 && columns.length === 0 ? (
          <p className="sticky start-0 px-3 py-6 text-muted-foreground text-sm">{texts.noRoles}</p>
        ) : null}
      </div>
    </div>
  );
}
