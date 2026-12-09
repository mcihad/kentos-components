import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Permission, PermissionRole } from "../lib/permissions";
import { PermissionMatrix } from "./permission-matrix";

const roles: PermissionRole[] = [
  { id: "admin", label: "Sistem yöneticisi", locked: true },
  { id: "memur", label: "Memur" },
];
const permissions: Permission[] = [
  { id: "r", label: "Ruhsatları görüntüle", group: "Ruhsat" },
  { id: "w", label: "Ruhsat düzenle", group: "Ruhsat" },
];
const nothing = () => {};

describe("PermissionMatrix", () => {
  it("draws an ARIA table with role headers, column toggles and a summary", () => {
    const html = renderToStaticMarkup(
      <PermissionMatrix
        roles={roles}
        permissions={permissions}
        value={{ admin: ["r", "w"], memur: ["r"] }}
        onValueChange={nothing}
      />,
    );
    expect(html).toContain('role="table"');
    expect(html).toContain('aria-label="Yetki matrisi"');
    expect(html).toContain("Sistem yöneticisi");
    expect(html).toContain('aria-label="Memur: gösterilen izinlerin tümü"');
    expect(html).toContain(">1/2<");
    expect(html).toContain("2 izin · 2 rol");
    expect(html).toContain('aria-label="Değiştirilemez"');
  });

  it("counts unsaved changes against the baseline", () => {
    const html = renderToStaticMarkup(
      <PermissionMatrix
        roles={roles}
        permissions={permissions}
        value={{ memur: ["r", "w"] }}
        baseline={{ memur: [] }}
        onValueChange={nothing}
      />,
    );
    expect(html).toContain("2 kaydedilmemiş değişiklik");
    expect(html).toContain("Değişiklikleri geri al");
  });

  it("offers role search past eight roles", () => {
    const many = Array.from({ length: 9 }, (_, i) => ({ id: `r${i}`, label: `Rol ${i}` }));
    const html = renderToStaticMarkup(
      <PermissionMatrix roles={many} permissions={permissions} value={{}} onValueChange={nothing} />,
    );
    expect(html).toContain('placeholder="Rol ara"');
  });
});
