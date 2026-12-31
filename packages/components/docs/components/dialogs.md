# Dialogs

## `ui/alert-dialog` — `AlertDialog`, `AlertDialogTrigger`, `AlertDialogContent`, `AlertDialogHeader`, `AlertDialogFooter`, `AlertDialogTitle`, `AlertDialogDescription`, `AlertDialogAction`, `AlertDialogCancel`

Radix alert dialog: focus trapped, closes only through its buttons or
Escape (never a click outside). The focus goes to `AlertDialogCancel`; without
one to the panel, where a key meant for the page does nothing. Give `autoFocus`
to a button that such a key may press, as `CountdownDialog` does with the one
that stays. `AlertDialogAction` takes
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
| `InputDialog`     | Ask for one value. Required by default, with the asterisk of a required field; `validate` returns an error sentence.                                      | `title`, `description`, `label`, `placeholder`, `defaultValue`, `hint`, `multiline`, `type`, `required`, `maxLength` (shows a counter), `submitLabel` ("Kaydet"), `pendingLabel`, `validate`, `onSubmit` |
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
| `Drawer`                                     | Radix root; `modal` (default true). `modal={false}` leaves the page usable (an inspector); add `onInteractOutside={(e) => e.preventDefault()}` on the content so outside clicks do not close it. A select or menu inside such a right drawer hides the page's scrollbar while it is open; the drawer keeps its place (`right-scroll-bar-position` of the scroll lock).                                                                 |
| `DrawerContent`                              | `side`: `right` (default), `left`, `top`, `bottom`. `size`: `sm \| md \| lg \| xl \| full \| auto` or a CSS length (width for left/right: 360–800px; height for top/bottom: 30–88svh). `mobileSide` (default `bottom`, or `same`) and `mobileSize` (default `auto`): what a side drawer becomes on phones. `resizable`, `minSize`, `maxSize` (px), `sizeStorageKey` (remembers the size), `showClose`, `closeLabel`, `mobile` (force). |
| Resizing                                     | Left/right/top: a grip on the inner edge; drag it, or focus it and use the arrow keys (Shift ×4), Home and End; double-click restores the default. It is a `separator` with `aria-valuenow` and the last stop of Tab. Bottom: pull the grab handle up to grow (up to 92% of the screen); pulling down shrinks back to the opening height, then closes.                                                                                 |
| Focus                                        | On opening: the first field or, where that one is filled in already, the first `required` one that is still empty and shows without scrolling; without a form the first button. A form that comes within ten seconds, as its lists load first, gets it then, unless somebody is at work in the drawer. On touch screens the drawer keeps it. `autoFocus`, or an `onOpenAutoFocus` that calls `preventDefault()`, comes before this.    |
| Bottom sheets                                | Drag the grab handle down to close (over 28% of the height or a flick); a short drag springs back. Same motion as `ActionSheet`.                                                                                                                                                                                                                                                                                                       |
| Swipe to close                               | Left/right drawers close with a sideways swipe on touch screens (see `ui/sheet`); top drawers do not.                                                                                                                                                                                                                                                                                                                                  |
| `DrawerHeader`, `DrawerBody`, `DrawerFooter` | Header with room for the close button (title and description break a long unbroken word, an e-mail or an identifier, rather than widen it); `bar` makes it one line as high as the top bar (`--topbar-h`) for a side panel beside the page, with the close button centred in it, the title cut short and the description for screen readers only; scrolling body; footer that stays visible (buttons stack on phones).                 |

Use a drawer for work that keeps the page in context; a `Dialog` for a
short decision; a page for long flows.

A form in a drawer that must not lose its changes: control `open` and let a
close wait for `confirmLeave()` from `useUnsavedChanges` (below). Escape, the
overlay, the close button, a swipe and the grab handle all arrive as
`onOpenChange(false)`; when the application keeps `open` true, a dragged
sheet or swiped panel springs back instead of staying where the finger let
go.

```tsx
const { confirmLeave, dialogProps } = useUnsavedChanges(open && isDirty(saved, form));
const close = async () => { if (await confirmLeave()) setOpen(false); };

<Drawer open={open} onOpenChange={(next) => (next ? setOpen(true) : void close())}>…</Drawer>
<UnsavedChangesDialog {...dialogProps} />
```

Types: `DrawerSide` (`right | left | top | bottom`), `DrawerSize` (`sm | md | lg | xl | full | auto` or a CSS length).

## `common/window-dialog` — `WindowDialog`, `WindowDialogHeader`, `WindowDialogForm`, `WindowDialogMain`, `WindowDialogAside`, `WindowDialogBody`, `WindowDialogFooter`, `WindowDialogAction`, `WindowDialogActions`, `useWindowIsNarrow`

A modal that behaves like a window, for work inside it: a form with many
fields, a table to pick from. The header is one low row. Types:
`WindowDialogVariant`, `WindowDialogSize`.

```tsx
<WindowDialog open={open} onOpenChange={setOpen} size="lg" variant="brand" busy={saving}>
  <WindowDialogForm onSubmit={save}>
    <WindowDialogHeader icon={PlusIcon} title="Parsel ekle" description="Tapudaki bilgiler" />
    <WindowDialogBody>…</WindowDialogBody>
    <WindowDialogFooter status="3 hatalı alan">
      <Button type="button" variant="outline" onClick={close}>
        Vazgeç
      </Button>
      <Button type="submit" loading={saving}>
        Kaydet
      </Button>
    </WindowDialogFooter>
  </WindowDialogForm>
</WindowDialog>;
```

| Prop of `WindowDialog`               | Type / values                                              | Notes                                                                                                                                                                       |
| ------------------------------------ | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `open`, `onOpenChange`               |                                                            | controlled; each opening starts in the middle, at its own size or the remembered one; once the mouse has pressed something in it, it keeps its top edge and grows downwards |
| `size`                               | `sm \| md \| lg \| xl`                                     | 28, 42, 56, 72rem wide on desktop; default `md`. For a form in a chosen view: `formWindowSize` (form-layout.md)                                                             |
| `variant`                            | `neutral \| brand \| info \| success \| warning \| danger` | the colour of the header; default `neutral`                                                                                                                                 |
| `movable`, `resizable`, `expandable` | `boolean`                                                  | on; desktop only: the header moves it, edges and corners resize it, a button or a double click on the header fills the screen                                               |
| `defaultFullScreen`                  | `boolean`                                                  | opens filling the screen                                                                                                                                                    |
| `busy`                               | `boolean`                                                  | Escape and × wait while a save runs                                                                                                                                         |
| `dismissOnOutside`                   | `boolean`                                                  | off: a stray click never throws away what was typed                                                                                                                         |
| `minWidth`, `minHeight`              | `number`                                                   | the least size in pixels while resizing (320, 200)                                                                                                                          |
| `sizeStorageKey`                     | `string`                                                   | remembers the width and the height the user pulled, and full screen, under this key ([`lib/size-memory`](helpers.md))                                                       |

The window never leaves the screen: it stops at 8px from every edge, comes
back when the screen shrinks, moves up when its content grows, and full
screen keeps the same gap. A double click on an edge gives it its own size
again. A height that nobody pulled stays that of the content, and where the
window stood is not remembered. `WindowDialogBody` scrolls; its fields follow the
width of the window, not of the screen, with `@md/window:grid-cols-2`. It keeps
the room of its scroll bar in the space at its right, so no field moves when an
error makes the content longer; `--form-bleed` and `--form-bleed-end` are the
spaces at the left and at the right.
`WindowDialogForm` is the `<form>` around the three parts (`noValidate`,
prevents the default). `WindowDialogHeader` is one line, 44px high: `icon`,
`title`, 2px larger than the text of the fields, a few words of `description`
after it, such as the name of the record, and small `actions`, each a
`WindowDialogAction` with `icon` and `label`. What every window of an application
has, such as a button that sends a message about it, comes from one place:
`<WindowDialogActions value={<WindowDialogAction … />}>` around the pages. A
description of which only a letter or two would show beside the title is only
read out. A phone gives a long title a second line, never a third, and a
description that does not fit beside it one or two lines below it. Its icon begins
where the fields do: 20px from the edge of the window, 16px on a phone. `WindowDialogFooter` keeps the buttons at the bottom;
its `status` is a few words beside them, such as "3 hatalı alan", and on a
phone a line above them. On opening, the first field of the body gets the
focus, not a tab before it, the chip of a law beside its label, nor the line
between two panes; a window without a field takes the focus itself. Moving and resizing need a pointer; with the keyboard the
full screen button gives the window more room.

### Work in steps

Work that goes one way, such as an import, leads through steps in one window. It
keeps one frame in all of them, so nothing jumps when somebody goes on: a column at
the left with what the work is about, the body with what somebody does now, and the
footer. Give the window a height of its own, such as
`className="md:h-[min(80svh,40rem)]"`.

```tsx
<WindowDialogForm onSubmit={next}>
  <WindowDialogHeader
    icon={BusIcon}
    title="Otobüs hattı ekle"
    steps={["Duraklar", "Saatler", "Bilgiler"]}
    step={step}
    onStepChange={setStep}
  />
  <WindowDialogMain>
    <WindowDialogAside aria-label="Hat" controls={<Button>Yönü çevir</Button>}>
      <LineStops aria-label="Hattın durakları">…</LineStops>
    </WindowDialogAside>
    <WindowDialogBody>…</WindowDialogBody>
  </WindowDialogMain>
  <WindowDialogFooter status="5 durak seçildi">…</WindowDialogFooter>
</WindowDialogForm>;
```

| Part                                 | Notes                                                                                                                                                                                                                                                                                                     |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `WindowDialogHeader` `steps`, `step` | what the steps are called, in one or two words each, and which of them it is now, from 0 on. A window under 48rem says "2/3" after its title instead                                                                                                                                                      |
| `WindowDialogHeader` `onStepChange`  | makes the steps that are done buttons that lead back to them. Nobody goes ahead there: only the button of the footer knows whether the step is complete. A window under 48rem has no buttons there, so its footer needs one, such as "Geri"                                                               |
| `WindowDialogMain`                   | stands around a `WindowDialogAside` and the `WindowDialogBody`, in this order; both are as high as it is, and each scrolls by itself                                                                                                                                                                      |
| `WindowDialogAside`                  | the column, 22rem wide, as a muted frame around the body; `controls` stay at its top while the rest scrolls. Name it with `aria-label`                                                                                                                                                                    |
| `useWindowIsNarrow(rem = 56)`        | whether the window has no room for the column, on a phone and where somebody made it small: the column lies above the body then, or the application puts its content into the body. Call it in a component inside the `WindowDialog`: the one that draws the window has none around it, and hears `false` |

What fills the body, such as a `MapView` or a `DataTable` with `fill`, takes
`className="flex flex-col p-0 [scrollbar-gutter:auto]"`. The footer says how far
the work is, so a table there needs no bar of its own (`checkedBar={false}`).

`WindowDialogForm` knows its fields as a `FormLayout` does: after a submit it
goes to the first field with an `error`, also when the server finds it later
or when it stands in a closed tab (`focusErrors`, on). Without such a field it
brings a `FormError` into view. A crowded form is
divided with [`FormTabs`](form-layout.md) rather than scrolled.

Phones: a bottom sheet from edge to edge, as high as its content, above the
keyboard; no moving, resizing or full screen. Its handle and its header pull
it down to close it. That asks `onOpenChange` as × does, so a form with
unsaved changes asks first and glides back when it stays open. Rules: a short
question is a `ConfirmDialog`, not a window; put no second title into the
body.

## `lib/window-frame` — `fitFrame`, `moveFrame`, `resizeFrame`, `windowWidths`

The sums behind `WindowDialog`: where a window stands after a move or a
resize, whole on its screen, and the width of each `WindowDialogSize` in rem.
Types `WindowFrame`, `WindowEdge`, `WindowLimits`.

## `common/unsaved-changes` — `useUnsavedChanges`, `UnsavedChangesDialog`, `UnsavedChangesOptions`, `UnsavedChangesDialogProps`, `UnsavedChangesGuard`

Protects a form with unsaved changes. While `dirty` is true the browser asks
before the tab closes or reloads (its own prompt, text not changeable), and
`confirmLeave()` asks in a dialog before the application's own navigation. The
kit has no router, so the application calls `confirmLeave()` from its link
handlers or its router's blocker. The browser's prompt is a desktop feature:
mobile browsers often show none and the Android back gesture is not caught, so
on phones `confirmLeave()` plus the router's blocker is the protection.

```tsx
const dirty = isDirty(saved, form); // lib/dirty
const { confirmLeave, dialogProps } = useUnsavedChanges(dirty, { onSave: save });

<Button variant="ghost" onClick={async () => { if (await confirmLeave()) navigate("/basvurular"); }}>
  Sayfadan çık
</Button>
<UnsavedChangesDialog {...dialogProps} />

// react-router: ask when the blocker stops a navigation
const blocker = useBlocker(dirty);
useEffect(() => {
  if (blocker.state === "blocked") confirmLeave().then((ok) => (ok ? blocker.proceed() : blocker.reset()));
}, [blocker, confirmLeave]);
```

| Part                                 | Notes                                                                                                                                                                                                                                              |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useUnsavedChanges(dirty, options?)` | returns `{ confirmLeave, dialogProps }` (`UnsavedChangesGuard`). `confirmLeave()` resolves `true` at once when not dirty, else opens the dialog and resolves with the choice                                                                       |
| `options` (`UnsavedChangesOptions`)  | `onSave`: saves for "Kaydet ve çık" (a promise keeps the dialog open with a spinner; throwing an `Error` shows its message, returning `false` shows `errorFallback`, and the user stays; any other result leaves); `beforeUnload` (default `true`) |
| `UnsavedChangesDialog`               | `UnsavedChangesDialogProps`: `open`, `onOpenChange` (called with `false` when the user stays), `onLeave`, `onSave`, and the texts below                                                                                                            |
| texts                                | `title` "Kaydedilmemiş değişiklikler var", `description` "Sayfadan çıkarsanız yaptığınız değişiklikler kaybolur.", `stayLabel` "Sayfada kal", `leaveLabel` "Çık", `saveLabel` "Kaydet ve çık", `pendingLabel`, `errorFallback`                     |

"Sayfada kal" has the focus when the dialog opens; Escape stays. "Çık" is the
danger button; "Kaydet ve çık" shows only when `onSave` is given. Two
navigations that ask together share one dialog. A page that unmounts with the
question open counts as "stay". After a confirmed leave the browser's prompt is
skipped for a second, so a plain link (a full page load) is not asked twice.

Phones: the buttons stack with "Sayfada kal" at the bottom, under the thumb,
and "Çık" above it; the dialog keeps above the keyboard like the other
dialogs. Rules: compute `dirty` from the saved and the current value
(`isDirty`) rather than a flag set on every keystroke; `dialogProps` goes on
exactly one dialog; use `ConfirmDialog` for questions that are not about
leaving. The dialog is built on `ui/alert-dialog` only, so importing the
hook does not load `common/dialogs`.

Compute `dirty` in the component that calls the hook. Where the form is a
component of its own inside the drawer, it tells the one around it in
`useLayoutEffect`. After `useEffect` React draws the answer a moment later: an
Escape right after a letter then closes the drawer without a question.

## `lib/dirty` — `isDirty`, `createLeaveGate`, `runSave`, `guardUnload`, `IsDirtyOptions`, `LeaveGate`, `UnloadTarget`

- `isDirty(initial, current, options?)`: whether the values differ. Numbers,
  text, dates (by time), arrays (in order) and plain objects (key by key; a
  missing key reads as `undefined`; `NaN` equals `NaN`) are compared by
  value; anything else (a `File`, a class instance) by identity. Data with
  cycles is not supported. `IsDirtyOptions.ignoreBlank` makes `null`,
  `undefined`, `""` and whitespace-only text equal, so a field that was
  typed in and emptied again is not a change.
- `createLeaveGate(onAskingChange?)`: the promise behind `confirmLeave`.
  `LeaveGate`: `ask()` opens a question and returns its promise (the same
  promise while one is open), `settle(true)` leaves, `settle(false)` stays,
  `asking` tells whether one is open. For a dialog of your own.
- `runSave(save, fallback)`: runs the save behind "Kaydet ve çık" and gives
  `null` when it worked or the message to show: a thrown `Error`'s message (or a
  thrown string), else `fallback` (a messageless throw, or a save that returns
  `false`).
- `guardUnload(target, skip?)`: adds the `beforeunload` prompt to `target`
  (`window`; `UnloadTarget` is the two methods it needs) and returns the function
  that removes it; `skip()` is asked when the page goes and returns `true` to let it
  go without a prompt.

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
