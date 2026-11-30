import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AppShell, AppShellMain } from "./app-shell";
import { PageAction, PageActionMenu, PageWrapper, soleAction } from "./page";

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

function usersPage(props: Partial<ComponentProps<typeof PageWrapper>> = {}) {
  return (
    <PageWrapper
      title="Kullanıcılar"
      description="Kurum hesapları"
      meta={<span>KVKK m.5/2</span>}
      actions={<PageAction label="Kullanıcı ekle" onClick={noop} />}
      {...props}
    >
      <p>İçerik</p>
    </PageWrapper>
  );
}

function render(page: ReturnType<typeof usersPage>, shell: Partial<ComponentProps<typeof AppShell>> = {}) {
  return renderToStaticMarkup(
    <AppShell mobile={false} {...shell}>
      <AppShellMain>{page}</AppShellMain>
    </AppShell>,
  );
}

describe("PageWrapper header", () => {
  it("draws the header by default", () => {
    const html = render(usersPage());
    expect(html).toContain('data-slot="page-header"');
    expect(html).not.toContain('data-slot="page-strip"');
  });

  it("in bar mode keeps the title and description for screen readers only", () => {
    const html = render(usersPage(), { pageHeader: "bar" });
    expect(html).not.toContain('data-slot="page-header"');
    expect(html).toContain('<div class="sr-only"><h1>Kullanıcılar</h1><p>Kurum hesapları</p></div>');
  });

  it("never drops meta or actions: until the app bar holds them the page shows them in a slim row", () => {
    const html = render(usersPage(), { pageHeader: "bar" });
    const strip = html.slice(html.indexOf('data-slot="page-strip"'), html.indexOf('data-slot="page-body"'));
    expect(strip).toContain("KVKK m.5/2");
    expect(strip).toContain("Kullanıcı ekle");
  });

  it("showHeader brings the header back in bar mode and hides it elsewhere", () => {
    expect(render(usersPage({ showHeader: true }), { pageHeader: "bar" })).toContain(
      'data-slot="page-header"',
    );
    const hidden = render(usersPage({ showHeader: false }));
    expect(hidden).not.toContain('data-slot="page-header"');
    expect(hidden).toContain('data-slot="page-strip"');
  });

  it("on phones in bar mode the meta opens the page and the action is the floating button", () => {
    const html = render(usersPage(), { pageHeader: "bar", mobile: true });
    const strip = html.slice(html.indexOf('data-slot="page-strip"'), html.indexOf('data-slot="page-body"'));
    expect(strip).toContain("KVKK m.5/2");
    expect(strip).not.toContain("Kullanıcı ekle");
    expect(html).toContain('data-slot="page-fab"');
  });

  it("a page without a title outside bar mode moves nothing", () => {
    const html = render(usersPage({ title: undefined }));
    expect(html).not.toContain('data-slot="page-strip"');
    expect(html).not.toContain("<h1");
  });
});
