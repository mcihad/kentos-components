# Feedback

## `ui/alert` — `Alert`, `AlertTitle`, `AlertDescription`, `AlertActions`, `AlertDismiss`, `alertVariants`

Inline messages that stay on the page. `variant`: `default | info | success |
warning | destructive`; status variants tint the box with the
`--status-*` tokens. An icon as the first child gets its own column.
`AlertActions` holds buttons under the description; `AlertDismiss`
(`onClick`, `label` "Kapat") puts a close button in the corner. Warning and
destructive alerts use `role="alert"`, the others `role="status"`.

```tsx
<Alert variant="warning">
  <TriangleAlertIcon />
  <AlertTitle>Aylık kotanın %80'i doldu</AlertTitle>
  <AlertDescription>Kota dolunca yeni olaylar reddedilir.</AlertDescription>
  <AlertActions>
    <Button size="sm" variant="outline">
      Kotayı artır
    </Button>
  </AlertActions>
  <AlertDismiss onClick={hide} />
</Alert>;
```

Use an alert for a state the user should see while working on the page;
use a toast for the result of an action, a dialog when an answer is needed.

## `ui/badge` — `Badge`, `BadgeAnchor`, `badgeVariants`, `formatCount`

Statuses, counts and tags. `variant`: solid `default` (brand) and
`destructive`; soft tones `secondary`, `neutral`, `brand`, `info`, `success`,
`warning`, `danger` (status tokens, readable in every theme); quiet
`outline`, `ghost`, `link`. `size`: `sm | md | lg`; `shape`: `pill | square`
(versions, identifiers). `dot` leads with a dot (`pulse` for live states),
`icon` with an icon, `onRemove` adds a remove button (filter chips, tags);
below `md` a removable badge grows to 36px with a 32px remove button.

A badge is never wider than its container: a text label longer than the room
ends in an ellipsis (an element child is clipped). A container that takes its
width from its content (a grid `auto` column, a flex item) still needs
`min-w-0`, or it grows to the label first: on a phone one long department name
then widens the whole page.

```tsx
<Badge variant="success" dot>Çözüldü</Badge>
<Badge variant="danger" dot pulse>Canlı</Badge>
<Badge variant="secondary" onRemove={() => remove(tag)}>{tag}</Badge>
<BadgeAnchor count={unread} label={`${unread} okunmamış bildirim`}>
  <Button variant="ghost" size="icon" aria-label="Bildirimler"><BellIcon /></Button>
</BadgeAnchor>
```

`BadgeAnchor` puts a count (`max` 99 → "99+", hidden at zero unless
`showZero`) or a `dot` on its child's corner; give it a `label`.

Type: `BadgeVariant` (the `variant` values).

## `ui/skeleton` — `Skeleton`

Placeholder block; give it the shape of the content (`h-5 w-1/2`). Prefer
skeletons to spinners for loading lists and pages.

## `ui/sonner` — `Toaster`, `tintedToastClassNames`, type `ToastTone`

Sonner with the kit's styling: a close button and kit buttons for `action`
and `cancel`. `tone` picks the look for the whole application:

- `"plain"` (default): every toast on the card surface, the type shown by a
  coloured icon.
- `"tinted"`: success, error, warning and info toasts filled with their
  status colours (`--status-*-bg/-border/-fg`, laid over the card colour so
  they stay opaque on dark mode's translucent fills); plain and loading
  toasts stay on the card.

To tint a single toast under the plain tone:
`toast.error("Ödeme alınamadı", { classNames: tintedToastClassNames })`.

Mount once (see integration), then call from anywhere:

```ts
import { toast } from "sonner";
toast.success("Proje ayarları kaydedildi");
toast.error("Bağlantı kurulamadı", { description: "Ağ bağlantınızı denetleyip yeniden deneyin." });
toast.warning("Kotanın %80'i doldu");
toast.info("Yeni sürüm yayımlandı");
toast("KALEM-1B ayrıldı", { action: { label: "Geri al", onClick: undo } });
const id = toast.loading("Rapor hazırlanıyor…");
toast.success("Rapor hazır", { id });
toast.promise(save(), { loading: "Kaydediliyor…", success: "Kaydedildi", error: (e) => message(e) });
```

Repeat the action's verb: "Kaydet" → "Kaydedildi".

## `common/spinner` — `Spinner`

Rotating indicator (`label` for screen readers, default "Yükleniyor"); size
with `className="size-5"`. Inside buttons while their action runs.

## `ui/progress` — `Progress`

Radix progress bar: `value` and `max`; `value={null}` sweeps
indeterminately. The indicator moves with `transform`; colour with
`indicatorClassName`.

## `common/states` — `EmptyState`, `ErrorState`

```tsx
<EmptyState icon={SearchXIcon} title="Eşleşen hata yok" action={<Button size="sm">Filtreleri temizle</Button>}>
  Aramayı genişletin.
</EmptyState>
<ErrorState message="Sunucuya ulaşılamadı." onRetry={refetch} retryLabel="Yeniden dene" />
```

`ErrorState` takes a ready `message`; applications map their errors to text.
