import { describe, expect, it } from "vitest";
import { PageAction, PageActionMenu, soleAction } from "./page";

const noop = () => {};

describe("soleAction", () => {
  it("finds a single PageAction, also inside fragments", () => {
    expect(soleAction(<PageAction label="Birim ekle" onClick={noop} />)?.props.label).toBe("Birim ekle");
    expect(
      soleAction(
        <>
          <>
            <PageAction label="Ekle" onClick={noop} />
          </>
        </>,
      )?.props.label,
    ).toBe("Ekle");
  });

  it("ignores empty slots such as a hidden permission-gated action", () => {
    expect(
      soleAction([null, false, <PageAction key="ekle" label="Ekle" onClick={noop} />, undefined])?.props
        .label,
    ).toBe("Ekle");
  });

  it("is null for several actions, menus or nothing", () => {
    expect(
      soleAction(
        <>
          <PageAction label="Ekle" onClick={noop} />
          <PageAction label="Dışa aktar" onClick={noop} />
        </>,
      ),
    ).toBeNull();
    expect(
      soleAction(
        <PageActionMenu label="Diğer">
          <PageAction label="Sil" onClick={noop} />
        </PageActionMenu>,
      ),
    ).toBeNull();
    expect(soleAction(null)).toBeNull();
  });
});
