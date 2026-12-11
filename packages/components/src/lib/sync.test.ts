import { describe, expect, it } from "vitest";
import { type SyncItem, type SyncStatus, sortSyncItems, syncSummary } from "./sync";

const item = (id: string, status: SyncStatus, minute = 0, size?: number): SyncItem => ({
  id,
  title: id,
  status,
  createdAt: new Date(2026, 11, 10, 9, minute),
  size,
});

describe("syncSummary", () => {
  it("counts what is not sent and its bytes", () => {
    expect(
      syncSummary([
        item("a", "waiting", 0, 100),
        item("b", "failed", 0, 50),
        item("c", "sent", 0, 999),
        item("d", "waiting"),
      ]),
    ).toEqual({ waiting: 2, sending: 0, failed: 1, sent: 1, pending: 3, bytes: 150, state: "failed" });
  });

  it("puts sending before failed before waiting before sent", () => {
    expect(syncSummary([item("a", "failed"), item("b", "sending")]).state).toBe("sending");
    expect(syncSummary([item("a", "sent"), item("b", "waiting")]).state).toBe("waiting");
    expect(syncSummary([item("a", "sent")]).state).toBe("sent");
    expect(syncSummary([]).state).toBe("sent");
  });
});

describe("sortSyncItems", () => {
  it("lists failed, sending, waiting oldest first, then sent newest first", () => {
    const list = [
      item("sent-old", "sent", 1),
      item("wait-new", "waiting", 9),
      item("sent-new", "sent", 5),
      item("wait-old", "waiting", 2),
      item("sending", "sending", 3),
      item("failed", "failed", 8),
    ];
    expect(sortSyncItems(list).map((i) => i.id)).toEqual([
      "failed",
      "sending",
      "wait-old",
      "wait-new",
      "sent-new",
      "sent-old",
    ]);
    expect(list[0]?.id).toBe("sent-old");
  });
});
