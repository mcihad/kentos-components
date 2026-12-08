# Audit log

The history of changes to records: who, what, when, from where, before and
after, and reverting. Showcase page: "Denetim kaydı". The components never
change data: they show what reverting would do, ask, and call the
application, which reverts, records that as a new entry and passes the
entries back.

## `common/audit-log` — `AuditList`, `AuditViewer`, types `AuditLabels`, `AuditLabelOverrides`, `AuditRevertRequest`

```tsx
<AuditList entries={entries} value={id} onValueChange={setId} onRevert={revert} />
<AuditViewer entry={selected} history={entries} onRevert={revert} onSelect={setId} />;

async function revert(entry: AuditEntry, { reason, plan }: AuditRevertRequest) {
  const undo = await api.revert(entry.id, reason); // the application's job
  setEntries((list) => [undo, ...list.map((e) => (e.id === entry.id ? { ...e, revertedBy: undo.id } : e))]);
}
```

| `AuditList` prop              | Behaviour                                                                                               |
| ----------------------------- | ------------------------------------------------------------------------------------------------------- |
| `entries`                     | `AuditEntry[]`; shown by day, newest first. Also the history conflicts are looked for in.               |
| `value`, `onValueChange`      | The selected record's id.                                                                               |
| `onRevert`, `requireReason`   | Offers "Geri al" on records that can be reverted; a returned promise holds the dialog (spinner, error). |
| `toolbar`                     | Search (ids, names, people, reasons, field names) and action chips; on by default.                      |
| `loading`, `error`, `onRetry` | Skeleton rows, error with retry.                                                                        |
| `hasMore`, `onLoadMore`       | A "Daha eski kayıtlar" button; the list is not virtualised, so load in pages.                           |
| `now`, `timeZone`, `labels`   | The moment "Bugün" counts from, the zone of days and times, replacement texts.                          |

| `AuditViewer` prop          | Behaviour                                                                                         |
| --------------------------- | ------------------------------------------------------------------------------------------------- |
| `entry`                     | The record, or null (asks for a selection).                                                       |
| `history`                   | Other records: later changes (conflicts) and the linked revert.                                   |
| `onRevert`, `requireReason` | A footer button; when the record cannot be reverted it is disabled and the reason is written out. |
| `onSelect`                  | Opens a linked record (`revertedBy`, `reverts`).                                                  |
| `timeZone`, `labels`        | As on the list.                                                                                   |

The viewer shows changes as a dense table (field, before, after), one line
each; a row opens to the whole values, changed words, JSON and copy buttons.
It is built for records with hundreds of columns: from nine fields a search
and a kind filter, `group` on a change makes folding sections (closed above 60
fields), rows come 100 at a time, and a created or deleted record shows one
value column. Both components fill the height they are given and scroll
inside.

Below the changes the viewer shows who did it as a card (with a mail link
when the address is a single plain one),
then time, version and source as rows (IP, request and session can be
copied), extra information
and the raw record; the reason stands above the changes. In a narrow pane
the two id chips share a line and "Geri al" takes the whole width; when a
record cannot be reverted the reason sits beside the disabled button. Phones: show the list,
and the viewer in a bottom `Drawer`; desktop: side by side (`Resizable`).
A record is marked only when it was reverted or failed, in the list and the
viewer alike: "applied" is every record's ordinary state and carries no badge.
`status` changes show as before → after pills, long texts mark changed words,
`sensitive` values are masked everywhere (the raw record too). Masking is
display only: do not send the browser what the user may not see.

Record the undo with the action it amounts to, so that it can be undone in
turn: undoing a creation (effect `delete`) as `delete`, undoing a deletion
(effect `restore`) as `restore`, undoing values as `revert`; set `reverts` on
it and `revertedBy` on the original.

## `lib/audit` — `diffRecords`, `revertPlan`, `revertBlock`, `auditStatus`, `groupAuditByDay`, `filterAudit`, `filterAuditChanges`, `auditChangeKind`, `auditDelta`, `formatAuditValue`, `sameAuditValue`, `diffWords`

Types: `AuditEntry`, `AuditChange`, `AuditFieldSpec`, `AuditEntity`,
`AuditActor`, `AuditSource`, `AuditAction`, `AuditStatus`, `AuditValueKind`,
`AuditValueFormat`, `AuditFilter`, `AuditChangeKind`, `AuditDay`, `AuditRevertBlock`,
`AuditRevertPlan`, `TextSegment`.

`AuditEntry`: `id`, `at: Date`, `action` (`create | update | delete |
restore | revert` or the application's own), `entity` (`type`, `typeLabel`,
`id`, `label`), `actor` (null: the system), `status` (`applied | reverted |
failed`), `changes` (`field`, `label`, `group`, `kind`, `before`, `after`,
`sensitive`, `currency`), `reason`, `error`, `source` (`channel`, `ip`,
`userAgent`, `requestId`, `sessionId`), `version`, `revertible`,
`revertBlockedReason`, `revertedBy`, `reverts`, `metadata`.

`diffRecords(before, after, fields)` builds `changes` from two snapshots.
`revertBlock(entry)` says why a record cannot be reverted. `revertPlan(entry,
history)` gives the effect (`values`, `delete`, `restore`), the values to
return to and the conflicts: fields a later record changed again. Check
conflicts again on the server; the browser sees only what it was given. A `sensitive`
field hides its values, not whether it had one: the added / removed mark and
"(boş)" still show.
