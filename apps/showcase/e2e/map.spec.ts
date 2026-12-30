import { readFile } from "node:fs/promises";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { demo, openPage } from "./support";

// What a map with layers, the download of coordinates, and their import do in a real browser: a canvas, a file that is
// saved, and one that somebody brings.

async function openMap(page: Page) {
  await openPage(page, "map");
  const map = demo(page, "Mahalle ve içindekiler").locator('[data-slot="map-view"]');
  await map.scrollIntoViewIfNeeded();
  await map.locator("[data-drawn]").waitFor();
  return map;
}

/**
 * Puts a layer on the map or takes it off, as a reader does: with its name in the row at the top, and with the menu at the end
 * of the row where it has no room there, as on a phone.
 */
async function switchLayer(map: Locator, name: string, on: boolean) {
  const inRow = map.getByRole("switch", { name });
  if (await inRow.isVisible()) await inRow.click();
  else {
    const page = map.page();
    await map.getByRole("button", { name: /^Katmanlar: \+/ }).click();
    // A menu on a desktop, a sheet with buttons that stay pressed on a phone. It stays open for the next one.
    const entry = (state: boolean) =>
      page
        .getByRole("menuitemcheckbox", { name, exact: true, checked: state })
        .or(page.getByRole("button", { name, exact: true, pressed: state }));
    await entry(!on).click();
    await expect(entry(on)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(entry(on)).toHaveCount(0);
  }
  await expect(layerOf(map, name)).toHaveAttribute("aria-checked", String(on));
}

/** The switch of a layer, also where the row has no room for it. */
const layerOf = (map: Locator, name: string) =>
  map.locator('[data-slot="map-view-layers"] [role="switch"]', { hasText: name });

test("the legend switches a layer, and a pressed shape says what it is", async ({ page }) => {
  const map = await openMap(page);
  // The middle and the zoom, for a test that has to find a place on the canvas.
  await expect(map.locator("[data-drawn]")).toHaveAttribute("data-drawn", /^32\.\d+,39\.\d+,1\d(\.\d+)?$/);
  await expect(map.getByRole("list", { name: "Katmanlar" }).getByRole("switch").first()).toBeChecked();
  await expect(layerOf(map, "Kapılar")).toHaveAttribute("aria-checked", "false");
  await switchLayer(map, "Kapılar", true);
  await switchLayer(map, "Kapılar", false);

  // The second row of parcels from the top, away from the legend and the streets.
  const box = await map.boundingBox();
  if (!box) throw new Error("the map has no box");
  const card = map.locator('[data-slot="map-view-details"]');
  const at = { x: box.width * 0.6, y: box.height * 0.56 };
  await map.locator('[data-slot="map-view-canvas"]').click({ position: at });
  await expect(card).toContainText(/\d+\/\d+|Sokak/);
  await card.getByRole("button", { name: "Kapat" }).click();
  await expect(card).toHaveCount(0);
});

test("a button changes the ground of all maps or takes it away, and the map stays in its place", async ({
  page,
}) => {
  const asked = { street: 0, aerial: 0 };
  page.on("request", (request) => {
    if (request.url().startsWith("https://tile.openstreetmap.org/")) asked.street += 1;
    if (request.url().startsWith("https://mt1.google.com/")) asked.aerial += 1;
  });
  const map = await openMap(page);
  const creditOf = (one: Locator) => one.locator('[data-slot="map-view-attribution"]');
  const credit = creditOf(map);
  const take = async (name: string, on = map) => {
    await on.getByRole("button", { name: "Altlık" }).click();
    // A menu on a desktop, a sheet on a phone. Both close with the choice, which hides nothing of the map.
    const choice = page
      .getByRole("menuitemradio", { name, exact: true })
      .or(page.getByRole("dialog", { name: "Altlık" }).getByRole("button", { name, exact: true }));
    await choice.click();
    await expect(choice).toHaveCount(0);
  };
  const place = await map.locator("[data-drawn]").getAttribute("data-drawn");
  await expect(credit).toContainText("OpenStreetMap");
  expect(asked.street).toBeGreaterThan(0);
  expect(asked.aerial).toBe(0);

  await take("Uydu görüntüsü");
  await expect(credit).toContainText("Google");
  // The button has the focus again, and no ring says so to somebody with a mouse.
  const button = map.getByRole("button", { name: "Altlık" });
  await expect(button).toBeFocused();
  expect(await button.evaluate((element) => element.matches(":focus-visible"))).toBe(false);
  await expect.poll(() => asked.aerial).toBeGreaterThan(0);

  // A ground that only one map has is taken away there alone.
  const own = demo(page, "Altlık yüklenemediğinde").locator('[data-slot="map-view"]');
  await own.scrollIntoViewIfNeeded();
  await expect(creditOf(own)).toContainText("deneme sunucusu");
  await take("Altlık yok", own);
  await expect(creditOf(own)).toHaveCount(0);
  await expect(credit).toContainText("Google");

  await take("Altlık yok");
  await expect(credit).toHaveCount(0);
  await expect(map.locator("[data-drawn]")).toHaveAttribute("data-drawn", place ?? "");

  // Another map has the same choice, also after the page is opened again.
  asked.street = 0;
  asked.aerial = 0;
  await openPage(page, "map");
  const other = demo(page, "Bina ve parseli").locator('[data-slot="map-view"]');
  await other.locator("[data-drawn]").waitFor();
  await expect(creditOf(other)).toHaveCount(0);
  expect(asked).toEqual({ street: 0, aerial: 0 });

  // A browser that keeps nothing more still changes the ground.
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new Error("full");
    };
  });
  await take("Sokak haritası", other);
  await expect(creditOf(other)).toContainText("OpenStreetMap");
});

/** Where a place of the demo stands on its map, which opens on a box in degrees with the room that lib/map.ts leaves around. */
async function pixelOf(map: Locator, [west, south, east, north]: number[], [x, y]: number[]) {
  const box = await map.boundingBox();
  if (!box) throw new Error("the map has no box");
  const { width, height } = box;
  // Mercator: near one place a degree to the north is longer by this.
  const up = 1 / Math.cos((39.92 * Math.PI) / 180);
  const [top, right, bottom, left] = [
    Math.min(72, height * 0.2),
    Math.min(68, width * 0.21),
    Math.min(72, height * 0.18),
    Math.min(48, width * 0.12),
  ];
  const [across, down] = [width - left - right, height - top - bottom];
  const scale = Math.min(across / (east - west), down / ((north - south) * up));
  return {
    x: left + across / 2 + (x - (west + east) / 2) * scale,
    y: top + down / 2 - (y - (south + north) / 2) * up * scale,
  };
}

/** The red, green, and blue that the map itself draws at a place, without the ground under it. */
const colourAt = (map: Locator, { x, y }: { x: number; y: number }) =>
  map.locator('[data-slot="map-view-canvas"]').evaluate(
    (element, at) => {
      const canvas = element.querySelector<HTMLCanvasElement>(".ol-layer:not(.kit-map-tiles) canvas");
      if (!canvas) throw new Error("the map has no drawing");
      const scale = canvas.width / canvas.getBoundingClientRect().width;
      const pixel = canvas.getContext("2d")?.getImageData(at.x * scale, at.y * scale, 1, 1).data;
      return { red: pixel?.[0] ?? 0, green: pixel?.[1] ?? 0, blue: pixel?.[2] ?? 0 };
    },
    { x, y },
  );

test("areas are filled from far away, and only outlined once what lies in them is drawn", async ({
  page,
}) => {
  await openPage(page, "map");
  const map = demo(page, "Uzaktan ve yakından").locator('[data-slot="map-view"]');
  await map.scrollIntoViewIfNeeded();
  await map.locator("[data-drawn]").waitFor();
  const parks = [32.8552, 39.9256, 32.8918, 39.9472];
  // The lawn of the park in the middle, between its name and its trees.
  const inside = await pixelOf(map, parks, [32.8735, 39.9369]);
  await expect.poll(async () => (await colourAt(map, inside)).green).toBeGreaterThan(100);

  await map.locator('[data-slot="map-view-canvas"]').hover({ position: inside });
  await expect(async () => {
    await page.mouse.wheel(0, -240);
    await expect(map.getByText("yakınlaştırın")).toHaveCount(0, { timeout: 500 });
  }).toPass();
  await expect.poll(() => colourAt(map, inside)).toEqual({ red: 0, green: 0, blue: 0 });
});

/** Where a place stands on a map now, by the middle and the zoom that the map tells. */
async function spotOn(map: Locator, [lon, lat]: readonly [number, number]) {
  const canvas = map.locator('[data-slot="map-view-canvas"]');
  // The map may be on its way out from under a card, and says so only once it is there.
  let place: string | null = null;
  await expect
    .poll(
      async () => {
        const before = place;
        place = await canvas.getAttribute("data-drawn");
        return place !== null && place === before;
      },
      { intervals: [400] },
    )
    .toBe(true);
  const [middle = 0, up = 0, zoom = 0] = `${place}`.split(",").map(Number);
  const box = await canvas.boundingBox();
  if (!box) throw new Error("the map has no box");
  const pixels = 256 * 2 ** zoom;
  const mercator = (latitude: number) => Math.log(Math.tan(Math.PI / 4 + (latitude * Math.PI) / 360));
  return {
    x: box.width / 2 + ((lon - middle) / 360) * pixels,
    y: box.height / 2 - ((mercator(lat) - mercator(up)) / (2 * Math.PI)) * pixels,
  };
}

test("a press takes what lies on top, the smallest first, and the ground around it only where nothing else is", async ({
  page,
}, info) => {
  await openPage(page, "map");
  const map = demo(page, "Park planı").locator('[data-slot="map-view"]');
  await map.scrollIntoViewIfNeeded();
  await map.locator("[data-drawn]").waitFor();
  const card = map.locator('[data-slot="map-view-details"]');
  // Metres from the corner of the park in the south west, as in the demo, and pixels beside that place.
  const press = async (east: number, north: number, beside = 0) => {
    const { x, y } = await spotOn(map, [32.8602 + east / 85_400, 39.9162 + north / 111_000]);
    const box = await map.locator('[data-slot="map-view-canvas"]').boundingBox();
    if (!box) throw new Error("the map has no box");
    const at = [box.x + x + beside, box.y + y] as const;
    await (info.project.name.startsWith("phone") ? page.touchscreen.tap(...at) : page.mouse.click(...at));
  };
  const says = async (name: string) => {
    await expect(card).toHaveText(name, { timeout: 3000 });
    await card.getByRole("button", { name: "Kapat" }).click();
    await expect(card).toHaveCount(0);
  };
  await press(17, 74);
  await says("Oyun grubu");
  // A finger covers more than one thing on the map of a phone, and what stands somewhere comes before the ground.
  for (const name of ["Ağaçlar", "Donatılar", "Aletler"]) await switchLayer(map, name, false);
  await press(30, 80);
  await says("Çocuk oyun alanı");
  await press(36, 61);
  await says("Çim");
  await press(141, 67);
  await says("Tuvalet");
  await press(146, 82);
  await says("Sert zemin");
  // Between the parts of the park only the neighborhood lies, also right beside the edge of the court.
  await press(113, 122);
  await says("ÇINARALTI MAH.");
  await press(148, 97, 3);
  await says("ÇINARALTI MAH.");
});

test("the key names the kinds of the layers that are shown", async ({ page }) => {
  await openPage(page, "map");
  const map = demo(page, "Park planı").locator('[data-slot="map-view"]');
  await map.scrollIntoViewIfNeeded();
  await map.locator("[data-drawn]").waitFor();
  const key = page.locator('[data-slot="map-key"]');
  await map.getByRole("button", { name: "Lejant" }).click();
  await expect(key.getByRole("region", { name: "Zeminler" }).getByRole("listitem")).toHaveCount(12);
  await expect(key).toContainText("Basketbol sahası");
  await page.keyboard.press("Escape");
  await expect(key).toHaveCount(0);
  await switchLayer(map, "Oyun ve spor", false);
  await map.getByRole("button", { name: "Lejant" }).click();
  await expect(key).toContainText("Kaldırım");
  await expect(key).not.toContainText("Basketbol sahası");
});

/** How many pixels the arrows cover that run along the lines of `shapes`, on a canvas of their own over these lines. */
const arrowPixels = (map: Locator) =>
  map.locator('[data-slot="map-view-canvas"]').evaluate((element) => {
    const canvas = element.querySelector<HTMLCanvasElement>(".ol-layers > div:not([class]) > canvas");
    const { data } = canvas?.getContext("2d")?.getImageData(0, 0, canvas.width, canvas.height) ?? {
      data: [],
    };
    let count = 0;
    for (let at = 3; at < data.length; at += 4) if ((data[at] ?? 0) > 0) count++;
    return count;
  });

/** How wide the widest blue line is from the top of the map to its bottom, because the card of a phone moves the map. */
const widestBlue = (map: Locator, x: number) =>
  map.locator('[data-slot="map-view-canvas"]').evaluate((element, x) => {
    const canvas = element.querySelector<HTMLCanvasElement>(".ol-layer:not(.kit-map-tiles) canvas");
    if (!canvas) throw new Error("the map has no drawing");
    const scale = canvas.width / canvas.getBoundingClientRect().width;
    const column = canvas.getContext("2d")?.getImageData(x * scale, 0, 1, canvas.height).data ?? [];
    let [widest, width] = [0, 0];
    for (let at = 0; at < column.length; at += 4) {
      width = column[at + 2] - column[at] > 30 ? width + 1 : 0;
      widest = Math.max(widest, width);
    }
    return widest / scale;
  }, x);

test("a network has a colour for each layer, and the answer about a chosen place is drawn", async ({
  page,
}, info) => {
  await openPage(page, "map");
  const map = demo(page, "Şebeke ve bir sorunun cevabı").locator('[data-slot="map-view"]');
  await map.scrollIntoViewIfNeeded();
  await map.locator("[data-drawn]").waitFor();
  const look = async (name: string) => {
    if (process.env.LOOK)
      await map.screenshot({ path: `${process.env.LOOK}/network-${name}-${info.project.name}.png` });
  };
  const legend = map.getByRole("list", { name: "Katmanlar" });
  await expect(layerOf(map, "Atık su hatları")).toHaveAttribute("aria-checked", "true");
  await look("open");

  // The box and the streets that the demo invents.
  const [west, south] = [32.8512, 39.9196];
  const town = [west - 0.0006, south - 0.0008, west + 0.0098, south + 0.0036];
  // A main without water is as red as its tag, #d6464d, with nothing at its edges of the blue one in the same place.
  const main = await pixelOf(map, town, [
    west - 0.0002 + 4.15 * 0.0016 - 0.00008,
    south - 0.00015 + 0.0011 - 0.00008,
  ]);
  const over = await Promise.all(
    [-3, -2, -1, 0, 1, 2, 3].map((step) => colourAt(map, { x: main.x, y: main.y + step })),
  );
  expect(Math.max(...over.map(({ red, blue }) => red - blue))).toBeGreaterThan(130);
  expect(Math.max(...over.map(({ red, blue }) => blue - red))).toBeLessThanOrEqual(0);

  // The third manhole of the third row.
  const place = await pixelOf(map, town, [west - 0.0002 + 2 * 0.0016, south - 0.00015 + 2 * 0.0011]);
  const canvas = map.locator('[data-slot="map-view-canvas"]');
  // On a phone the mark of a grating covers the manhole, and still the nearest place is chosen.
  await canvas.click({ position: place });
  const card = map.locator('[data-slot="map-view-details"]');
  await expect(card).toContainText("KB17");
  await look("chosen");
  // The answer is what the map shows now, and the chosen place stays chosen: the application keeps it.
  expect(await arrowPixels(map)).toBe(0);
  await card.getByRole("button", { name: "Nereden geliyor" }).click();
  await expect(card).toContainText("KB17");
  await page.waitForTimeout(600);
  // Arrows say which way the water runs. They stand still for somebody who wants less motion, as in these tests.
  const arrows = await arrowPixels(map);
  expect(arrows).toBeGreaterThan(60);
  await page.waitForTimeout(200);
  expect(await arrowPixels(map)).toBe(arrows);
  await look("answer");
  await card.getByRole("button", { name: "Kapat" }).click();
  await expect(card).toHaveCount(0);

  // Another street, where no drain lies beside the sewer.
  await map.getByRole("button", { name: "Şebekenin tamamı" }).click();
  await page.waitForTimeout(600);
  const top = south - 0.00015 + 3 * 0.0011;
  await canvas.click({ position: await pixelOf(map, town, [west - 0.0002 + 2 * 0.0016, top]) });
  await expect(card).toContainText("KB24");
  await card.getByRole("button", { name: "Nereden geliyor" }).click();
  await page.waitForTimeout(600);
  await look("label");
  const covered = [west - 0.0002, top, west - 0.0002 + 2 * 0.0016, top];
  const along = async (part: number, steps: readonly number[]) => {
    const { x, y } = await pixelOf(map, covered, [west - 0.0002 + part * 0.0016, top]);
    return await Promise.all(steps.map((step) => colourAt(map, { x: x + step, y })));
  };
  // The answer lies over the pipes: between a manhole and the size of the pipe, a few pixels on a phone, it is blue and not
  // brown.
  const blue = (await along(1, [3, 4, 5, 6, 7])).map((colour) => colour.blue - colour.red);
  expect(Math.max(...blue)).toBeGreaterThan(30);
  // A manhole on the way lies over the line, but still under the arrows, which it would hide on a canvas above theirs: a ring
  // that is white inside, and a small dot on a phone.
  const [middle] = await along(1, [0]);
  expect((middle?.blue ?? 255) - (middle?.red ?? 0)).toBeLessThan(30);
  // The pipes below it have stepped back with their sizes, so nothing interrupts the line.
  const across = await along(1.5, [-12, -8, -4, 0, 4, 8, 12]);
  expect(Math.max(...across.map(({ red }) => red))).toBeLessThan(100);

  // A pipe under the answer that somebody presses stands out from the others, twice as wide.
  const { x: manhole } = await pixelOf(map, covered, [west - 0.0002 + 0.0016, top]);
  // Between the manhole and the size of the pipe again.
  const widthOfPipe = async () =>
    Math.max(...(await Promise.all([4, 5, 6, 7].map((step) => widestBlue(map, manhole + step)))));
  const before = await widthOfPipe();
  await canvas.click({ position: await pixelOf(map, covered, [west - 0.0002 + 1.28 * 0.0016, top]) });
  await expect(card).toContainText("Ø300 beton");
  await expect.poll(widthOfPipe).toBeGreaterThan(before + 2);
  await look("pipe");
  await card.getByRole("button", { name: "Kapat" }).click();

  // Every name in the row stands there whole. The menu at its end has them all, also those that the row has no room for.
  const more = map.getByRole("button", { name: /^Katmanlar: \+/ });
  const frame = await map.boundingBox();
  const names = await legend.getByRole("switch").all();
  const layers = await legend.locator('[role="switch"]').count();
  for (const name of names) {
    const box = await name.boundingBox();
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual((frame?.x ?? 0) + (frame?.width ?? 0));
  }
  if (!(await more.isVisible())) {
    expect(names).toHaveLength(layers);
    return;
  }
  expect(await more.innerText()).toContain(`+${layers - names.length}`);
  const last = await names.at(-1)?.boundingBox();
  expect((await more.boundingBox())?.x).toBeGreaterThanOrEqual((last?.x ?? 0) + (last?.width ?? 0));
  if (process.env.LOOK) {
    await more.click();
    await look("menu");
    await page.keyboard.press("Escape");
  }
  await switchLayer(map, "Deşarj noktaları", false);
});

test("a press takes the nearer of two lines that lie side by side", async ({ page }) => {
  await openPage(page, "map");
  const map = demo(page, "Şebeke ve bir sorunun cevabı").locator('[data-slot="map-view"]');
  await map.scrollIntoViewIfNeeded();
  await map.locator("[data-drawn]").waitFor();
  const [west, south] = [32.8512, 39.9196];
  const town = [west - 0.0006, south - 0.0008, west + 0.0098, south + 0.0036];
  // Beside the sewer of the third row lies a drain, whose layer is over it: on a phone two pixels away.
  const sewer = [west - 0.0002 + 1.5 * 0.0016, south - 0.00015 + 2 * 0.0011];
  await map.locator('[data-slot="map-view-canvas"]').click({ position: await pixelOf(map, town, sewer) });
  await expect(map.locator('[data-slot="map-view-details"]')).toContainText("Ø300 beton");
});

test("of two points at one place a press takes the one whose name the map shows", async ({ page }) => {
  await openPage(page, "map");
  const map = demo(page, "Şebeke ve bir sorunun cevabı").locator('[data-slot="map-view"]');
  await map.scrollIntoViewIfNeeded();
  await map.locator("[data-drawn]").waitFor();
  const [west, south] = [32.8512, 39.9196];
  const town = [west - 0.0006, south - 0.0008, west + 0.0098, south + 0.0036];
  // The first valve, on the main below the second row.
  const valve = [west - 0.0002 + 0.0016 - 0.00008, south - 0.00015 + 0.0011 - 0.00008];
  await map.locator('[data-slot="map-view-canvas"]').click({ position: await pixelOf(map, town, valve) });
  await expect(map.locator('[data-slot="map-view-details"]')).toContainText("Mahalle girişi");
});

test("a press on the map draws no ring around it, and a key does", async ({ page }) => {
  const map = await openMap(page);
  const canvas = map.locator('[data-slot="map-view-canvas"]');
  const ring = () =>
    canvas.evaluate((element) => {
      const last = element.parentElement?.lastElementChild;
      return last ? getComputedStyle(last).boxShadow : "";
    });
  await canvas.click({ position: { x: 20, y: 200 } });
  await expect(canvas).toBeFocused();
  expect(await ring()).toBe("none");
  await page.keyboard.press("ArrowLeft");
  expect(await ring()).not.toBe("none");
});

test("the map moves so far that a chosen shape does not hide under its card", async ({ page }, info) => {
  await openPage(page, "map");
  const map = demo(page, "Şebeke ve bir sorunun cevabı").locator('[data-slot="map-view"]');
  await map.evaluate((element) => element.scrollIntoView({ block: "center" }));
  await map.locator("[data-drawn]").waitFor();
  const canvas = map.locator('[data-slot="map-view-canvas"]');
  /** Whether the pipe that goes to the east from a manhole begins at a place, and whether the ring of a chosen one lies around it. */
  const isAt = async ({ x, y }: { x: number; y: number }) => {
    // A thin line may lie a pixel above or below its computed place.
    const steps = Array.from({ length: 21 }, (_, at) => at - 10);
    const across = await Promise.all(
      steps.map((step) => Promise.all([-1, 0, 1].map((down) => colourAt(map, { x: x + step, y: y + down })))),
    );
    const amber = steps.filter((_, at) => across[at]?.some(({ red, blue }) => red - blue > 60));
    return { pipe: amber.some((step) => step > 0), ring: amber.some((step) => step < -3) };
  };
  // The first manhole of the southern street, in the corner where the card stands.
  const [west, south] = [32.8512, 39.9196];
  const town = [west - 0.0006, south - 0.0008, west + 0.0098, south + 0.0036];
  const manhole = await pixelOf(map, town, [west - 0.0002, south - 0.00015]);
  if (info.project.name.startsWith("phone")) {
    // The map is higher there, so the street stands above the card until somebody moves it down.
    await canvas.press("ArrowUp");
    manhole.y += 128;
  }
  await expect.poll(() => isAt(manhole)).toEqual({ pipe: true, ring: false });
  await canvas.click({ position: manhole });
  const card = map.locator('[data-slot="map-view-details"]');
  await expect(card).toBeVisible();
  const top = await card.evaluate((element) => (element as HTMLElement).offsetTop);
  expect(manhole.y, "the card stands over the place of the press").toBeGreaterThan(top);
  await expect.poll(() => isAt({ x: manhole.x, y: top - 24 })).toEqual({ pipe: true, ring: true });
  if (process.env.LOOK) await map.screenshot({ path: `${process.env.LOOK}/kart-${info.project.name}.png` });
});

// The map of the demo that draws: its box, and the latitude on which all its water mains lie.
const [east, north] = [32.8512, 39.9196];
const mains = north - 0.00015 + 0.0011 - 0.00008;
const drawingBox = [
  east - 0.0002 + 0.0016,
  north - 0.00015 + 0.0011 - 0.0005,
  east - 0.0002 + 3 * 0.0016,
  north - 0.00015 + 0.0011 + 0.0003,
];
/** A place in it, so many shares of its width from the west, and so many degrees beside the mains. */
const spot = (share: number, beside = 0) => [(drawingBox[0] ?? 0) + share * 0.0032 - 0.00008, mains + beside];

/** The map on which somebody draws, and their mouse on a desktop or their finger on a phone. */
async function openDrawing(page: Page, project: string) {
  await openPage(page, "map");
  const part = demo(page, "Haritada çizim");
  const map = part.locator('[data-slot="map-view"]');
  await map.locator("[data-drawn]").waitFor();
  // Only now: the page is longer than before its maps came.
  await map.evaluate((element) => element.scrollIntoView({ block: "center" }));
  const hasFinger = project.startsWith("phone");
  const onPage = async ([x = 0, y = 0]: number[], [right, down] = [0, 0]) => {
    const box = await map.boundingBox();
    if (!box) throw new Error("the map has no box");
    const at = await pixelOf(map, drawingBox, [x, y]);
    return { x: box.x + at.x + right, y: box.y + at.y + down };
  };
  return {
    map,
    card: map.locator('[data-slot="map-view-details"]'),
    /** Presses a button above the map, which may stand at the lower edge of a phone, with the map still below it. */
    async start(name: string) {
      await part.getByRole("button", { name, exact: true }).first().click();
      await map.scrollIntoViewIfNeeded();
    },
    /** Presses a place, or so many pixels to the right of it and below it. */
    async press(place: number[], aside: [number, number] = [0, 0]) {
      const { x, y } = await onPage(place, aside);
      if (hasFinger) await page.touchscreen.tap(x, y);
      else await page.mouse.click(x, y);
    },
    /** Rests the mouse on a place. */
    async hover(place: number[]) {
      const { x, y } = await onPage(place);
      await page.mouse.move(x, y);
    },
    /** Drags one place to another, or to so many pixels beside it, on a map that has moved by `moved` pixels since it opened. */
    async drag(
      from: number[],
      to: number[],
      aside: [number, number],
      {
        moved = [0, 0],
        button = "left",
        before = async () => {},
      }: { moved?: [number, number]; button?: "left" | "right"; before?: () => Promise<void> } = {},
    ) {
      const [start, end] = [await onPage(from, moved), await onPage(to, aside)];
      const steps = [0.3, 0.7, 1].map((share) => ({
        x: start.x + share * (end.x - start.x),
        y: start.y + share * (end.y - start.y),
      }));
      if (!hasFinger) {
        await page.mouse.move(start.x, start.y);
        await page.mouse.down({ button });
        for (const { x, y } of steps) await page.mouse.move(x, y);
        await before();
        await page.mouse.up({ button });
        return;
      }
      const finger = await page.context().newCDPSession(page);
      await finger.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [start] });
      for (const touch of steps) {
        await finger.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [touch] });
      }
      await finger.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    },
    /** Zooms the map with two fingers, the first of which comes down on a place and has moved a little before the second. */
    async pinch(place: number[]) {
      const { x, y } = await onPage(place);
      const fingers = await page.context().newCDPSession(page);
      const touch = (type: "touchStart" | "touchMove" | "touchEnd", ...at: [number, number][]) =>
        fingers.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: at.map(([right, down], id) => ({ x: x + right, y: y + down, id })),
        });
      await touch("touchStart", [0, 0]);
      await touch("touchMove", [8, 0]);
      await touch("touchStart", [8, 0], [40, 60]);
      await touch("touchMove", [-10, -20], [60, 80]);
      await touch("touchMove", [-20, -30], [70, 90]);
      await touch("touchEnd");
    },
    /** Presses a key, and waits until the map that it moved stands still: two pictures of it in a row are the same. */
    async key(name: string) {
      await page.keyboard.press(name);
      let before = "";
      const stands = async () => {
        const now = (await map.screenshot()).toString("base64");
        const isSame = now === before;
        before = now;
        return isSame;
      };
      await expect.poll(stands).toBe(true);
    },
    async coordinates(): Promise<number[] | number[][] | number[][][]> {
      const said = (await part.getByText(/^Son çizim: /).textContent()) ?? "";
      return JSON.parse(said.replace("Son çizim: ", "")).coordinates;
    },
    async look(name: string) {
      if (process.env.LOOK)
        await map.screenshot({ path: `${process.env.LOOK}/cizim-${name}-${project}.png` });
    },
  };
}

test("somebody puts a point exactly on a line, and drags it along that line", async ({ page }, info) => {
  const { card, start, press, drag, coordinates, look } = await openDrawing(page, info.project.name);
  await start("Vana ekle");
  await expect(card).toContainText("Vananın yerine basın.");
  const add = card.getByRole("button", { name: "Ekle", exact: true });
  await expect(add).toBeDisabled();

  // Beside the main, and still on it.
  await press(spot(0.25), [0, -7]);
  await expect(card).toContainText(/Ø200 PE hattının üzerinde\. Batı ucundan 6\d,\d m uzakta\./);
  await look("vana");
  // Far from it, on nothing.
  await press(spot(0.25), [0, -60]);
  await expect(card).toContainText("Boş bir yerde duruyor");
  await expect(card.getByRole("combobox", { name: "Şebeke" })).toBeVisible();
  await expect(add).toBeDisabled();
  // Another press takes the point there, and so does a drag, which leaves the map where it is.
  await press(spot(0.25), [0, 5]);
  await expect(card).toContainText(/ucundan 6\d,\d m uzakta/);
  await drag(spot(0.25), spot(0.4), [0, 6]);
  await expect(card).toContainText(/ucundan 10\d,\d m uzakta/);
  await add.click();
  await expect(card).toHaveCount(0);
  const [x = 0, y = 0] = (await coordinates()) as number[];
  expect(y).toBe(mains);
  expect(Math.abs(x - (spot(0.4)[0] ?? 0))).toBeLessThan(0.00005);
});

test("the map moves so far that a place does not hide under the card that asks about it", async ({
  page,
}, info) => {
  const { map, card, start, look } = await openDrawing(page, info.project.name);
  await start("Vana ekle");
  await expect(card).toBeVisible();
  const topOf = () => card.evaluate((element) => (element as HTMLElement).offsetTop);
  const [before, box] = [await topOf(), await map.boundingBox()];
  if (!box) throw new Error("the map has no box");
  // Right above the card, on nothing: the card asks for the network, and is higher from then on. On a phone it is as wide as
  // the map, so it also covers a place at the right, where the buttons of the map stand without it.
  const isPhone = info.project.name.startsWith("phone");
  const y = before - 8;
  /** The most blue around a place: the mark of a valve is blue, and nothing else is so far from the mains. */
  const blueAt = async (x: number, height: number) => {
    const steps = [-6, -3, 0, 3, 6].flatMap((right) => [-3, 0, 3].map((down) => [right, down] as const));
    const found = await Promise.all(
      steps.map(([right, down]) => colourAt(map, { x: x + right, y: height + down })),
    );
    return Math.max(...found.map(({ red, blue }) => blue - red));
  };
  for (const x of isPhone ? [120, box.width - 40] : [120]) {
    if (isPhone) await page.touchscreen.tap(box.x + x, box.y + y);
    else await page.mouse.click(box.x + x, box.y + y);
    await expect(card.getByRole("combobox", { name: "Şebeke" })).toBeVisible();
    const top = await topOf();
    expect(y, "the card stands over the place of the press").toBeGreaterThan(top);
    await expect.poll(() => blueAt(x, top - 24)).toBeGreaterThan(80);
    await look(`soru-${x}`);
    await card.getByRole("button", { name: "Vazgeç" }).click();
    await start("Vana ekle");
  }
});

test("a double press ends a line although the map moves under it, and a step elsewhere leaves the map in its place", async ({
  page,
}, info) => {
  const { map, card, start, press, key, coordinates } = await openDrawing(page, info.project.name);
  const isPhone = info.project.name.startsWith("phone");
  await start("Hat çiz");
  await expect(card).toBeVisible();
  const [top, box] = [
    await card.evaluate((element) => (element as HTMLElement).offsetTop),
    await map.boundingBox(),
  ];
  if (!box) throw new Error("the map has no box");
  const pressAt = async (x: number, y: number, times = 1) => {
    if (!isPhone) return page.mouse.click(box.x + x, box.y + y, { clickCount: times });
    for (let time = 0; time < times; time++) await page.touchscreen.tap(box.x + x, box.y + y);
  };
  await press(spot(0.4, 0.0004));
  // Right above the card, from which the map takes the corner away between the two presses.
  await pressAt(60, top - 6, 2);
  await expect(card).toHaveCount(0);
  expect(await coordinates()).toHaveLength(2);

  // Somebody moves the map until the last corner lies under the card, and then takes the first one elsewhere.
  await start("Hat çiz");
  await pressAt(60, top - 148);
  await pressAt(150, top - 88);
  await expect(card).toContainText("2 köşe");
  // A key moves the map by so many pixels.
  await key("ArrowUp");
  const first = [60, top - 148 + 128] as const;
  const corner = async (x: number) => {
    const { red, green, blue } = await colourAt(map, { x, y: first[1] });
    return Math.min(red, green, blue);
  };
  await expect.poll(() => corner(first[0]), "the first corner stands above the card").toBeGreaterThan(235);
  if (isPhone) {
    const finger = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", ...right: number[]) =>
      finger.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: right.map((aside) => ({ x: box.x + first[0] + aside, y: box.y + first[1] })),
      });
    await touch("touchStart", 0);
    for (const aside of [15, 40, 60]) await touch("touchMove", aside);
    await touch("touchEnd");
  } else {
    await page.mouse.move(box.x + first[0], box.y + first[1]);
    await page.mouse.down();
    await page.mouse.move(box.x + first[0] + 60, box.y + first[1], { steps: 4 });
    await page.mouse.up();
  }
  await expect.poll(() => corner(first[0] + 60), "the corner stays where it was let go").toBeGreaterThan(235);
  await expect.poll(() => corner(first[0])).toBeLessThan(235);
  // The map would have moved by now, and the corner with it.
  await key("Shift");
  expect(await corner(first[0] + 60)).toBeGreaterThan(235);
});

test("a line goes on from press to press, from a point to a line, and ends on its last corner", async ({
  page,
}, info) => {
  const { card, start, press, coordinates, look } = await openDrawing(page, info.project.name);
  await start("Hat çiz");
  const undo = card.getByRole("button", { name: "Geri al" });
  await expect(undo).toBeDisabled();
  // The first valve lies there, and its sign is as wide as this.
  await press(spot(0), [3, -4]);
  await expect(card).toContainText("Köşelere sırayla basın.");
  await press(spot(0.3, 0.00025));
  await expect(card).toContainText(/^Hat çiz2 köşe, 8\d,\d m\./);
  await press(spot(0.5, 0.0003));
  await expect(card).toContainText("3 köşe");
  await undo.click();
  await expect(card).toContainText("2 köşe");
  await press(spot(0.7), [0, 6]);
  await expect(card).toContainText("3 köşe");
  await look("hat");
  // A press on a corner in the middle says nothing, and one on the last corner that the line is finished.
  await press(spot(0.3, 0.00025));
  await expect(card).toContainText("3 köşe");
  await press(spot(0.7));
  await expect(card).toHaveCount(0);
  const line = (await coordinates()) as number[][];
  expect(line).toHaveLength(3);
  expect(line[0]).toEqual([east - 0.0002 + 0.0016 - 0.00008, mains]);
  expect(line[2]?.[1]).toBe(mains);
});

test("an area gets its corners one by one, and the next one lies beside it without a gap", async ({
  page,
}, info) => {
  const { card, start, press, drag, coordinates, look } = await openDrawing(page, info.project.name);
  const ring = async () => ((await coordinates()) as number[][][])[0] ?? [];
  await start("Yeşil alan çiz");
  const [first, second, third, fourth] = [
    spot(0.1, 0.00006),
    spot(0.4, 0.00006),
    spot(0.4, 0.00045),
    spot(0.1, 0.00045),
  ];
  for (const corner of [first, second]) await press(corner);
  // Two corners are no area yet, so a second press on the last one ends nothing.
  await press(second);
  await expect(card).toContainText("Köşelere sırayla basın.");
  await press(third);
  await expect(card).toContainText(/3 köşe, \d\.\d{3} m²\./);
  // Its edges would cross there.
  await press(spot(0.25, -0.0001));
  await expect(card).toContainText("Alanın kenarları birbirini kesiyor.");
  await expect(card.getByRole("button", { name: "Bitir" })).toBeDisabled();
  await card.getByRole("button", { name: "Geri al" }).click();
  await press(fourth);
  await expect(card).toContainText(/4 köşe, \d\.\d{3} m²\./);
  await look("alan");
  await press(first);
  await expect(card).toHaveCount(0);
  const lawn = await ring();
  expect(lawn).toHaveLength(5);
  expect(lawn[4]).toEqual(lawn[0]);

  // A corner near the edge of the first area lies exactly on it, and one near its corner exactly on that.
  await start("Yeşil alan çiz");
  await press(second, [4, 3]);
  await press(spot(0.8, 0.00006));
  await press(spot(0.8, 0.00045));
  await press(third, [4, 3]);
  await press(second);
  await expect(card).toHaveCount(0);
  const beside = await ring();
  expect([beside[0], beside[3]]).toEqual([lawn[1], lawn[2]]);

  // It takes another shape: a corner comes along, an edge gives another one, and a press takes one away.
  // Two presses at once would be a double one, which zooms the map.
  await page.waitForTimeout(300);
  await press(spot(0.6, 0.00025));
  await card.getByRole("button", { name: "Sınırı düzelt" }).click();
  await expect(card).toContainText("Köşeleri sürükleyin.");
  await drag(spot(0.8, 0.00045), spot(0.9, 0.00045), [0, 0]);
  await expect(card).toContainText("4 köşe");
  await drag(spot(0.6, 0.00006), spot(0.6, 0.00026), [0, 0]);
  await expect(card).toContainText("5 köşe");
  await look("alan-duzelt");
  await press(spot(0.6, 0.00026));
  await expect(card).toContainText("4 köşe");
  await press(spot(0.8, 0.00006));
  await expect(card).toContainText("3 köşe");
  // Three corners are the least.
  await press(spot(0.9, 0.00045));
  await expect(card).toContainText("3 köşe");
  await card.getByRole("button", { name: "Bitir" }).click();
  expect(await ring()).toHaveLength(4);
});

test("a line goes through the points that somebody picks", async ({ page }, info) => {
  const { map, card, start, press, hover, drag, coordinates, look } = await openDrawing(
    page,
    info.project.name,
  );
  await start("Noktaları birleştir");
  await expect(card).toContainText("Ölçülen noktalara sırayla basın.");
  const [one, two, three, four, six] = [
    spot(0.08),
    spot(0.27, 0.0002),
    spot(0.46, 0.0002),
    spot(0.65, 0.00022),
    spot(0.46, -0.00015),
  ];
  for (const point of [one, two, four]) await press(point, [2, -2]);
  await expect(card).toContainText("3 köşe");
  // Beside all of them nothing happens, and the point that the line passes comes in between.
  await press(spot(0.7, -0.00025));
  await expect(card).toContainText("3 köşe");
  await press(three, [0, 2]);
  await expect(card).toContainText("4 köşe");
  await look("noktalar");
  // An end may lie on a main, and a second press takes a corner out.
  await press(spot(0.95));
  await expect(card).toContainText("5 köşe");
  await press(two);
  await expect(card).toContainText("4 köşe");
  // The main runs on there, so it is nearer to this press than the corner, which the press means.
  await press(spot(0.95), [4, 3]);
  await expect(card).toContainText("3 köşe");
  let passed = [one, three, four];
  // A pull of the line onto a point takes that one in. A finger between two of these points would mean one of them.
  if (!info.project.name.startsWith("phone")) {
    await hover(spot(0.555, 0.00021));
    await expect(map.locator("[data-drawn]")).toHaveCSS("cursor", "move");
    const between = spot(0.27, 0.0001);
    await drag(between, spot(0.6, -0.0001), [0, 0]);
    await expect(card).toContainText("3 köşe");
    await drag(between, six, [2, 2]);
    await expect(card).toContainText("4 köşe");
    // Between its ends the line only crosses a main, and takes no corner there.
    await press(spot(0.46));
    await expect(card).toContainText("4 köşe");
    passed = [one, six, three, four];
  }
  // The last point is no end: a double press takes it out, and that is all.
  await press(four);
  await press(four);
  await expect(card).toContainText(`${passed.length - 1} köşe`);
  await card.getByRole("button", { name: "Geri al" }).click();
  await look("noktalar-sonra");
  await card.getByRole("button", { name: "Bitir" }).click();
  await expect(card).toHaveCount(0);
  const line = (await coordinates()) as number[][];
  expect(line).toHaveLength(passed.length);
  for (const [at, point] of passed.entries()) {
    expect(Math.abs((line[at]?.[0] ?? 0) - (point[0] ?? 0))).toBeLessThan(0.0000001);
    expect(Math.abs((line[at]?.[1] ?? 0) - (point[1] ?? 0))).toBeLessThan(0.0000001);
  }
});

test("a point that moves takes the ends of its lines along", async ({ page }, info) => {
  const { card, press, drag, coordinates, look } = await openDrawing(page, info.project.name);
  // The second valve, between two mains.
  await press(spot(1));
  await expect(card).toContainText("V2");
  await card.getByRole("button", { name: "Taşı" }).click();
  await expect(card).toContainText("Yeni yerine basın");
  await drag(spot(1), spot(0.9, 0.0002), [0, 0]);
  await expect(card).toContainText(/Eski yerinden 3\d,\d m uzakta\./);
  await look("tasi");
  await card.getByRole("button", { name: "Taşı" }).click();
  await expect(card).toHaveCount(0);
  const [x = 0, y = 0] = (await coordinates()) as number[];
  expect(Math.abs(y - mains - 0.0002)).toBeLessThan(0.00001);
  // Halfway to the end that did not move.
  await press([((spot(0.5)[0] ?? 0) + x) / 2, (mains + y) / 2]);
  await expect(card).toContainText("Ø200 PE");
});

test("a line takes another course", async ({ page }, info) => {
  const { map, card, press, drag, key, coordinates, look } = await openDrawing(page, info.project.name);
  // The first main, between its label and its end.
  await press(spot(0.4));
  await expect(card).toContainText("Ø200 PE");
  await card.getByRole("button", { name: "Güzergâhı düzelt" }).click();
  await expect(card).toContainText("Köşeleri sürükleyin.");

  // A pull at the line makes a corner, and another one between that and the end.
  await drag(spot(0.25), spot(0.25, 0.0002), [0, 0]);
  await expect(card).toContainText("3 köşe");
  await drag(spot(0.375, 0.0001), spot(0.4, 0.0002), [0, 0]);
  await expect(card).toContainText("4 köşe");
  await look("guzergah");
  // A press beside the line changes nothing, and one on a corner takes it away.
  await press(spot(0.2, -0.0002));
  await press(spot(0.25, 0.0002));
  await card.getByRole("button", { name: "Bitir" }).click();
  await expect(card).toHaveCount(0);
  let line = (await coordinates()) as number[][];
  expect(line).toHaveLength(3);
  expect([line[0]?.[1], line[2]?.[1]]).toEqual([mains, mains]);
  expect(Math.abs((line[1]?.[1] ?? 0) - mains - 0.0002)).toBeLessThan(0.00001);

  // The keys reach what stands in the middle of the map, so the corner comes there, away from the mains, which would hold it.
  const canvas = map.locator('[data-slot="map-view-canvas"]');
  await press([((spot(0.4)[0] ?? 0) + (spot(0.5)[0] ?? 0)) / 2, mains + 0.0001]);
  await card.getByRole("button", { name: "Güzergâhı düzelt" }).click();
  await canvas.focus();
  await key("ArrowDown");
  const [box, main] = [await map.boundingBox(), await pixelOf(map, drawingBox, spot(0.5))];
  const aside: [number, number] = [(box?.width ?? 0) / 2 - main.x, (box?.height ?? 0) / 2 - main.y];
  await drag(spot(0.4, 0.0002), spot(0.5), aside, { moved: [0, -128] });
  // Backspace takes it away, and the undo brings it back.
  await canvas.focus();
  await key("Backspace");
  await expect(card).toContainText("2 köşe");
  await card.getByRole("button", { name: "Geri al" }).click();
  await expect(card).toContainText("3 köşe");
  // Enter takes hold of it. The first Escape only lets it go again, where it was.
  await canvas.focus();
  await key("Enter");
  await key("Escape");
  // What is held goes, wherever the map has taken it.
  await key("Enter");
  await key("ArrowUp");
  await key("Backspace");
  await expect(card).toContainText("2 köşe");
  await card.getByRole("button", { name: "Geri al" }).click();
  await canvas.focus();
  await key("ArrowDown");
  await key("Enter");
  await key("ArrowUp");
  await key("Enter");
  await look("guzergah-tuslar");
  await card.getByRole("button", { name: "Bitir" }).click();
  await expect(card).toHaveCount(0);
  line = (await coordinates()) as number[][];
  expect(line).toHaveLength(3);
  // It lay 128 pixels below there, which are 0.0004 degrees on a desktop and more on a phone.
  expect(line[1]?.[1]).toBeGreaterThan(mains - 0.0004);
});

test("somebody draws with the keys alone", async ({ page }, info) => {
  const { map, card, start, key, coordinates, look } = await openDrawing(page, info.project.name);
  await start("Hat çiz");
  await map.locator('[data-slot="map-view-canvas"]').focus();
  // Enter stops the map that the arrow still moves, and puts the place there.
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect(card).toContainText("Köşelere sırayla basın.");
  await page.keyboard.press("Backspace");
  await expect(card).toContainText("Hattın başladığı yere basın.");
  await page.keyboard.press("Enter");
  await key("ArrowRight");
  await look("tuslar");
  await page.keyboard.press("Enter");
  await expect(card).toContainText("2 köşe");
  // The map has not moved since, so its middle is the last corner.
  await page.keyboard.press("Enter");
  await expect(card).toHaveCount(0);
  expect(await coordinates()).toHaveLength(2);

  await start("Vana ekle");
  await map.locator('[data-slot="map-view-canvas"]').focus();
  await page.keyboard.press("Escape");
  await expect(card).toHaveCount(0);
});

test("a slip changes nothing in a drawing", async ({ page }, info) => {
  const { card, start, press, drag, pinch, coordinates } = await openDrawing(page, info.project.name);
  if (info.project.name.startsWith("phone")) {
    // The first of two fingers that zoom the map lies on the line, and makes no corner there.
    await press(spot(0.4));
    await card.getByRole("button", { name: "Güzergâhı düzelt" }).click();
    await pinch(spot(0.25));
    await card.getByRole("button", { name: "Bitir" }).click();
    expect(await coordinates()).toHaveLength(2);
    return;
  }
  await start("Vana ekle");
  await press(spot(0.25));
  // Escape takes back a drag that has not ended, and the right button drags nothing.
  await drag(spot(0.25), spot(0.4), [0, 40], { before: () => page.keyboard.press("Escape") });
  await drag(spot(0.25), spot(0.4), [0, 40], { button: "right" });
  await card.getByRole("button", { name: "Ekle", exact: true }).click();
  const [x = 0, y = 0] = (await coordinates()) as number[];
  expect(y).toBe(mains);
  expect(Math.abs(x - (spot(0.25)[0] ?? 0))).toBeLessThan(0.00005);
});

test("the keys go on at the map when a button of its card goes, and a window around it stays open", async ({
  page,
}, info) => {
  const { map, card, start, press } = await openDrawing(page, info.project.name);
  const canvas = map.locator('[data-slot="map-view-canvas"]');
  const undo = card.getByRole("button", { name: "Geri al" });
  await start("Hat çiz");
  // Nothing to take back yet, so there is nothing to undo either.
  await canvas.focus();
  await page.keyboard.press("Backspace");
  await expect(undo).toBeDisabled();
  await press(spot(0.25, 0.0002));
  await undo.click();
  await expect(undo).toBeDisabled();
  await expect(canvas).toBeFocused();
  await card.getByRole("button", { name: "Vazgeç" }).press("Enter");
  await expect(card).toHaveCount(0);
  await expect(canvas).toBeFocused();

  // A window hears the key on the document, before the map does, and leaves alone what is taken already.
  await page.evaluate(() =>
    document.addEventListener(
      "keydown",
      ({ defaultPrevented }) => document.body.setAttribute("data-taken", String(defaultPrevented)),
      true,
    ),
  );
  const heard = () => page.locator("body").getAttribute("data-taken");
  await start("Vana ekle");
  await canvas.focus();
  await page.keyboard.press("Escape");
  await expect(card).toHaveCount(0);
  expect(await heard()).toBe("true");
  // Once nobody draws, the key is for the window again.
  await expect(async () => {
    await page.keyboard.press("Escape");
    expect(await heard()).toBe("false");
  }).toPass();
});

test("a map fills its page to the edges, the row above it keeps its room, and a panel stands beside it", async ({
  page,
}, info) => {
  await openPage(page, "map");
  const example = demo(page, "Sayfayı dolduran harita");
  await example.scrollIntoViewIfNeeded();
  await example.locator("[data-drawn]").waitFor();
  const boxOf = async (slot: string) => {
    const box = await example.locator(`[data-slot="${slot}"]`).first().boundingBox();
    if (!box) throw new Error(`no box: ${slot}`);
    return { ...box, right: box.x + box.width, bottom: box.y + box.height };
  };
  // Where it opens: a pipe of the northern street, between a manhole and its label. At its end stands its arrow.
  const view = example.locator('[data-slot="map-view"]');
  const [west, south] = [32.8512, 39.9196];
  const town = [west - 0.0006, south - 0.0008, west + 0.0098, south + 0.0036];
  const pipe = await pixelOf(view, town, [west - 0.0002 + 3.12 * 0.0016, south - 0.00015 + 3 * 0.0011]);
  // The thin line runs to the east, and may lie a pixel beside its computed place.
  const isPipe = async () => {
    const across = await Promise.all([-1, 0, 1].map((step) => colourAt(view, { ...pipe, y: pipe.y + step })));
    return across.some(({ red, blue }) => red - blue > 60);
  };
  expect(await isPipe()).toBe(true);
  const [whole, filters, map] = [await boxOf("page"), await boxOf("filter-bar"), await boxOf("map-view")];
  expect(map.x).toBeCloseTo(whole.x, 0);
  expect(map.right).toBeCloseTo(whole.right, 0);
  expect(map.bottom).toBeCloseTo(whole.bottom, 0);
  expect(map.y - filters.bottom).toBeGreaterThanOrEqual(12);
  // One field has nothing beyond its end, so it does not fade there.
  const row = example.locator('[data-slot="filter-bar"] fieldset');
  expect(await row.evaluate((element) => getComputedStyle(element).maskImage)).toBe("none");

  const search = example.getByRole("combobox", { name: "Haritada ara" });
  await search.click();
  await page.getByRole("option", { name: "Kavak Sokak" }).click();
  await expect(search).toContainText("Kavak Sokak");

  // The panel about it stands beside the map on a wide screen, and under it on a phone, and the map keeps more than half.
  const panel = example.getByRole("complementary", { name: "Bulunan sokak" });
  await expect(panel).toContainText("Kavak Sokak");
  const [left, about] = [await boxOf("map-view"), await boxOf("map-panel")];
  expect(about.right).toBeCloseTo(whole.right, 0);
  expect(about.bottom).toBeCloseTo(whole.bottom, 0);
  if ((page.viewportSize()?.width ?? 0) < 768) {
    expect(left.right).toBeCloseTo(whole.right, 0);
    expect(about.y).toBeCloseTo(left.bottom, 0);
  } else {
    expect(left.bottom).toBeCloseTo(whole.bottom, 0);
    expect(about.x).toBeCloseTo(left.right, 0);
    expect(left.width).toBeGreaterThan(about.width);
  }
  if (process.env.LOOK)
    await example.screenshot({ path: `${process.env.LOOK}/panel-${info.project.name}.png` });
  const body = panel.locator('[data-slot="map-panel-body"]');
  // A long text scrolls under the head of the panel, which stays. It never makes the map higher, which would then end below
  // the window.
  const name = panel.getByRole("heading", { name: "Kavak Sokak" });
  const top = (await name.boundingBox())?.y;
  const scrolls = await body.evaluate((element) => {
    const text = document.createElement("div");
    text.style.height = "80rem";
    element.append(text);
    element.scrollTop = 400;
    const { clientHeight, scrollHeight, scrollTop } = element;
    return { clientHeight, scrollHeight, scrollTop };
  });
  expect(scrolls.scrollHeight).toBeGreaterThan(scrolls.clientHeight + 300);
  expect(scrolls.scrollTop).toBe(400);
  expect((await name.boundingBox())?.y).toBe(top);
  expect((await boxOf("page")).height).toBeCloseTo(whole.height, 0);
  const { width = 0, height = 0 } = page.viewportSize() ?? {};
  const full = await boxOf("map-panel");
  if (width < 768) expect(full.height).toBeLessThanOrEqual(Math.ceil(height * 0.45));
  else {
    expect(full.height).toBeCloseTo(left.height, 0);
    expect((await boxOf("map-view")).height).toBeCloseTo(left.height, 0);
  }
  await body.evaluate((element) => element.lastElementChild?.remove());
  // The found street lies exactly on the pipes in it, and a press between two manholes still means the pipe.
  const [north, start] = [south - 0.00015 + 3 * 0.0011, west - 0.0002];
  const inStreet = (column: number) =>
    pixelOf(view, [start, north, start + 6 * 0.0016, north], [start + column * 0.0016, north]);
  const canvas = view.locator('[data-slot="map-view-canvas"]');
  // On a phone the bar of the showcase stands over the top of the example.
  await view.evaluate((element) => element.scrollIntoView({ block: "center" }));
  await canvas.click({ position: await inStreet(2.5) });
  const card = view.locator('[data-slot="map-view-details"]');
  await expect(card).toContainText("Ø300 beton");
  await card.getByRole("button", { name: "Kapat" }).click();

  // The numbers of the list stand on the map, and either of the two chooses in the other.
  const rows = panel.getByRole("listitem").getByRole("button");
  await expect(rows).toHaveCount(4);
  const { red, green, blue } = await colourAt(view, { ...(await inStreet(3)), y: (await inStreet(3)).y + 7 });
  expect(blue, "the disc has the primary colour").toBeGreaterThan(Math.max(red, green) + 40);
  await canvas.click({ position: await inStreet(3) });
  const third = await rows.nth(2).innerText();
  await expect(card).toContainText(third);
  await expect(rows.nth(2)).toHaveAttribute("aria-current", "true");
  await rows.nth(1).click();
  await expect(card).toContainText(await rows.nth(1).innerText());
  if (width < 768) {
    // There the card lies over the panel, so the map stays in sight and its buttons stay.
    await expect(view.getByRole("button", { name: "Yakınlaştır" })).toBeVisible();
    const isOverPanel = async () => {
      const [ground, over, under] = [
        await boxOf("map-view"),
        await boxOf("map-view-details"),
        await boxOf("map-panel"),
      ];
      expect(over.y).toBeGreaterThan(ground.bottom);
      expect(under.bottom - over.bottom).toBeCloseTo(12, 0);
    };
    await expect(isOverPanel).toPass();
    // The panel may grow without a word to the map, such as once its content has come.
    const { height: before } = await boxOf("map-panel");
    await panel.evaluate((element, by) => element.style.setProperty("height", `${by}px`), before - 24);
    await expect(async () => expect((await boxOf("map-panel")).height).toBeCloseTo(before - 24, 0)).toPass();
    await expect(isOverPanel).toPass();
    await panel.evaluate((element) => element.style.removeProperty("height"));
  }
  await expect(panel.locator("[aria-current]")).toHaveCount(1);
  await expect(rows.nth(1)).toHaveAttribute("aria-current", "true");
  await card.getByRole("button", { name: "Kapat" }).click();
  await expect(panel.locator("[aria-current]")).toHaveCount(0);

  // Somebody leaves out the last manhole on its card. The three that are left would take the map twice as close, but it stays
  // where they work until the button shows them.
  const showAll = view.getByRole("button", { name: "Çizime dön" });
  const scale = view.locator('[data-slot="map-view-scale"]');
  await showAll.click();
  await page.waitForTimeout(500);
  await canvas.click({ position: await inStreet(6) });
  await expect(card).toContainText(await rows.nth(3).innerText());
  const far = await scale.innerText();
  await card.getByRole("button", { name: "Listeden çıkar" }).click();
  await expect(rows).toHaveCount(3);
  await page.waitForTimeout(500);
  expect(await scale.innerText()).toBe(far);
  await card.getByRole("button", { name: "Kapat" }).click();
  await showAll.click();
  await expect(scale).not.toHaveText(far);
  await page.waitForTimeout(500);
  // Another one takes its number in the order of the street.
  const rest = [start, north, start + 3 * 0.0016, north];
  await canvas.click({ position: await pixelOf(view, rest, [start + 0.0016, north]) });
  await card.getByRole("button", { name: "Listeye ekle" }).click();
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(1)).toHaveAttribute("aria-current", "true");
  await card.getByRole("button", { name: "Kapat" }).click();
  await panel.getByRole("button", { name: "Sokağı kapat" }).click();
  await expect(panel).toHaveCount(0);
  await expect(search).toContainText("Sokak ara");
  // The map stands again exactly where it stood before the search.
  await expect.poll(isPipe).toBe(true);
});

test("on a phone the actions of a page that a map fills float over the map and cover none of its buttons", async ({
  page,
  isMobile,
}, info) => {
  test.skip(!isMobile, "a desktop shows them in the row above the map");
  await openPage(page, "map");
  const example = demo(page, "Sayfayı dolduran harita");
  await example.scrollIntoViewIfNeeded();
  await example.locator("[data-drawn]").waitFor();
  const add = example.locator('[data-slot="page-fab"]').getByRole("button", { name: "Ekle" });
  const places = async () => {
    const parts = ["map-view-controls", "map-view-attribution"].map((slot) =>
      example.locator(`[data-slot="${slot}"]`),
    );
    const boxes = await Promise.all([add, ...parts].map((part) => part.boundingBox()));
    return boxes.map((box) => {
      if (!box) throw new Error("no box");
      return { top: box.y, bottom: box.y + box.height, right: box.x + box.width };
    });
  };
  const [button, zoom, source] = await places();
  if (!button || !zoom || !source) throw new Error("no place");
  expect(button.right).toBeCloseTo(zoom.right, 0);
  expect(button.top - zoom.bottom).toBeGreaterThanOrEqual(8);
  // The line that names the source of the map stays readable.
  expect(source.top - button.bottom).toBeGreaterThanOrEqual(8);
  if (process.env.LOOK)
    await example.screenshot({ path: `${process.env.LOOK}/action-${info.project.name}.png` });

  await add.click();
  const sheet = page.getByRole("dialog", { name: "Ekle" });
  await expect(sheet.getByRole("button")).toHaveText([/^Hat/, /^Baca/, "Vazgeç"]);
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();

  // The panel about a street needs the room of the button.
  await example.getByRole("combobox", { name: "Haritada ara" }).click();
  await page.getByRole("option", { name: "Kavak Sokak" }).click();
  await expect(example.getByRole("complementary", { name: "Bulunan sokak" })).toBeVisible();
  await expect(add).toHaveCount(0);
  // Where a page keeps its button, it stands over the panel, which makes the room, and not over the map.
  const room = await example.locator('[data-slot="page-body"]').evaluate((body) => {
    body.style.setProperty("--page-fab-room", "104px");
    const styleOf = (slot: string) =>
      getComputedStyle(body.querySelector(`[data-slot="${slot}"]`) as HTMLElement);
    return [styleOf("map-view-controls").bottom, styleOf("map-panel-body").paddingBottom];
  });
  expect(room).toEqual(["36px", "104px"]);
});

test("the coordinates of a drawing are saved as a closed ring", async ({ page }) => {
  await openPage(page, "map");
  await demo(page, "Koordinatları indir")
    .getByRole("button", { name: "Koordinatları indir" })
    .first()
    .click();
  const saved = page.waitForEvent("download");
  await page.getByRole("button", { name: /^NCN/ }).click();
  const file = await saved;
  expect(file.suggestedFilename()).toBe("parsel-101-7.ncn");
  const rows = (await readFile(await file.path(), "utf8")).trim().split("\r\n");
  expect(rows).toHaveLength(5);
  expect(rows[4]?.split(/\s+/).slice(1)).toEqual(rows[0]?.split(/\s+/).slice(1));
});

// The header of a window moves it. A press in a panel that its button opened started that too, and the click was lost.
test("the panel of a button in the header of a window takes its clicks, and the window stays", async ({
  page,
}) => {
  await openPage(page, "map");
  await demo(page, "Penceredeki harita").getByRole("button", { name: "Haritada göster" }).click();
  const window = page.getByRole("dialog", { name: "Parsel 101/7" });
  await window.locator("[data-drawn]").waitFor();
  const before = await window.boundingBox();
  await window.getByRole("button", { name: "Koordinatları indir" }).click();
  const saved = page.waitForEvent("download");
  await page.getByRole("button", { name: /^TXT/ }).click();
  expect((await saved).suggestedFilename()).toBe("parsel-101-7.txt");
  await expect(window).toBeVisible();
  expect(await window.boundingBox()).toEqual(before);
});

test("a file with points becomes a drawing, and a doubt about the order is asked", async ({ page }) => {
  await openPage(page, "map");
  const part = demo(page, "Koordinat dosyası oku");
  const pick = (name: string, text: string) =>
    part
      .locator('input[type="file"]')
      .first()
      .setInputFiles({ name, mimeType: "text/plain", buffer: Buffer.from(text) });
  await pick(
    "parsel.ncn",
    "1 401250.412 4419650.118 0\n2 401307.664 4419658.302 0\n3 401302.108 4419702.771 0\n",
  );
  await expect(part.getByText("3 nokta · metre")).toBeVisible();
  // The radio button itself is hidden under its label.
  await part.getByText("Alan", { exact: true }).click();
  await expect(part.getByText("parsel.ncn: Polygon")).toBeVisible();
  await expect(part.getByRole("radio", { name: "Önce Y" })).toHaveCount(0);
  if (process.env.LOOK)
    await part.screenshot({ path: `${process.env.LOOK}/import-${test.info().project.name}.png` });

  await pick("yerel.txt", "1 1000 2000\n2 1100 2100\n");
  await expect(part.getByText("2 nokta · metre")).toBeVisible();
  await part.getByText("Önce X", { exact: true }).click();
  // The second number is the east now.
  await expect(part.getByText("2.000,000").first()).toBeVisible();

  // What it draws stays chosen when the order changes.
  await pick("alan.txt", "1 1000 2000\n2 1100 2100\n3 1100 2300\n");
  await expect(part.getByText("3 nokta · metre")).toBeVisible();
  await part.getByText("Alan", { exact: true }).click();
  await part.getByText("Önce Y", { exact: true }).click();
  await expect(part.getByText("1.000,000").first()).toBeVisible();
  await expect(part.getByText("alan.txt: Polygon")).toBeVisible();

  await pick("bos.txt", "burada koordinat yok");
  await expect(part.getByText("Dosyada okunabilen bir koordinat yok.").first()).toBeVisible();
});

test("a file that is read slowly does not replace the one that came after it", async ({ page }) => {
  await openPage(page, "map");
  await page.evaluate(() => {
    const read = Blob.prototype.arrayBuffer;
    Blob.prototype.arrayBuffer = async function (this: Blob) {
      if (this instanceof File && this.name === "yavas.txt") {
        await new Promise((resolve) => setTimeout(resolve, 600));
        document.body.dataset.slow = "read";
      }
      return read.call(this);
    };
  });
  const part = demo(page, "Koordinat dosyası oku");
  const pick = (name: string, text: string) =>
    part
      .locator('input[type="file"]')
      .first()
      .setInputFiles({ name, mimeType: "text/plain", buffer: Buffer.from(text) });
  await pick("yavas.txt", "1 1000 2000\n2 1100 2100\n");
  await pick("hizli.txt", "1 3000 4000\n");
  await expect(part.getByText("hizli.txt: Point")).toBeVisible();
  await page.locator("body[data-slow]").waitFor();
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 100)));
  await expect(part.getByText("hizli.txt: Point")).toBeVisible();
  await expect(part.getByText("1 nokta · metre")).toBeVisible();
});
