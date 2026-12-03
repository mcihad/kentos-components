# Dialogs

## `ui/alert-dialog` — `AlertDialog`, `AlertDialogTrigger`, `AlertDialogContent`, `AlertDialogHeader`, `AlertDialogFooter`, `AlertDialogTitle`, `AlertDialogDescription`, `AlertDialogAction`, `AlertDialogCancel`

Radix alert dialog: focus trapped, closes only through its buttons or
Escape (never a click outside). `AlertDialogAction` takes
`variant="default" | "destructive"`. The ready-made dialogs below build on it.

Also exported for custom compositions: `AlertDialogPortal`, `AlertDialogOverlay`.

## `common/dialogs`

Controlled (`open`, `onOpenChange`) dialogs for the common moments. `tone`
(`neutral | info | success | warning | danger`) sets the round icon tile
(`DialogToneIcon`) and, for `danger`, a destructive main button. Buttons
stack full width on phones.

While closing, each dialog keeps showing what it showed when last open, so
clearing the data behind it in `onOpenChange` (`setItem(null)`) does not
change the title, tone or buttons mid-fade. After an async `onConfirm` or
`onSubmit` succeeds the dialog stays pending as it fades out.

| Component         | Use                                                                                                                                                       | Main props                                                                                                                                                                                               |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MessageDialog`   | A message acknowledged with one button (the standard alert dialog).                                                                                       | `tone`, `icon` (or `false`), `title`, `description`, `children`, `okLabel` ("Tamam"), `onOk`                                                                                                             |
| `ConfirmDialog`   | Ask before acting. A promise from `onConfirm` keeps the dialog open with a spinner and shows its error. `confirmText` makes the user type it first.       | `tone`, `title`, `description`, `confirmLabel` ("Onayla"), `pendingLabel`, `cancelLabel` ("Vazgeç"), `confirmText`, `confirmTextLabel`, `onConfirm`, `onCancel`, `errorFallback`                         |
| `InputDialog`     | Ask for one value. Required by default; `validate` returns an error sentence.                                                                             | `title`, `description`, `label`, `placeholder`, `defaultValue`, `hint`, `multiline`, `type`, `required`, `maxLength` (shows a counter), `submitLabel` ("Kaydet"), `pendingLabel`, `validate`, `onSubmit` |
| `BusyDialog`      | Block the screen during work of unknown length. Not dismissible unless `onCancel`.                                                                        | `open`, `title` ("İşleniyor…"), `description`, `onCancel`, `cancelLabel`                                                                                                                                 |
| `ProgressDialog`  | Measurable work: bar, percentage, status line, optional step list; `done` turns it green with a close button.                                             | `value` (`null` = indeterminate), `max`, `status`, `steps` (`{ label, state: pending \| active \| done \| error }`), `done`, `doneTitle`, `doneLabel`, `onCancel`                                        |
| `LoadingDialog`   | A dialog whose content is still loading: skeleton lines, then children.                                                                                   | `loading`, `lines`, `title`, `description`, `footer`                                                                                                                                                     |
| `CountdownDialog` | Something happens when time runs out (sign-out, redirect). The ring empties in one CSS animation; the number ticks each second; Escape counts as confirm. | `seconds`, `tone` ("warning"), `title`, `description` (node or `(remaining) => node`), `confirmLabel`, `cancelLabel`, `onConfirm`, `onCancel`, `onElapsed`                                               |

Errors thrown by `onConfirm`/`onSubmit` are shown with their `message`;
throw an `Error` with a Turkish sentence (map API errors first).

Types: `DialogTone` (`neutral | info | success | warning | danger`), `ProgressStep` (one row of a stepped `ProgressDialog`).

## `common/drawer` — `Drawer`, `DrawerTrigger`, `DrawerContent`, `DrawerHeader`, `DrawerTitle`, `DrawerDescription`, `DrawerBody`, `DrawerFooter`, `DrawerClose`

A panel sliding in from an edge (details beside a list, filters, forms,
logs), on Radix Dialog. Not Vaul: it is unmaintained since 2024, brings its
own Radix copy and has no resizable side drawers.

```tsx
<Drawer>
  <DrawerTrigger asChild>
    <Button variant="outline">Hata ayrıntısı</Button>
  </DrawerTrigger>
  <DrawerContent side="right" size="md" resizable sizeStorageKey="issue-drawer">
    <DrawerHeader>
      <DrawerTitle>KALEM-1B</DrawerTitle>
      <DrawerDescription>NullPointerException · Kent kart</DrawerDescription>
    </DrawerHeader>
    <DrawerBody>…</DrawerBody>
    <DrawerFooter>
      <Button>Çözüldü işaretle</Button>
    </DrawerFooter>
  </DrawerContent>
</Drawer>;
```

| Part                                         | Props and behaviour                                                                                                                                                                                                                                                                                                                                                                                                                    |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Drawer`                                     | Radix root; `modal` (default true). `modal={false}` leaves the page usable (an inspector); add `onInteractOutside={(e) => e.preventDefault()}` on the content so outside clicks do not close it.                                                                                                                                                                                                                                       |
| `DrawerContent`                              | `side`: `right` (default), `left`, `top`, `bottom`. `size`: `sm \| md \| lg \| xl \| full \| auto` or a CSS length (width for left/right: 360–800px; height for top/bottom: 30–88svh). `mobileSide` (default `bottom`, or `same`) and `mobileSize` (default `auto`): what a side drawer becomes on phones. `resizable`, `minSize`, `maxSize` (px), `sizeStorageKey` (remembers the size), `showClose`, `closeLabel`, `mobile` (force). |
| Resizing                                     | Left/right/top: a grip on the inner edge; drag it, or focus it and use the arrow keys (Shift ×4), Home and End; double-click restores the default. It is a `separator` with `aria-valuenow`. Bottom: pull the grab handle up to grow (up to 92% of the screen); pulling down shrinks back to the opening height, then closes.                                                                                                          |
| Bottom sheets                                | Drag the grab handle down to close (over 28% of the height or a flick); a short drag springs back. Same motion as `ActionSheet`.                                                                                                                                                                                                                                                                                                       |
| Swipe to close                               | Left/right drawers close with a sideways swipe on touch screens (see `ui/sheet`); top drawers do not.                                                                                                                                                                                                                                                                                                                                  |
| `DrawerHeader`, `DrawerBody`, `DrawerFooter` | Header with room for the close button; scrolling body; footer that stays visible (buttons stack on phones).                                                                                                                                                                                                                                                                                                                            |

Use a drawer for work that keeps the page in context; a `Dialog` for a
short decision; a page for long flows.

Types: `DrawerSide` (`right | left | top | bottom`), `DrawerSize` (`sm | md | lg | xl | full | auto` or a CSS length).

## `common/dialog-host` — `DialogHost`, `dialogs`

The same dialogs as function calls, for handlers that only need an answer.
Mount `<DialogHost />` once next to the `Toaster`.

```ts
import { dialogs } from "@kentos/components/common/dialog-host";

if (
  await dialogs.confirm({
    tone: "danger",
    title: "Pano silinsin mi?",
    confirmLabel: "Sil",
    onConfirm: () => remove.mutateAsync({ id }),
  })
)
  navigate("/dashboards");
const tag = await dialogs.prompt({ title: "Yeni etiket", label: "Etiket" }); // string | null
await dialogs.alert({ tone: "success", title: "Dışa aktarma tamamlandı" });
const job = dialogs.busy("Önbellek temizleniyor…");
job.update({ title: "…" });
job.close();
const p = dialogs.progress({ title: "Yükleniyor", value: 0 });
p.update({ value: 50 });
p.done();
const how = await dialogs.countdown({ seconds: 10, title: "Yönlendiriliyorsunuz" }); // confirm | cancel | elapsed
```

`confirm` resolves `true` only after `onConfirm` succeeded; `prompt`
resolves the value after `onSubmit` succeeded. Never use `window.confirm`,
`window.prompt` or `window.alert`.

Option types (the dialog props without `open`/`onOpenChange`): `AlertOptions`, `ConfirmOptions`, `PromptOptions`, `BusyOptions`, `ProgressOptions`, `CountdownOptions`; `CountdownResult` (`confirm | cancel | elapsed`); `DialogHandle<P>` (`{ update(next), close() }`, returned by `dialogs.busy` / `dialogs.progress`).
