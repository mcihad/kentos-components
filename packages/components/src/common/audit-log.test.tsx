import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { AuditEntry } from "../lib/audit";
import { TooltipProvider } from "../ui/tooltip";
import { AuditList, AuditViewer } from "./audit-log";

const entry: AuditEntry = {
  id: "AUD-1",
  at: new Date("2026-12-04T08:00:00Z"),
  action: "update",
  entity: { type: "parcel", typeLabel: "Taşınmaz", id: "TŞ-1", label: "1024 ada" },
  actor: { name: "Ayşe Yılmaz" },
  changes: [
    { field: "status", label: "Durum", kind: "status", before: "Taslak", after: "Onaylandı" },
    {
      field: "nationalId",
      label: "T.C. kimlik no",
      before: "12345678901",
      after: "98765432109",
      sensitive: true,
    },
  ],
};
const render = (node: React.ReactNode) => renderToStaticMarkup(<TooltipProvider>{node}</TooltipProvider>);
const noop = () => {};

describe("AuditList", () => {
  it("lists who changed what, with the state change and a revert", () => {
    const out = render(<AuditList entries={[entry]} value="AUD-1" onRevert={noop} timeZone="UTC" />);
    for (const text of ["Ayşe Yılmaz", "Güncelleme", "1024 ada", "Taslak", "Onaylandı", "AUD-1"])
      expect(out).toContain(text);
    expect(out).toContain('aria-current="true"');
    expect(out).toContain('aria-label="Geri al: AUD-1"');
  });

  it("offers no revert without a handler or once reverted", () => {
    expect(render(<AuditList entries={[entry]} />)).not.toContain("Geri al:");
    const reverted = render(<AuditList entries={[{ ...entry, revertedBy: "AUD-2" }]} onRevert={noop} />);
    expect(reverted).not.toContain("Geri al:");
    expect(reverted).toContain("Geri alındı");
  });

  it("takes other texts", () => {
    const out = render(
      <AuditList entries={[]} labels={{ empty: "Kayıt yok", actions: { update: "Düzeltme" } }} />,
    );
    expect(out).toContain("Kayıt yok");
  });
});

describe("AuditViewer", () => {
  it("shows every value but the sensitive ones", () => {
    const out = render(<AuditViewer entry={entry} onRevert={noop} />);
    expect(out).toContain("Onaylandı");
    expect(out).toContain("••••••");
    expect(out).not.toContain("12345678901");
    expect(out).not.toContain("98765432109");
  });

  it("says why a record cannot be reverted", () => {
    const out = render(
      <AuditViewer
        entry={{ ...entry, revertible: false, revertBlockedReason: "Dönem kapandı." }}
        onRevert={noop}
      />,
    );
    expect(out).toContain("Dönem kapandı.");
    expect(out).toMatch(/disabled=""[^>]*>(?:(?!<\/button>).)*Geri al/);
  });

  it("asks for a selection when there is no record", () => {
    expect(render(<AuditViewer entry={null} />)).toContain("Ayrıntıları görmek için");
  });
});
