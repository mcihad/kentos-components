import { matchesQuery } from "./search";

/*
 * Role × permission grants (yetki matrisi) as plain data: which permission
 * ids each role holds. Framework-free, so the application can diff and save
 * what `PermissionMatrix` edits.
 */

/** A column of the matrix: a role (or a user group). */
export type PermissionRole = {
  id: string;
  label: string;
  description?: string;
  /** Shown but not editable (a built-in role). */
  locked?: boolean;
};

/** A row of the matrix: one thing a role may do. */
export type Permission = {
  id: string;
  label: string;
  /** Rows with the same group are listed under it, in order of first appearance. */
  group?: string;
  description?: string;
  /** Extra words the search matches (codes, the API name). */
  keywords?: readonly string[];
};

/** Permission ids held, by role id. */
export type PermissionGrants = Readonly<Record<string, readonly string[]>>;

/** One cell that differs between two grant sets. */
export type PermissionChange = { role: string; permission: string; granted: boolean };

/** Whether `role` holds `permission`. */
export function hasPermission(grants: PermissionGrants, role: string, permission: string): boolean {
  return grants[role]?.includes(permission) ?? false;
}

/** The grants with `permissions` given to (`on`) or taken from `role`. */
export function setPermissions(
  grants: PermissionGrants,
  role: string,
  permissions: readonly string[],
  on: boolean,
): Record<string, string[]> {
  const held = new Set(grants[role] ?? []);
  for (const p of permissions) {
    if (on) held.add(p);
    else held.delete(p);
  }
  return { ...grants, [role]: [...held] } as Record<string, string[]>;
}

/** How many of `permissions` the role holds: "none", "some" or "all" (an empty list is "none"). */
export function grantState(
  grants: PermissionGrants,
  role: string,
  permissions: readonly string[],
): "none" | "some" | "all" {
  if (!permissions.length) return "none";
  const held = new Set(grants[role] ?? []);
  const count = permissions.filter((p) => held.has(p)).length;
  return count === 0 ? "none" : count === permissions.length ? "all" : "some";
}

/** The cells that differ from `before` to `after`, role by role in `roles` order when given. */
export function permissionChanges(
  before: PermissionGrants,
  after: PermissionGrants,
  roles: readonly string[] = [...new Set([...Object.keys(before), ...Object.keys(after)])],
): PermissionChange[] {
  const out: PermissionChange[] = [];
  for (const role of roles) {
    const was = new Set(before[role] ?? []);
    const now = new Set(after[role] ?? []);
    for (const p of now) if (!was.has(p)) out.push({ role, permission: p, granted: true });
    for (const p of was) if (!now.has(p)) out.push({ role, permission: p, granted: false });
  }
  return out;
}

/** A row of the matrix as drawn: a group heading or a permission. */
export type PermissionRow =
  | { kind: "group"; group: string; permissions: string[]; open: boolean }
  | { kind: "permission"; permission: Permission };

/**
 * The rows to draw: permissions matching every word of `query` (label,
 * id, group or keywords), under their group headings; a closed group keeps its heading
 * only. A search opens every group.
 */
export function permissionRows(
  permissions: readonly Permission[],
  { query = "", closed = [] }: { query?: string; closed?: readonly string[] } = {},
): PermissionRow[] {
  const q = query.trim();
  const groups = new Map<string, Permission[]>();
  for (const p of permissions) {
    const words = [p.id, p.group ?? "", ...(p.keywords ?? [])];
    if (q && !q.split(/\s+/).every((w) => matchesQuery(w, p.label, words))) continue;
    const key = p.group ?? "";
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  const rows: PermissionRow[] = [];
  for (const [group, items] of groups) {
    const open = Boolean(q) || !closed.includes(group);
    if (group) rows.push({ kind: "group", group, permissions: items.map((p) => p.id), open });
    if (open || !group) for (const permission of items) rows.push({ kind: "permission", permission });
  }
  return rows;
}

/** The first and last column index (inclusive) visible in a strip of fixed-width columns. */
export function visibleColumns(
  scrollLeft: number,
  viewport: number,
  columnWidth: number,
  count: number,
  overscan = 2,
): [number, number] {
  if (count === 0 || columnWidth <= 0) return [0, -1];
  const first = Math.max(0, Math.floor(scrollLeft / columnWidth) - overscan);
  const last = Math.min(count - 1, Math.ceil((scrollLeft + viewport) / columnWidth) + overscan);
  return [first, last];
}
