# Files and images

## `common/explorer` — `Explorer`, `ExplorerItem`, `ExplorerPath`, `ExplorerStep`, `ExplorerMoves`, `ExplorerDoorProps`, `FolderGlyph`, `SheetGlyph`, `SheetKind`

Folders and what is in them side by side, gone through as on a desktop: a
folder opens in place, and the path above says where one is and leads back.
For records that nobody has put into folders use `DataTable`; the same folders
as one list are its tree rows (`getSubRows` with `togglesBranches`).

```tsx
<ExplorerMoves accepts={mayMove} onMove={move}>
  <Card className="overflow-clip">
    <ExplorerPath
      className="border-b px-2 py-1.5"
      root="Raporlar"
      path={path}
      onGo={open}
      end="3 dizin, 12 rapor"
    />
    <Explorer label={folder.name} onUp={up} className="p-2">
      <ExplorerItem
        glyph={<FolderGlyph sheets={2} />}
        name="Dönemsel Özetler"
        detail="9 rapor"
        entries={entries}
        moveId="f:7"
        dropId="7"
        onOpen={() => open(7)}
      />
      <ExplorerItem
        glyph={<SheetGlyph kind="chart" />}
        name="Birim Bütçe Grafiği"
        hint="Grafik"
        entries={entries}
        moveId="r:BIRIM-BUTCE"
        onOpen={show}
      />
    </Explorer>
  </Card>
</ExplorerMoves>;
```

| Prop of `ExplorerItem`  | Meaning                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------ |
| `glyph`, `name`         | the picture and the name below it (two lines, whole under the pointer)                     |
| `detail`                | a few words below the name: how much it holds, or its place where it was found by a search |
| `hint`                  | what the pointer shows after the name, such as the kind and the description                |
| `mark`, `markLabel`     | a small sign at the foot of the picture, and its meaning for screen readers                |
| `current`               | what a panel beside the tiles shows                                                        |
| `entries`, `menuLabel`  | the menu (`MenuEntry[]`): three dots, right button, menu key, long press                   |
| `onOpen` / `renderLink` | what a press does, or the link that the tile is                                            |
| `moveId`, `dropId`      | inside `ExplorerMoves`: what `onMove(what, into)` and `accepts(what, into)` are told       |

One tab stop. The arrows go from tile to tile, Home and End to both ends, a
letter to the next name that begins with it, Enter opens, Backspace calls
`onUp`. When the folder changes under somebody's keys the focus goes on: to the
first tile, and on the way up to the folder that was left, so give `Explorer`
the name of the folder as its `label`.

Dragging is for the mouse. Give a tile that can be moved an entry for it as
well, for a finger and for the keyboard. A step of `ExplorerPath` takes what is
dropped on it with its `id`, the root with `""`.

`FolderGlyph` has papers in it (`sheets` 0–2) when it holds something and opens
a little under the pointer; at the start of a row give it `h-4.5 w-6`.
`SheetGlyph` shows from afar what stands on a page: `document`, `list`,
`crossTab`, `chart`, `map`, `label`, `letter`. Both follow the accent colour
through the `--folder-…` and `--paper-…` tokens, and the paper stays white in
the dark. `--folder-ink` is that colour for a small icon beside a name.

## `lib/grid-focus` — `tileAfter`, `nameAfter`, `TilePlace`

What the keys of `Explorer` do, for another grid of tiles: `tileAfter(places,
from, key)` is the tile that an arrow, Home or End leads to in a grid that
wraps, `nameAfter(names, from, typed)` the next name that begins with what was
typed (Turkish İ and I apart), or -1.

## `common/file-upload` — `FileUpload`, `FileUploadItem`, `FileUploadStatus`, `FileUploadContext`, `FileUploadLabels`, `FileRejection`, `FileLike`, `FileKind`, `validateFiles`, `matchesAccept`, `describeAccept`, `describeFileLimits`, `fileKind`, `createFileUploadItem`, `nextUploads`

Attaches files to a form (petitions, documents, field photos): a tap box, an
optional camera button and one row per file with thumbnail or type icon, size
and status. The list is controlled; with `onUpload` the component also runs the
uploads (progress, "Yeniden dene", cancel). For one picture in a profile use it
with `multiple={false}`; for showing pictures that are already stored use
`ImageGallery`.

```tsx
const [files, setFiles] = useState<FileUploadItem[]>([]);

<Field label="Ekler" htmlFor="ekler">
  <FileUpload
    id="ekler"
    value={files}
    onValueChange={setFiles}
    accept=".pdf,.jpg,.png"
    maxSize={10 * 1024 * 1024}
    maxFiles={5}
    camera
    onUpload={async (item, { onProgress, signal }) => {
      const stored = await send(item.file!, { onProgress, signal }); // your upload
      return stored.url;
    }}
  />
</Field>;
```

| Prop                                | Type / values                                               | Notes                                                                                                                        |
| ----------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `value`, `onValueChange`            | `FileUploadItem[]`, `(items) => void`                       | controlled; `defaultValue` for uncontrolled. Status and progress changes also arrive through `onValueChange`                 |
| `accept`                            | `string`                                                    | the input's syntax: `".pdf,.jpg"`, `"image/*"`, `"application/pdf"`                                                          |
| `maxSize`, `maxFiles`               | bytes, count                                                | files over the size and past the count are rejected with a sentence; `maxFiles` counts files already attached                |
| `multiple`                          | default `true`                                              | `false`: one file, which stands where the box was, with "Değiştir" for another one                                           |
| `compact`                           | `boolean`                                                   | the box is only as high as the row of a file, see below                                                                      |
| `fill`                              | `boolean`                                                   | the box takes the height of its place, such as the part of a window that shows what is in the file once somebody chose it    |
| `onUpload`                          | `(item, { onProgress, signal }) => Promise<string \| void>` | optional. Resolve with the stored address (kept in `item.url`); throw an `Error` with a Turkish message to show it           |
| `onRetry`                           | `(item) => void`                                            | for uploads you run yourself (no `onUpload`): giving it shows "Yeniden dene" on failed files                                 |
| `concurrency`                       | default `3`                                                 | uploads at once; the rest show "Bekliyor"                                                                                    |
| `camera`                            | `boolean`                                                   | "Fotoğraf çek" button (`capture="environment"`); on desktop it opens the normal chooser                                      |
| `previewable`                       | default `true`                                              | tapping an image thumbnail opens `ImageViewer` on all attached pictures                                                      |
| `onReject`                          | `(rejected: FileRejection<File>[]) => void`                 | for logging or custom messages; the sentences also show under the box                                                        |
| `hint`                              | `ReactNode`                                                 | replaces the generated line of the box ("PDF, JPG · her dosya en fazla 10 MB · en fazla 5 dosya")                            |
| `labels`                            | `Partial<FileUploadLabels>`                                 | every Turkish text; `rejectType(name, allowed)`, `rejectSize(name, limit)`, `rejectCount(max)` build the rejection sentences |
| `id`, `aria-label`, `aria-invalid`… | go to the tap box, or to "Değiştir"                         | so `Field`'s label points at it; `className` and other native props go to the root                                           |
| `disabled`                          | `boolean`                                                   | box, camera, replace, retry and remove are off                                                                               |

The texts come as one `labels` object rather than flat `*Label` props,
because the box has more than fifteen of them. `FileUploadLabels` keys: `choose`, `drop`, `dragging`, `replace`, `camera`,
`retry`, `pending`, `done`, `list`, `uploadFailed` (strings) and `uploading(percent)`,
`remove(name)`, `cancel(name)`, `open(name)`, `rejectType(name, allowed)`,
`rejectSize(name, limit)`, `rejectCount(max)`, `added(names)`, `removed(name)`,
`uploaded(name)`, `failed(name)` (functions).

`FileUploadItem`: `id`, `name`, `size`, `type`, `status`
(`pending | uploading | done | error`, `FileUploadStatus`), `progress` (0–100),
`error`, `url` (thumbnail or stored address), `file` (the picked `File`).
Build items for files that already live on a server by hand
(`{ id, name, size, type, status: "done", url }`); `createFileUploadItem(file)`
makes a pending one from a `File`. Without `onUpload`, items stay "pending" and
the application sends them (for instance on submit) and sets the status itself.

Uploads: with `onUpload` the component starts every waiting file (status "pending", or "uploading" with nothing running), aborts the
`signal` when the file is removed or the component unmounts, and keeps a failed
file listed with its error and a retry button. Results made after an abort are
ignored. `nextUploads(items, { concurrency, active })` is the pure decision of which files to start. Without `onUpload` and `onRetry` no retry button shows.

Checks (plain functions, also usable on their own): `validateFiles(files,
{ accept, maxSize, maxFiles, existing, messages })` returns `{ accepted,
rejected }` (`FileRejection`: `file`, `reason` `type | size | count`, Turkish
`message`); type, then size, then room are checked in that order.
`matchesAccept(file, accept)` matches extensions and MIME types (including
`image/*`; a file without a reported type is judged by its extension).
`describeAccept(".pdf,.jpg")` gives "PDF, JPG"; `describeFileLimits({ accept,
maxSize, maxFiles, multiple })` the hint line; `fileKind(file)` a `FileKind`
(`image | pdf | document | spreadsheet | archive | video | audio | other`) for
icons; `FileLike` is the `{ name, size, type }` shape they read; `FileUploadContext`
is what `onUpload` receives besides the item.

A polite live region announces additions, rejections, completed and failed
uploads and removals. Thumbnails of picked images use object URLs that are
revoked when the file leaves the list and on unmount.

Phones: the tap box is full width and at least 112px high with an icon,
"Dosya seçin" and the hint; "ya da sürükleyip bırakın" appears only with a fine
pointer. Rows have a 40px thumbnail and a 40px remove button (cancel while
uploading); the retry button is 36px. Desktop: dropping files on the box works
with a visible drag-over state; the box is a button, so Enter and Space open the
chooser.

With `compact` the box is only as high as the row of a file, with its icon at the
start, and in a narrow field without the words about dropping. Take it for one file
among other fields, so nothing below moves when somebody picks it, as long as the
hint has one line.

With `multiple={false}` the chosen file stands where the box was, so the field is
one row high: "Değiştir" (`replace`, only its icon where the field is narrow), or
a file dropped on the row, puts another one in its place, and removing it brings
the box back. The label of a `Field` leads to whichever stands there, and the
focus stays in the field. The hint goes with the box: what still counts once a
file is chosen is the `hint` of the `Field`.

Rules: do not store the `File`s in long-lived global state without removing
them on submit; `maxSize` and `accept` are for the user's convenience, check
again on the server; keep `onUpload` free of application toasts (the row shows
the state); one `FileUpload` per kind of document (give each its own `Field`).

## `common/image-viewer` — `ImageViewer`, `ImageGallery`, `ImagePreview`, `ImageViewerImage`, `ViewTransform`, `ViewBounds`, `PinchStart`, `ViewerTap`, `containSize`, `clampView`, `zoomAt`, `stepScale`, `pinchView`, `swipeDecision`, `isDoubleTap`

A full-screen picture viewer on Radix Dialog, a thumbnail grid that opens it,
and one picture that is shown whole and opens it too. Use them for photos and
scanned pages (attachments, field photos); for a picture that nobody needs
larger use a plain `img`.

```tsx
const [open, setOpen] = useState(false);
const [index, setIndex] = useState(0);
const photos: ImageViewerImage[] = [{ src: "/foto-1.jpg", alt: "Cadde girişi", caption: "Cadde girişi, 12 Mart" }, …];

<ImageViewer images={photos} index={index} onIndexChange={setIndex} open={open} onOpenChange={setOpen} />

<ImageGallery images={photos} maxVisible={6} />

<ImagePreview image={{ src: "/ekran.png", alt: "Ekran görüntüsü" }} maxHeight="24rem" />
```

| Prop (`ImageViewer`)     | Notes                                                                                                                  |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `images`                 | `ImageViewerImage[]`: `src`, `alt`, optional `caption` (`ReactNode`) and `thumbnail` (gallery tile)                    |
| `index`, `onIndexChange` | 0-based position of the shown picture; controlled                                                                      |
| `open`, `onOpenChange`   | Radix Dialog state; Esc and the close button call `onOpenChange(false)`                                                |
| `loop`                   | previous on the first picture shows the last, and the reverse                                                          |
| `maxZoom`                | default `4`                                                                                                            |
| `title`                  | hidden dialog title: a string or `(position, total) => string`; default "Görsel 3 / 12", of a single picture its `alt` |
| labels                   | `closeLabel`, `previousLabel`, `nextLabel`, `zoomInLabel`, `zoomOutLabel`, `errorText`, `retryLabel`, `loadingLabel`   |

`ImageGallery` takes `images`, `maxVisible` (the last tile then shows "+N"),
`openLabel(alt)`, `moreLabel(n)`, `loop`, `maxZoom`; as many tiles stand in a
row as the gallery has room for, 3 on phones and 6 at most (override with
`className="grid-cols-4"`). It keeps the viewer's state itself.

`ImagePreview` takes one `image`, or `undefined` while it still loads,
`maxHeight` (default `80svh`), `openLabel(alt)`, and `maxZoom`. The picture is
never cropped or enlarged, and its frame is as wide as the picture: what stands
beside it in a flex row, such as its notes, gets the rest.

Gestures: swipe sideways changes the picture; pinch or double-tap zooms; drag
pans when zoomed; the mouse wheel zooms around the cursor. Every gesture has a
button: previous and next on the sides (40px, on a dark disc so they show on any
photo), zoom out, zoom in and close on top (40px). Keyboard: ← →, `+` `-`, `0`
(reset), Esc. A spinner shows while a picture loads; a failed one shows
"Görsel yüklenemedi" with "Yeniden dene" and can still be swiped away. Neighbours
preload. Motion is transform and opacity only and is switched off under
`prefers-reduced-motion`. The viewer is `100dvh` high; header and caption add the
safe-area insets. The backdrop is dark in every theme, like the photo it shows.

The maths is exported and tested: `containSize(natural, box)` is the size a
picture takes with `object-contain`; `clampView(view, bounds)` keeps scale in
1…`maxScale` and the pan inside the picture's edge; `zoomAt(view, scale,
focal, bounds)` zooms around a point; `stepScale(scale, 1 | -1, max)` is the
button step; `pinchView(start, now, bounds)` follows two fingers; `swipeDecision
({ dx, dy, elapsed, width }, { previous, next })` returns `"previous" | "next" |
null`; `isDoubleTap(previous, current)` compares two `ViewerTap`s. Types:
`ViewTransform` (`scale`, `x`, `y` from the stage centre), `ViewBounds`
(`content`, `box`, `maxScale`), `PinchStart`.

Rules: give every image a meaningful `alt` (it is announced when the picture
changes); mount one viewer per list (not one per thumbnail); SVG or other
images need an intrinsic size for zoom limits to be exact.

## `common/barcode-scanner` — `BarcodeScanner`, `BarcodeFallback`, types `BarcodeScannerLabels`, `PhotoState`

Reads QR codes and barcodes with the camera, for field work (asset tags,
document numbers, delivery codes). The decoding is the browser's own
`BarcodeDetector` (Chrome and Edge on Android and macOS); the kit adds **no
decoding library**, so it costs nothing where the API is missing, and there the
scanner says so and falls back to typing. A full-screen sheet on phones, a
dialog on desktop.

```tsx
const [open, setOpen] = useState(false);

<Button onClick={() => setOpen(true)}>Tara</Button>
<BarcodeScanner
  open={open}
  onOpenChange={setOpen}
  formats={["qr_code", "code_128", "ean_13"]}
  onDetect={(value, format) => findAsset(value)}
/>
```

| Prop (`BarcodeScanner`) | Notes                                                                                                                                                                                                              |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `open`, `onOpenChange`  | controlled; the camera runs only while it is open                                                                                                                                                                  |
| `onDetect`              | `(value, format)`; `format` is a `BarcodeScanFormat`: the detector's name, or `"manual"` for a typed code                                                                                                          |
| `formats`               | `BarcodeFormat[]` to look for, default every format the device reads (fewer is faster and avoids false reads)                                                                                                      |
| `continuous`            | keeps scanning and stays open after a code, for lists of items; the same code is not reported twice within two seconds                                                                                             |
| `mobile`, `className`   | `mobile` forces the sheet (true) or the dialog (false); `className` goes on the sheet or dialog content                                                                                                            |
| `labels`                | `Partial<BarcodeScannerLabels>`: `title`, `description`, `hint`, `starting`, `torchOn`, `torchOff`, `switchCamera`, `manual`, `manualPlaceholder`, `submit`, `camera`, `photo`, `reading`, `noCode`, `photoFailed` |

Modes (the rule `scanMode` gives, for apps that decide before opening): **live** when the browser has the detector and a camera; a
**photo** when it has the detector but no usable live camera ("Fotoğraftan oku"
opens the phone's camera app and reads the picture it returns); **manual** when
it has neither. In live mode the view has a viewfinder frame and the hint
"Kodu çerçeveye getirin", a torch button when the camera has one, a switch
button when the device has several cameras (the back one first) and
"Kodu elle yazın", which swaps the video for the typing field ("Kamerayı aç"
brings it back). The phone vibrates briefly on a code. The stream is stopped as
soon as the scanner closes, switches to typing or unmounts.

When the camera cannot be used the scanner shows a sentence for the reason,
then the typing field: permission refused ("Kamera izni verilmedi"), no camera
found, the camera busy, or an insecure page (the camera API needs HTTPS or
`localhost`). `BarcodeFallback` is that view on its own (`problem`,
`onSubmit(code)`, `onPhoto(file)`, `photoState`, `onCamera`, `labels`,
`problemText`, `autoFocus`), for a preview or a page of your own; a typed code
arrives through `onDetect` with `"manual"`, trimmed (`cleanCode`).

Rules: open the scanner from a user gesture (a button). Scanning is not
validation: check what `onDetect` returns in your application. Camera work
cannot be tested in a headless browser without a fake device (Chrome's
`--use-fake-device-for-media-stream`); the typing fallback can.

## `lib/barcode` — `barcodeFormats`, `barcodeFormatLabel`, `usableFormats`, `pickBackCamera`, `nextCamera`, `scanProblem`, `cameraBlocked`, `permissionProblem`, `scanProblemText`, `permissionMessage`, `scanMode`, `torchSupported`, `shouldReport`, `cleanCode`, `createDetector`, `readCodeFromImage`, types `BarcodeFormat`, `BarcodeScanFormat`, `CameraInfo`, `ScanProblem`, `ScanMode`, `DetectedCode`, `BarcodeDetectorLike`

The scanner's logic apart from the React view; everything except the two
`async` functions is pure and tested without a browser.

- `barcodeFormats` is the list of `BarcodeDetector` format names (`"qr_code"`,
  `"code_128"`, `"ean_13"`, …) and `BarcodeFormat` their union;
  `barcodeFormatLabel(format)` names one for people ("QR kod", "Code 128",
  "Elle yazıldı" for `"manual"`).
- `usableFormats(wanted, supported)`: the wanted formats (all when none) that
  `BarcodeDetector.getSupportedFormats()` listed, in the wanted order.
- `pickBackCamera(cameras)` is the device id of the rear camera (by its label),
  `nextCamera(cameras, currentId)` the one after the current; `CameraInfo` is
  `{ deviceId, label }`.
- Problems: `scanProblem(error)` sorts what `getUserMedia` threw (by the
  `DOMException` name) into a `ScanProblem`; `cameraBlocked({ secure,
  mediaDevices })` and `permissionProblem(state)` give one before the camera is
  asked; `scanProblemText(problem)` is the Turkish title and hint;
  `permissionMessage(state)` is a one-line message for a Permissions API state.
- `scanMode({ reader, camera })` is `"live"`, `"photo"` or `"manual"` (`ScanMode`);
  `torchSupported(capabilities)` reads `getCapabilities()` of a video track.
- `shouldReport(last, value, now, cooldown)`: whether a code seen on a video
  frame is news (not the same value within `cooldown` ms, default 2000).
- `cleanCode(text)`: a typed code trimmed, `null` when empty.
- `createDetector(wanted)` builds a browser detector for the usable formats
  (`null` where `BarcodeDetector` is missing); `readCodeFromImage(image,
  detector)` reads the first `DetectedCode` in a photo. `BarcodeDetectorLike`
  is the part of the browser type the kit uses, so tests can pass a fake.

## `common/photo-capture` — `PhotoCapture`, `photoTime`, type `PhotoCaptureLabels`

Photos for a field record (zabıta tutanağı, saha denetimi). "Fotoğraf çek"
opens the rear camera on phones (`capture="environment"`); "Galeriden seç"
picks existing pictures. The browser is asked for the location; time,
location (with its accuracy) and `note` are written in a dark band across
the bottom of each picture, which is scaled to `maxSize` as a JPEG before
it reaches `value`. Tiles (three across on phones) open the full-screen
`ImageViewer`; × removes a photo and revokes its object URL. When the
location cannot be had the reason is shown and only the time is stamped.

| Prop                      | Notes                                                             |
| ------------------------- | ----------------------------------------------------------------- |
| `value` / `onValueChange` | `CapturedPhoto[]` from `lib/photo`; upload `photo.file`           |
| `max`                     | most photos (10); the buttons turn off at the limit               |
| `location`                | ask for and stamp the location (on)                               |
| `stamp`                   | write on the picture (on); off keeps the original file            |
| `note`                    | a line under time and place, e.g. the record number               |
| `maxSize`                 | longest side in pixels (2048)                                     |
| `gallery`                 | also offer "Galeriden seç" (on); its stamp says when it was added |
| `compact`                 | small outline buttons, inside a row of a longer form              |
| `now`, `labels`           | the clock (tests) and texts                                       |

```tsx
<PhotoCapture value={photos} onValueChange={setPhotos} note="Zabıta · Tutanak 2026/118" max={6} />;
```

Rules: the stamp is evidence written by the browser, not a signature; an
application that needs proof keeps the server's receive time too.
`photoTime(photo)` gives "10 Ara 2026 14:32".

## `lib/photo` — `getLocation`, `stampPhoto`, `stampLines`, `formatCoordinates`, `fitInside`, `locationProblem`, types `GeoPoint`, `LocationProblem`, `CapturedPhoto`

| Export                                          | Result                                                                                                    |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `getLocation({ timeout })`                      | `Promise<GeoPoint>`; rejects with a `LocationProblem` (`unsupported`, `denied`, `unavailable`, `timeout`) |
| `stampPhoto(file, lines, { maxSize, quality })` | the picture upright, scaled and stamped, as a JPEG `File` (browser only)                                  |
| `stampLines({ takenAt, location, note })`       | the stamp's lines                                                                                         |
| `formatCoordinates(point, decimals = 5)`        | `"40.18284, 29.06102"`                                                                                    |
| `fitInside(width, height, max)`                 | the scaled size, never larger                                                                             |
| `locationProblem(code)`                         | a position error code as a `LocationProblem`                                                              |

## `common/picture-editor` — `PictureEditor`

A picture on which somebody shows what they mean, such as the screen on which
something went wrong: a line of a pen, an arrow, a frame, a note with its number,
a cover over what nobody else should see, and a crop. The picture stays as it is.
What somebody drew is plain data, and `drawPicture` makes one file of both.

```tsx
const [drawing, setDrawing] = useState(emptyDrawing);

<div className="flex h-[36rem] flex-col">
  <PictureEditor picture={file} value={drawing} onValueChange={setDrawing} />
</div>;

const finished = await drawPicture(file, drawing); // nothing under a cover is in it
const words = pictureNotes(drawing); // [{ number: 1, text: "Tutar yanlış" }]
```

| Prop                     | Meaning                                                               |
| ------------------------ | --------------------------------------------------------------------- |
| `picture`                | the picture, a `Blob` or `File`; another one is shown at once         |
| `value`, `onValueChange` | what is drawn, a `PictureDrawing`; begin with `emptyDrawing`          |
| `actions`                | controls after the tools, such as a button that takes another picture |

It fills the height of its place, which must be a flex column, such as the body
of a window. The picture is as large as it fits there, and a small one at most
twice its size. The bar has the names of the tools where it is wide enough, and
goes on in a second row on a phone: no tool hides behind a button.

A press on a mark chooses it while "Seç" is in hand: it moves, a frame and an
arrow have handles, a second press opens the words of a note, and "Sil" deletes
it. With another tool in hand only the last mark can be taken, so that a new one
may begin on an older one. A colour goes to the chosen mark. A note without words
disappears. The history of "Geri al" is part of the editor and begins anew with
it. The keys: on the picture Enter puts the tool in the middle, the arrows move
what is chosen, by more with Shift, Delete deletes it, Escape lets it go;
Ctrl+Z and Ctrl+Y anywhere in the editor.

## `lib/picture-marks` — `emptyDrawing`, `drawPicture`, `pictureNotes`, `markColors`, `numberColor`, `markShapes`, `markUnit`, `markBox`, `markHandles`, `moveMark`, `moveInside`, `resizeMark`, `isTiny`, `newMarkId`, `noteNumbers`, `noteLayout`, `noteSizes`, `textLines`, `textMeasure`, `boxBetween`, `boxInside`, `pointInside`, types `PictureDrawing`, `PictureMark`, `PictureBox`, `PicturePoint`, `PictureSize`, `MarkShape`, `MarkSetting`, `MarkHandle`, `MeasureText`

What `PictureEditor` draws, as data in the pixels of the picture:
`PictureDrawing` is `{ marks, crop }`, and a `PictureMark` a `pen`, an `arrow`, a
`frame`, a `note` or a `cover`.

- `drawPicture(picture, drawing, { name, maxSize = 4096, quality = 0.92 })` makes the
  finished `File`: WebP, or JPEG where the browser cannot write it. The crop is cut
  and the marks are part of the pixels, so what lies under a cover is gone.
- `pictureNotes(drawing)` are the words of the notes with their numbers, for a
  reader who does not see the picture.
- `markShapes(mark, setting)` says once what a mark looks like, as paths and texts:
  the editor shows them as an SVG and `drawPicture` paints them. `markUnit` is their
  scale: marks look the same on a large picture and on a small one.
- The rest is the arithmetic of the editor: where a note stands and where its lines
  break (`noteLayout`), the box, the handles and the moves of a mark.

## `lib/page-picture` — `takePagePicture`, `absoluteUrls`, `fontFaces`, `unicodeRanges`, `usedFonts`, `pictureCss`, type `PagePictureOptions`

A picture of the page as somebody sees it right now, for a message about it. The
browser asks nothing, and nobody shares a screen. Browser only.

```tsx
const picture = await takePagePicture({
  without: '[data-slot="tooltip-content"]',
  text: (words) => words.replace(/\b\d{11}\b/g, "•••"),
}); // a PNG, or it rejects where the browser cannot draw the page
```

| Option    | Meaning                                                                                       |
| --------- | --------------------------------------------------------------------------------------------- |
| `without` | a selector of what does not belong in the picture, such as the tooltip of the button          |
| `text`    | changes a text, or what stands in a field, before it is drawn, such as the number of a person |
| `scale`   | pixels of the picture for one of the page; those of the screen by default                     |

The page is copied at once, with its styles, the fonts that it uses, and what its
fields, canvases, and scrolled boxes hold, and the browser draws the copy: it takes
about a tenth of a second. What comes from another address and does not allow
reading (CORS) stays empty, as does a page in an `iframe`; the ground of a
`MapView` is in it. The colour of a button under the pointer and the ring of the
focus are not.

The other functions prepare the styles, without a browser: `pictureCss` lets the
rules of the root apply inside a picture, and `usedFonts` finds the fonts that a
page has loaded.

## `common/pdf-viewer` — `PdfViewer`

A PDF in the page: the pages one under the other in a scrolling frame, a
toolbar with page navigation and the counter "3 / 12", zoom, fit to width and a
download link. Use it for attachments and documents (receipts, permits, the
file behind an `AuditViewer` row); a PDF that only needs saving is a plain
download link. It is built on pdf.js (`pdfjs-dist`), an **optional peer
dependency** loaded by a dynamic import the first time a viewer opens a
document: an application that never mounts a `PdfViewer` does not load it, and
it is a chunk of its own (see [integration.md](../integration.md)).

```tsx
<PdfViewer src="/belgeler/ruhsat.pdf" fileName="ruhsat.pdf" className="h-[70dvh]" />

<PdfViewer
  src={bytes}
  downloadUrl={objectUrl}
  page={page}
  onPageChange={setPage}
  onLoad={({ pages }) => setTotal(pages)}
  onError={report}
/>
```

| Prop                                  | Notes                                                                                                                                                             |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src`                                 | a URL (same origin or CORS-enabled), the bytes (`Uint8Array`, `ArrayBuffer`), or a `Blob`, such as the answer of a request; keep it stable between renders        |
| `fileName`, `downloadUrl`             | the download link's file name; its target, which is `src` when that is a URL                                                                                      |
| `page`, `onPageChange`, `defaultPage` | 1-based; setting `page` scrolls to that page, and scrolling reports the page in view                                                                              |
| `defaultZoom`, `minZoom`, `maxZoom`   | zoom 1 fits the page to the width, or to 1¼ of its size on paper in a wide frame; 0.5 to 4 by default                                                             |
| `loadOptions`                         | `PdfLoadOptions`: `workerSrc`, `cMapUrl`, `standardFontDataUrl`, `wasmUrl` (see `lib/pdf`)                                                                        |
| `onLoad`, `onError`                   | `({ pages })` once the document opened; the pdf.js error when it did not                                                                                          |
| `errorText`                           | replaces the sentence of the error state                                                                                                                          |
| labels                                | `label`, `loadingLabel`, `retryLabel`, `downloadLabel`, `previousLabel`, `nextLabel`, `zoomInLabel`, `zoomOutLabel`, `fitLabel`, `pageLabel(n)`, `pageFailedText` |
| `className`                           | the root; give it a height (`h-[70dvh]`), the frame scrolls inside                                                                                                |

Behaviour:

- **Lazy drawing.** Pages are canvases drawn at the screen's pixel ratio, and
  only the ones near the viewport; a page that scrolls far away gives its
  canvas back, so a 300-page document costs a handful of canvases. Every page
  box is sized from the first page up front (a page of another size corrects
  itself when reached), so nothing shifts while pages draw. A canvas is capped
  at 16 million pixels (phones refuse bigger ones).
- **Phones**: the toolbar sits at the bottom with 40px buttons, the page fits
  the width, and two fingers pinch to zoom around the fingers (the buttons do
  the same, M9). **Desktop**: the toolbar is on top; Ctrl + wheel or a
  trackpad pinch zooms around the pointer; with the frame focused, `+`, `-`
  and `0` zoom and reset.
- The counter follows the scroll; the arrow buttons jump a page. While the
  document opens a skeleton shows and the counter reads "– / –".
- **Errors** do not throw: a document that is missing, not a PDF, password
  protected or unreachable shows a sentence for the reason (`pdfProblemText`),
  "Yeniden dene" and the download link, and the toolbar is hidden.
- The worker is started by the kit with `new Worker(new URL(…))` (Vite and
  webpack 5 bundle it), one per document, and stopped with it. A build tool
  that cannot do that passes `loadOptions.workerSrc`, the URL of a copy of
  `pdfjs-dist/build/pdf.worker.min.mjs`.

Rules: add `pdfjs-dist` to the application (`pnpm add pdfjs-dist`); a PDF from
another origin needs CORS headers; pages are canvases, so text cannot be
selected.

## `lib/pdf` — `openPdf`, `isRenderCancelled`, `pdfProblem`, `pdfProblemText`, `pdfZoomSteps`, `clampZoom`, `stepZoom`, `pinchZoom`, `anchorScroll`, `pageBox`, `canvasScale`, `currentPage`, `pageCounter`, types `PdfSource`, `PdfLoadOptions`, `PdfHandle`, `PdfDocument`, `PdfPage`, `PdfPageSize`, `PdfProblem`

The only module that imports pdf.js, and only through `import("pdfjs-dist")`
inside `openPdf`, so nothing of it is in an application's first load (like
`lib/echarts` for ECharts). The rest is plain functions, tested without a
browser.

- `openPdf(source, options)` loads pdf.js once and opens a `PdfSource` (a
  string or `URL`, or bytes; the bytes are copied, so yours stay intact),
  resolving to a `PdfHandle`: the pdf.js `document` (`PdfDocument`; its pages
  are `PdfPage`) and `destroy()`, which stops the worker and frees memory.
  `PdfLoadOptions` are `workerSrc`, `cMapUrl`, `standardFontDataUrl`,
  `wasmUrl`. Use it directly for a custom viewer (a thumbnail strip, text
  extraction).
- `pdfProblem(error)` sorts a pdf.js error into a `PdfProblem` (`"missing"`,
  `"invalid"`, `"password"`, `"network"`, `"unknown"`) by its name and HTTP
  status; `pdfProblemText(problem)` is the Turkish sentence;
  `isRenderCancelled(error)` is true for the error pdf.js raises when a newer
  render replaces one (ignore it).
- Zoom: `pdfZoomSteps` are the levels of the buttons (0.5 … 4, 1 is fit width);
  `clampZoom(zoom, min, max)`, `stepZoom(zoom, direction, min, max)` and
  `pinchZoom(startZoom, startDistance, distance, min, max)`;
  `anchorScroll(scroll, focal, oldSize, newSize)` is the scroll offset that
  keeps the point under the fingers or pointer still while the content grows.
- Sizes: `pageBox(natural, fitWidth, zoom)` is a page's on-screen size
  (`PdfPageSize`); `canvasScale(box, pixelRatio, maxPixels)` the canvas scale,
  lowered to stay under the pixel budget.
- `currentPage(tops, scrollTop, viewportHeight, scrollHeight)` is the page in
  view (the last whose top passed a line a third down; the first at the top and
  the last at the bottom); `pageCounter(page, total)` is "3 / 12".
