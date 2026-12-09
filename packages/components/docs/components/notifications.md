# Notifications and connection

## `common/notification-panel` — `NotificationPanel`, `NotificationList`, `NotificationItem`, `NotificationTone`, `NotificationLinkProps`, `NotificationGroup`, `NotificationListProps`, `groupNotificationsByDay`, `countUnreadNotifications`

The notification bell and its list. `NotificationPanel` is a bell icon button
(`aria-label` "Bildirimler", plus the unread count) with a count badge
(`BadgeAnchor`, "99+" past 99) that opens the list: a 24rem popover on
desktop, a titled bottom sheet (`Drawer`) on phones. Put it in the app bar's
actions. `NotificationList` is the list alone, for a full page or any
container. Both take plain `NotificationItem` values; marking items read is
the application's job (state or API) through the callbacks.

`NotificationItem`: `id`, `title`, `body?` (two-line clamp), `time: Date`,
`read?` (unread unless `true`), `tone?` (`NotificationTone`: `info | success |
warning | danger | neutral`, default `neutral`; colours the icon tile with the
status tokens), `icon?` (a component replacing the tone's default icon).

| `NotificationList` prop          | Type / values                | Notes                                                           |
| -------------------------------- | ---------------------------- | --------------------------------------------------------------- |
| `items`                          | `NotificationItem[]`         | any order; grouped by local day, newest first                   |
| `onItemClick`                    | `(item) => void`             | rows become buttons                                             |
| `renderLink`                     | `(item, props) => ReactNode` | rows become router links: spread `NotificationLinkProps`        |
| `loading`, `skeletonCount`       | `boolean`, `number`          | row-shaped skeletons (default 4, at most 8)                     |
| `emptyTitle`, `emptyDescription` | `string`, `ReactNode`        | "Bildirim yok" / "Yeni bildirimler burada görünür."             |
| `loadingLabel`, `unreadLabel`    | `string`                     | "Bildirimler yükleniyor" / "okunmadı" (screen reader only)      |
| `todayLabel`, `yesterdayLabel`   | `string`                     | "Bugün" / "Dün"; older days read as `formatDay` ("26 Kas 2026") |

`NotificationListProps` is the list's prop type. Without `onItemClick` and
`renderLink` rows are plain, not interactive.

| `NotificationPanel` prop              | Type / values                  | Notes                                                                 |
| ------------------------------------- | ------------------------------ | --------------------------------------------------------------------- |
| `items`, `loading`                    |                                | as the list                                                           |
| `onItemClick`, `renderLink`           |                                | as the list; a chosen row also closes the panel                       |
| `closeOnSelect`                       | `boolean`                      | default `true`                                                        |
| `unreadCount`                         | `number`                       | derived from `items` unless given (paged feeds)                       |
| `onMarkAllRead`                       | `() => void`                   | shows "Tümünü okundu say" (disabled at zero unread)                   |
| `footer`                              | `ReactNode`                    | under the list: a "Tümünü gör" link, a settings button                |
| `open`, `defaultOpen`, `onOpenChange` | `boolean`, `(open) => void`    | controlled or uncontrolled                                            |
| `title`, `triggerLabel`               | `string`                       | "Bildirimler"; the bell's name, which gets ", 3 okunmamış" added      |
| `markAllReadLabel`, `closeLabel`      | `string`                       | "Tümünü okundu say", "Kapat"                                          |
| `unreadSummary`                       | `(count) => string`            | "3 okunmamış" / "Hepsi okundu"; the sheet's status line and bell name |
| `listProps`                           | list props without data/events | the list's texts: `emptyTitle`, `todayLabel`, …                       |
| `mobile`                              | `boolean`                      | forces the sheet (true) or popover (false)                            |

`className` and the other native `<button>` props go on the bell.

```tsx
<NotificationPanel
  items={notifications}
  onItemClick={(n) => markRead(n.id)}
  onMarkAllRead={markAllRead}
  footer={
    <Button variant="link" size="sm" asChild>
      <a href="/bildirimler">Tümünü gör</a>
    </Button>
  }
/>;

<NotificationList
  items={notifications}
  renderLink={(n, props) => <Link to={`/bildirimler/${n.id}`} {...props} />}
/>;
```

Pure helpers: `groupNotificationsByDay(items, now?)` returns
`NotificationGroup[]` (`key` "2026-12-08", `kind` `today | yesterday | date`,
`day`, `items`) by local calendar day, newest first; a time slightly ahead of
`now` counts as today, invalid times go last in an `"invalid"` group. It is
`groupByDay` of `lib/date`, which `ActivityFeed` uses too.
`countUnreadNotifications(items)` counts items whose `read` is not `true`.

Unread is shown by a dot, a bold title and the screen-reader text "okunmadı",
never by colour alone. Rows are at least 56px tall.

Phones: the panel is a bottom sheet with a grab handle, a close button, the
unread summary with "Tümünü okundu say" under the title, and the footer fixed
at the bottom. Rules: do not fetch inside the kit (pass `items`); one bell per
app bar; use a toast, not a notification, for the result of an action.

## `common/connection-banner` — `ConnectionBanner`, `connectionPhase`, `ConnectionPhase`

A strip for the app shell's banner area (above `AppShellHeader`, where
`AppShellBanner` goes; it takes the shell's `banner` grid area itself). While
the browser is offline it shows "İnternet bağlantısı yok. Bağlantı gelince
yeniden deneyin." in the warning tokens; when the connection returns it shows
"Bağlantı yeniden kuruldu" in the success tokens for `hideAfter` ms (default 4000) and goes away. Always an icon plus text. It is a `role="status"` polite
live region that stays mounted, empty and without height while connected, so
screen readers announce each change.

| Prop                        | Type / values               | Notes                                                                                                                      |
| --------------------------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `status`                    | `auto \| offline \| online` | `auto` follows `useOnline`; `offline` / `online` force the warning / the confirmation (kept, no timer) for demos and tests |
| `offlineText`, `onlineText` | `string`                    | the two texts                                                                                                              |
| `hideAfter`                 | `number`                    | ms the confirmation stays (default 4000)                                                                                   |

`connectionPhase(status, online, reconnected)` is the pure decision behind it,
returning a `ConnectionPhase` (`"offline" | "reconnected" | null`).

```tsx
<AppShell>
  <ConnectionBanner />
  <AppShellHeader>…</AppShellHeader>
</AppShell>;
```

Phones: the text wraps to two lines. Rules: it reports the browser's network
state, not whether your API answers; use `ErrorState` or `Alert` for a failed
request.

## `lib/use-online` — `useOnline`, `subscribeOnline`, `getOnline`

`useOnline()` is `navigator.onLine`, updated from the window's `online` and
`offline` events (`useSyncExternalStore`). It is `true` under server
rendering until hydration reads the real value. `subscribeOnline(onChange)`
(returns the unsubscribe) and `getOnline()` are the store behind it.
`navigator.onLine` only says the device is on a network: use it to explain a
failure, never to decide a request cannot succeed.

```tsx
const online = useOnline();
<Button disabled={!online}>Gönder</Button>;
```
