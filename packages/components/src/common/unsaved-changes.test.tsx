import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { type UnsavedChangesGuard, type UnsavedChangesOptions, useUnsavedChanges } from "./unsaved-changes";

// Hooks run in a component; the probe hands what the render returned to the test.
function Probe({
  dirty,
  options,
  onGuard,
}: {
  dirty: boolean;
  options?: UnsavedChangesOptions;
  onGuard: (guard: UnsavedChangesGuard) => void;
}) {
  onGuard(useUnsavedChanges(dirty, options));
  return null;
}

function guardOf(dirty: boolean, options?: UnsavedChangesOptions): UnsavedChangesGuard {
  let guard: UnsavedChangesGuard | undefined;
  renderToStaticMarkup(<Probe dirty={dirty} options={options} onGuard={(g) => (guard = g)} />);
  if (!guard) throw new Error("the hook did not run");
  return guard;
}

describe("useUnsavedChanges", () => {
  it("lets a clean form go at once, without a question", async () => {
    const { confirmLeave, dialogProps } = guardOf(false);
    await expect(confirmLeave()).resolves.toBe(true);
    expect(dialogProps.open).toBe(false);
  });

  it("holds a dirty form until the dialog answers: leave", async () => {
    const { confirmLeave, dialogProps } = guardOf(true);
    let answer: boolean | undefined;
    const asked = confirmLeave().then((leave) => {
      answer = leave;
    });
    await Promise.resolve();
    expect(answer).toBeUndefined();
    dialogProps.onLeave();
    await asked;
    expect(answer).toBe(true);
  });

  it("stays when the dialog closes without leaving (Sayfada kal, Escape)", async () => {
    const { confirmLeave, dialogProps } = guardOf(true);
    const asked = confirmLeave();
    dialogProps.onOpenChange(false);
    await expect(asked).resolves.toBe(false);
  });

  it("asks once when two navigations ask together", async () => {
    const { confirmLeave, dialogProps } = guardOf(true);
    const first = confirmLeave();
    const second = confirmLeave();
    dialogProps.onLeave();
    await expect(Promise.all([first, second])).resolves.toEqual([true, true]);
  });

  it("opening the dialog is not an answer", async () => {
    const { confirmLeave, dialogProps } = guardOf(true);
    const asked = confirmLeave();
    dialogProps.onOpenChange(true);
    dialogProps.onLeave();
    await expect(asked).resolves.toBe(true);
  });

  it("passes the save handler on, so the dialog offers Kaydet ve çık", () => {
    const onSave = () => {};
    expect(guardOf(true, { onSave }).dialogProps.onSave).toBe(onSave);
    expect(guardOf(true).dialogProps.onSave).toBeUndefined();
  });
});
