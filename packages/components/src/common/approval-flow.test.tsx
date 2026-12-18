import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ApprovalFlow, type ApprovalStep, currentApprovalStep } from "./approval-flow";

const steps: ApprovalStep[] = [
  {
    id: "1",
    role: "Şef",
    person: { name: "Ayşe Demir" },
    kind: "paraf",
    status: "approved",
    time: new Date(2026, 11, 3, 14, 20),
    signature: "e-imza",
  },
  {
    id: "2",
    role: "Müdür",
    person: { name: "Can Öz" },
    onBehalfOf: "Mehmet Kaya",
    kind: "imza",
    status: "pending",
    actions: <button type="button">İmzala</button>,
  },
  {
    id: "3",
    role: "Başkan Yardımcısı",
    kind: "imza",
    status: "waiting",
    actions: <button type="button">Gizli</button>,
  },
];
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("ApprovalFlow", () => {
  it("lists the steps with roles, people, status and time", () => {
    const html = renderToStaticMarkup(<ApprovalFlow steps={steps} />);
    expect(html).toContain('<ol aria-label="Onay zinciri"');
    const t = text(html);
    expect(t).toContain("Şef · Paraf");
    expect(t).toContain("Ayşe Demir");
    expect(t).toContain("Onayladı 3 Ara 2026 14:20");
    expect(t).toContain("E-imzalı");
    expect(t).toContain("Vekâleten: Mehmet Kaya");
    expect(t).toContain("Sırada");
  });

  it("marks the pending desk and shows only its actions", () => {
    const html = renderToStaticMarkup(<ApprovalFlow steps={steps} />);
    expect(html.match(/aria-current="step"/g)).toHaveLength(1);
    expect(html).toContain("İmzala");
    expect(html).not.toContain("Gizli");
  });

  it("gives a returned step's note as the reason", () => {
    const html = renderToStaticMarkup(
      <ApprovalFlow steps={[{ id: "1", role: "Müdür", status: "returned", note: "Ek eksik." }]} />,
    );
    expect(text(html)).toContain("İade etti");
    expect(text(html)).toContain("Gerekçe: Ek eksik.");
  });

  it("finds the current step", () => {
    expect(currentApprovalStep(steps)?.id).toBe("2");
    expect(currentApprovalStep(steps.slice(0, 1))).toBeUndefined();
  });
});
