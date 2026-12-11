# Field work

Forms and lists for teams working outside with a phone (zabıta, denetim,
temizlik, sayaç okuma). Photos: [`common/photo-capture`](files.md);
connection warning: [`common/connection-banner`](notifications.md).

## `common/inspection-checklist` — `InspectionChecklist`, types `InspectionChecklistItem`, `InspectionChecklistLabels`

An inspection form: items under headings, each answered "Uygun", "Uygun
değil" or "Kapsam dışı" with one tap. A failure opens a note and the camera
under it. "Denetimi tamamla" calls `onComplete` only when nothing is missing;
otherwise it marks what is and goes to the first one. For a yes/no form
without photos use `Field` and `RadioGroup`.

| Prop                     | Type / values               | Notes                                                                |
| ------------------------ | --------------------------- | -------------------------------------------------------------------- |
| `items`                  | `InspectionChecklistItem[]` | `InspectionItem` (`lib/inspection`) plus `reference` (a `LegalChip`) |
| `value`, `onValueChange` | `InspectionAnswers`         | answers by item id: `{ result?, note?, photos? }`                    |
| `onComplete`             | `(summary) => void`         | shows the finish button; `summary` is an `InspectionSummary`         |
| `actions`                | `ReactNode`                 | beside it ("Taslağı kaydet")                                         |
| `photos`, `location`     | `boolean`                   | offer photos (on), stamped with the place (on)                       |
| `photoNote`              | `string`                    | a line stamped on the photos: the record's number                    |
| `readOnly`               | `boolean`                   | a finished inspection: badges, notes and a photo gallery             |
| `pending`, `disabled`    | `boolean`                   | `pending`: the finish button waits while the app saves               |
| `sticky`                 | `boolean`                   | progress and buttons stay at the bottom of the screen on phones (on) |
| `labels`                 | `Partial<…Labels>`          | texts                                                                |

```tsx
const [answers, setAnswers] = useState<InspectionAnswers>({});

<InspectionChecklist
  items={[
    {
      id: "tup",
      section: "Yangın güvenliği",
      title: "Yangın tüpleri dolu",
      critical: true,
      noteOnFail: true,
      photoOnFail: true,
    },
    { id: "cikis", section: "Yangın güvenliği", title: "Acil çıkış açık", allowNa: false },
  ]}
  value={answers}
  onValueChange={setAnswers}
  photoNote="Denetim 2026/118"
  onComplete={(summary) => save(answers, summary)}
/>;
```

Phones: the answers are three tall tiles under the item; from a 42rem wide
container they are buttons beside it. Rules: write items as statements that
are right when they hold ("Acil çıkış açık"), never as questions about a
fault; save drafts in the app on every `onValueChange`, a phone may die. A
sticky bar needs ancestors without `overflow: hidden`.

## `lib/inspection` — `inspectionSummary`, `inspectionProblem`, `inspectionSections`, `answerInspection`, types `InspectionItem`, `InspectionAnswer`, `InspectionAnswers`, `InspectionPhoto`, `InspectionResult`, `InspectionProblem`, `InspectionSummary`

| Export                             | Result                                                                                          |
| ---------------------------------- | ----------------------------------------------------------------------------------------------- |
| `inspectionSummary(items, values)` | counts, failed `critical` items, `problems` still open, `complete`, `score` (0–1, without "na") |
| `inspectionProblem(item, answer)`  | `"unanswered"`, `"note"`, `"photo"` or null                                                     |
| `inspectionSections(items)`        | `[section, items][]` in order of appearance                                                     |
| `answerInspection(values, id, c)`  | new answers with one changed                                                                    |

`InspectionItem`: `id`, `title`, `description`, `section`, `critical`,
`allowNa` (on), `optional`, `noteOnFail`, `photoOnFail`. `InspectionPhoto` is
a `CapturedPhoto` whose `file` may be missing (stored already).

## `common/sync-queue` — `SyncQueue`, `SyncQueueButton`, types `SyncQueueItem`, `SyncQueueLabels`, `SyncQueueProps`

Records saved on the device without a connection: what waits, what failed and
why, "Şimdi gönder". `SyncQueue` is the list for a page; `SyncQueueButton` is
a cloud for the app bar whose count is the unsent records (red when one
failed) and which opens the list in a popover, on phones a bottom sheet.

| Prop         | Type / values       | Notes                                                                |
| ------------ | ------------------- | -------------------------------------------------------------------- |
| `items`      | `SyncQueueItem[]`   | `SyncItem` (`lib/sync`) plus `icon`                                  |
| `online`     | `boolean`           | the browser's state by default; sending is off while offline         |
| `onSendAll`  | `() => void`        | "Şimdi gönder"                                                       |
| `onRetry`    | `(item) => void`    | retry on failed rows                                                 |
| `onRemove`   | `(item) => Promise` | delete; an unsent record asks first, a sent one just leaves the list |
| `onOpen`     | `(item) => void`    | the row opens its record                                             |
| `lastSentAt` | `Date`              | "Son gönderim 5 dk önce"                                             |
| `labels`     | `Partial<…Labels>`  | texts                                                                |

`SyncQueueButton` also takes `open`, `defaultOpen`, `onOpenChange`, `footer`
and `mobile`.

```tsx
<AppShellActions>
  <SyncQueueButton items={queue} onSendAll={sendAll} onRetry={send} onRemove={remove} />
</AppShellActions>;
```

Rules: the kit stores and sends nothing. Keep the records in IndexedDB (not
`localStorage`: photos do not fit), give each a client-made id the server uses
to ignore a second copy, and write `error` as what to do ("Kaydı açıp farkları
denetleyin"), not a status code.

## `lib/sync` — `syncSummary`, `sortSyncItems`, types `SyncItem`, `SyncStatus`, `SyncSummary`

`syncSummary(items)` counts by status, plus `pending`, unsent `bytes` and the
`state` that matters most (`sending`, `failed`, `waiting`, `sent`).
`sortSyncItems(items)` puts failed first, then sending, waiting (oldest
first) and sent (newest first). `SyncItem`: `id`, `title`, `description`,
`createdAt`, `status`, `progress` (0–100), `error`, `size` (bytes).

## `common/route-list` — `RouteList`, types `RouteListStop`, `RouteListLabels`

A day's stops in order. The current one (the first pending) is open with
"Tamamlandı", "Yol tarifi", "Ara" and "Atla"; a tap opens another, for roads
that change. Finished stops fold into one row at the top and can be taken
back. For events that already happened use `Timeline`.

| Prop             | Type / values                     | Notes                                                                      |
| ---------------- | --------------------------------- | -------------------------------------------------------------------------- |
| `stops`          | `RouteListStop[]`                 | `RouteStop` (`lib/route`) plus `badge` and `details` (shown while open)    |
| `onStatusChange` | `(stop, status, reason?) => void` | `"done"`, `"skipped"`, or `"pending"` when taken back; left out: read only |
| `skipReasons`    | `string[]`                        | "Atla" asks to pick one; store it as the stop's `note`                     |
| `onReorder`      | `(stops) => void`                 | shows "Sırayı düzenle" (up and down buttons); gets the whole route         |
| `directions`     | `false \| (stop) => string`       | the link of "Yol tarifi"; `directionsUrl` by default                       |
| `disabled`       | `boolean`                         |                                                                            |
| `labels`         | `Partial<RouteListLabels>`        | texts                                                                      |

```tsx
<RouteList
  stops={stops}
  onStatusChange={(stop, status, reason) => update(stop.id, status, reason)}
  onReorder={setStops}
  skipReasons={["Adres kapalı", "Araç giremedi"]}
/>;
```

Rules: "Yol tarifi" opens Google Maps with the stop's location or address;
where that must not leave the municipality's systems (evde bakım), give
`directions` your own link or `false`.

## `lib/route` — `routeSummary`, `currentStop`, `moveStop`, `directionsUrl`, `distanceBetween`, `formatDistance`, types `RouteStop`, `RouteStopStatus`, `RouteSummary`

| Export                    | Result                                                          |
| ------------------------- | --------------------------------------------------------------- |
| `routeSummary(stops)`     | `{ total, done, skipped, left, distance }` (metres still to go) |
| `currentStop(stops)`      | the first pending stop                                          |
| `moveStop(stops, id, by)` | the pending stop moved; finished ones keep their places         |
| `directionsUrl(stop)`     | a Google Maps directions link by location, else address         |
| `distanceBetween(a, b)`   | metres in a straight line                                       |
| `formatDistance(metres)`  | "350 m", "1,2 km"                                               |

`RouteStop`: `id`, `title`, `address`, `status` (`pending`, `done`,
`skipped`), `location`, `phone`, `planned`, `finishedAt`, `distance` (metres
from the stop before), `note`.

## `common/before-after` — `BeforeAfter`, `dividerAt`, `dividerKey`, types `BeforeAfterPhoto`, `BeforeAfterLabels`

Two photos of the same place, before and after a job: one over the other with
a divider to drag, or side by side. A finger drags sideways anywhere on the
picture and still scrolls the page; arrow keys move the divider; a button
opens both full screen.

| Prop                                              | Type / values         | Notes                                                                |
| ------------------------------------------------- | --------------------- | -------------------------------------------------------------------- |
| `before`, `after`                                 | `{ src, alt, time? }` | with one missing or broken, both places are shown side by side       |
| `view`                                            | `slide \| side`       | `side` for different angles and print; stacked in a narrow container |
| `position`, `defaultPosition`, `onPositionChange` | `number` 0–100        | the divider (50)                                                     |
| `ratio`                                           | `number`              | width over height (4/3); photos are cropped to it                    |
| `zoomable`                                        | `boolean`             | full screen (on)                                                     |
| `placeholder`                                     | `ReactNode`           | in the place of a photo not taken yet: a "Fotoğraf çek" button       |
| `labels`                                          | `Partial<…Labels>`    | texts                                                                |

```tsx
<BeforeAfter
  before={{ src: job.beforeUrl, alt: "Çukurlu yol", time: job.startedAt }}
  after={{ src: job.afterUrl, alt: "Asfaltlanmış yol", time: job.finishedAt }}
/>;
```

`dividerAt(x, box)` and `dividerKey(key, at)` are the divider's maths.
