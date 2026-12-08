# Files and images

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
| `multiple`                          | default `true`                                              | `false`: one file, a new pick replaces it                                                                                    |
| `onUpload`                          | `(item, { onProgress, signal }) => Promise<string \| void>` | optional. Resolve with the stored address (kept in `item.url`); throw an `Error` with a Turkish message to show it           |
| `onRetry`                           | `(item) => void`                                            | for uploads you run yourself (no `onUpload`): giving it shows "Yeniden dene" on failed files                                 |
| `concurrency`                       | default `3`                                                 | uploads at once; the rest show "Bekliyor"                                                                                    |
| `camera`                            | `boolean`                                                   | "Fotoğraf çek" button (`capture="environment"`); on desktop it opens the normal chooser                                      |
| `previewable`                       | default `true`                                              | tapping an image thumbnail opens `ImageViewer` on all attached pictures                                                      |
| `onReject`                          | `(rejected: FileRejection<File>[]) => void`                 | for logging or custom messages; the sentences also show under the box                                                        |
| `hint`                              | `ReactNode`                                                 | replaces the generated line ("PDF, JPG · her dosya en fazla 10 MB · en fazla 5 dosya")                                       |
| `labels`                            | `Partial<FileUploadLabels>`                                 | every Turkish text; `rejectType(name, allowed)`, `rejectSize(name, limit)`, `rejectCount(max)` build the rejection sentences |
| `id`, `aria-label`, `aria-invalid`… | go to the tap box                                           | so `Field`'s label points at it; `className` and other native props go to the root                                           |
| `disabled`                          | `boolean`                                                   | box, camera, retry and remove are off                                                                                        |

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

Rules: do not store the `File`s in long-lived global state without removing
them on submit; `maxSize` and `accept` are for the user's convenience, check
again on the server; keep `onUpload` free of application toasts (the row shows
the state); one `FileUpload` per kind of document (give each its own `Field`).

## `common/image-viewer` — `ImageViewer`, `ImageGallery`, `ImageViewerImage`, `ViewTransform`, `ViewBounds`, `PinchStart`, `ViewerTap`, `containSize`, `clampView`, `zoomAt`, `stepScale`, `pinchView`, `swipeDecision`, `isDoubleTap`

A full-screen picture viewer on Radix Dialog, and a thumbnail grid that opens
it. Use it for photos and scanned pages (attachments, field photos); for a
single inline picture use a plain `img`.

```tsx
const [open, setOpen] = useState(false);
const [index, setIndex] = useState(0);
const photos: ImageViewerImage[] = [{ src: "/foto-1.jpg", alt: "Cadde girişi", caption: "Cadde girişi, 12 Mart" }, …];

<ImageViewer images={photos} index={index} onIndexChange={setIndex} open={open} onOpenChange={setOpen} />

<ImageGallery images={photos} maxVisible={6} />
```

| Prop (`ImageViewer`)     | Notes                                                                                                                |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `images`                 | `ImageViewerImage[]`: `src`, `alt`, optional `caption` (`ReactNode`) and `thumbnail` (gallery tile)                  |
| `index`, `onIndexChange` | 0-based position of the shown picture; controlled                                                                    |
| `open`, `onOpenChange`   | Radix Dialog state; Esc and the close button call `onOpenChange(false)`                                              |
| `loop`                   | previous on the first picture shows the last, and the reverse                                                        |
| `maxZoom`                | default `4`                                                                                                          |
| `title`                  | hidden dialog title: a string or `(position, total) => string`; default "Görsel 3 / 12"                              |
| labels                   | `closeLabel`, `previousLabel`, `nextLabel`, `zoomInLabel`, `zoomOutLabel`, `errorText`, `retryLabel`, `loadingLabel` |

`ImageGallery` takes `images`, `maxVisible` (the last tile then shows "+N"),
`openLabel(alt)`, `moreLabel(n)`, `loop`, `maxZoom`; tiles are 3 per row on
phones, 4 from `sm`, 6 from `md` (override with `className`). It keeps the
viewer's state itself.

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
