// biome-ignore-all lint/a11y/useSemanticElements: a windowed table is absolutely positioned divs; <table> layout cannot window rows and columns.
// biome-ignore-all lint/a11y/useFocusableInteractive: cells and headers are not widgets here; the check boxes inside them take focus.
import { ChevronRightIcon, LockIcon } from "lucide-react";
import { type ComponentProps, useLayoutEffect, useMemo, useRef, useState } from "react";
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
  const texts = { ...defaultLabels, ...labels };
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
  const columns = isMobile ? (activeRole ? [activeRole] : []) : filteredRoles;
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
    const read = () => setStrip({ left: el.scrollLeft, width: el.clientWidth });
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
  const shown = columns.slice(first, last + 1);
  const before = isMobile ? 0 : first * COLUMN_WIDTH;
  const width = isMobile ? undefined : NAME_WIDTH + columns.length * COLUMN_WIDTH;

  const editable = (role: PermissionRole) => !readOnly && !role.locked;
  const toggle = (role: string, ids: readonly string[], on: boolean) =>
    onValueChange(setPermissions(value, role, ids, on));
  const checked = (state: "none" | "some" | "all") =>
    state === "all" ? true : state === "some" ? ("indeterminate" as const) : false;
  const showRoleSearch = !isMobile && (roleSearch ?? roles.length > 8);

  const nameCell = cn(
    "flex min-w-0 items-center gap-2 px-3",
    isMobile ? "flex-1" : "sticky start-0 z-10 shrink-0 border-e",
  );

  const renderRow = (row: PermissionRow) => {
    if (row.kind === "group") {
      return (
        <>
          <div
            role="rowheader"
            className={cn(nameCell, "bg-(--surface-muted)")}
            style={{ width: isMobile ? undefined : NAME_WIDTH }}
          >
            <button
              type="button"
              aria-expanded={row.open}
              disabled={Boolean(query.trim())}
              onClick={() =>
                setClosed((c) =>
                  c.includes(row.group) ? c.filter((g) => g !== row.group) : [...c, row.group],
                )
              }
              className="-mx-1 flex min-w-0 flex-1 items-center gap-1.5 rounded-sm px-1 py-1 text-start font-medium text-sm outline-none focus-visible:shadow-(--focus-shadow) disabled:cursor-default"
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
          {before ? <div aria-hidden style={{ width: before }} className="shrink-0" /> : null}
          {shown.map((role) => (
            <div
              key={role.id}
              role="cell"
              className="grid shrink-0 place-items-center bg-(--surface-muted)"
              style={{ width: COLUMN_WIDTH }}
            >
              <Checkbox
                aria-label={texts.group(role.label, row.group)}
                checked={checked(grantState(value, role.id, row.permissions))}
                disabled={!editable(role)}
                onCheckedChange={(on) => toggle(role.id, row.permissions, on === true)}
              />
            </div>
          ))}
        </>
      );
    }
    const p = row.permission;
    return (
      <>
        <div
          role="rowheader"
          title={p.description ?? p.label}
          className={cn(nameCell, "bg-card")}
          style={{ width: isMobile ? undefined : NAME_WIDTH }}
        >
          <span className={cn("grid min-w-0", p.group && !isMobile && "ps-5.5")}>
            <span className="truncate text-sm">{p.label}</span>
            {isMobile && p.description ? (
              <span className="truncate text-muted-foreground text-xs">{p.description}</span>
            ) : null}
          </span>
        </div>
        {before ? <div aria-hidden style={{ width: before }} className="shrink-0" /> : null}
        {shown.map((role) => {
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
                disabled={!editable(role)}
                onCheckedChange={(on) => toggle(role.id, [p.id], on === true)}
              />
            </div>
          );
        })}
      </>
    );
  };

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
          <div
            role="row"
            aria-rowindex={1}
            className="flex border-b bg-(--surface-muted)"
            style={{ height: isMobile ? undefined : HEAD_HEIGHT }}
          >
            <div
              role="columnheader"
              className={cn(nameCell, "bg-(--surface-muted) py-2 font-medium text-muted-foreground text-xs")}
              style={{ width: isMobile ? undefined : NAME_WIDTH }}
            >
              {texts.permission}
            </div>
            {before ? <div aria-hidden style={{ width: before }} className="shrink-0" /> : null}
            {shown.map((role) => {
              const state = grantState(value, role.id, shownPermissions);
              const held = shownPermissions.filter((p) => hasPermission(value, role.id, p)).length;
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
                      checked={checked(state)}
                      disabled={!editable(role) || !shownPermissions.length}
                      onCheckedChange={(on) => toggle(role.id, shownPermissions, on === true)}
                    />
                    <span className="text-2xs text-muted-foreground tabular">
                      {held}/{shownPermissions.length}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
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
                {renderRow(row)}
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
