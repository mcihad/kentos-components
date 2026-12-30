import { expect, test } from "vitest";
import { iconLines, iconName, type MapPictogram, mapPatterns } from "./map-looks";

/** An icon as its element shows it, from parts such as `<circle cx="12" cy="12" r="10"/>`. */
const drawn = (content: string) => {
  const parts = [...content.matchAll(/<(\w+)([^>]*)>/g)].map(([, tagName = "", rest = ""]) => {
    const values = new Map([...rest.matchAll(/(\w+)="([^"]*)"/g)].map(([, name, value]) => [name, value]));
    return { tagName, getAttribute: (name: string) => values.get(name) ?? null };
  });
  return iconLines({ querySelectorAll: () => parts });
};

test("every tile fits into 512 pixels, by which a map keeps a pattern in its place", () => {
  for (const { size, lines } of Object.values(mapPatterns)) {
    expect(512 % size).toBe(0);
    expect(lines).toMatch(/^M/);
  }
});

test("each part of an icon becomes lines", () => {
  expect(drawn('<path d="M1 2h3"/>')).toBe("M1 2h3");
  expect(drawn('<circle cx="12" cy="12" r="10"/>')).toBe("M2 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0");
  expect(drawn('<ellipse cx="12" cy="5" rx="9" ry="3"/>')).toBe("M3 5a9 3 0 1 0 18 0a9 3 0 1 0 -18 0");
  expect(drawn('<line x1="1" x2="4" y1="2" y2="5"/>')).toBe("M1 2L4 5");
  expect(drawn('<polyline points="1 2 3 4"/>')).toBe("M1 2 3 4");
  expect(drawn('<polygon points="1,2 3,4 5,6"/>')).toBe("M1,2 3,4 5,6z");
  expect(drawn('<rect width="8" height="4" x="2" y="3" rx="1"/>')).toBe(
    "M3 3h6a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h-6a1 1 0 0 1 -1 -1v-2a1 1 0 0 1 1 -1z",
  );
});

test("the parts of an icon come together, and what draws nothing is left out", () => {
  expect(drawn('<title>Ağaç</title><g><path d="M1 1v2"/></g><path d="M5 5h1"/>')).toBe("M1 1v2M5 5h1");
});

test("a pictogram keeps its name, and two have different ones", () => {
  const one: MapPictogram = () => null;
  const other: MapPictogram = () => null;
  expect(iconName(one)).toBe(iconName(one));
  expect(iconName(one)).not.toBe(iconName(other));
  expect(iconName(undefined)).toBe("");
});
