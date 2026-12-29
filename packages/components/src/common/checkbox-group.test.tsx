import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CheckboxGroup, type CheckboxOption } from "./checkbox-group";

const options: CheckboxOption[] = [
  { value: "north", label: "Kuzey", partial: true },
  { value: "south", label: "Güney" },
  { value: "west", label: "Batı" },
];

const html = (variant: "plain" | "list" | "chips") =>
  renderToStaticMarkup(
    <CheckboxGroup
      aria-label="Mahalleler"
      variant={variant}
      options={options}
      value={["south"]}
      onValueChange={() => {}}
    />,
  );

describe("CheckboxGroup", () => {
  it("tells a screen reader that only some of what an option stands for are chosen", () => {
    for (const variant of ["plain", "list", "chips"] as const) {
      const states = [...html(variant).matchAll(/aria-checked="(\w+)"/g)].map(([, state]) => state);
      expect(states, variant).toEqual(["mixed", "true", "false"]);
    }
  });

  it("draws the dash on a chip, whose box nobody sees", () => {
    const [north = "", south = "", west = ""] = html("chips").split("<label ").slice(1);
    expect(north).toContain("lucide-minus");
    expect(north).not.toContain("lucide-check");
    expect(south).toContain("lucide-check");
    expect(west).not.toMatch(/lucide-(minus|check)/);
  });
});
