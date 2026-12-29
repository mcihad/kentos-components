import { type ComponentProps, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TooltipProvider } from "../ui/tooltip";
import { AppShell, AppShellMain } from "./app-shell";
import {
  PageAction,
  PageActionMenu,
  PageActionSeparator,
  PageActionToolbar,
  PageWrapper,
  soleAction,
  soleMenu,
} from "./page";

const noop = () => {};

describe("soleAction", () => {
  it("finds a single PageAction, also inside fragments", () => {
    expect(soleAction(<PageAction label="Birim ekle" onClick={noop} />)?.props.label).toBe("Birim ekle");
    expect(
      soleAction(
        <>
          {null}
          <Fragment key="inner">
            <PageAction label="Ekle" onClick={noop} />
          </Fragment>
        </>,
      )?.props.label,
    ).toBe("Ekle");
  });

  it("ignores empty slots such as a hidden permission-gated action", () => {
    expect(
      soleAction([null, false, <PageAction key="ekle" label="Ekle" onClick={noop} />, undefined])?.props
        .label,
    ).toBe("Ekle");
    expect(
      soleAction(
        <>
          <PageAction label="Sil" hidden onClick={noop} />
          <PageAction label="Ekle" onClick={noop} />
        </>,
      )?.props.label,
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

describe("soleMenu", () => {
  const menu = (props: Partial<ComponentProps<typeof PageActionMenu>> = {}) => (
    <PageActionMenu label="Ekle" {...props}>
      <PageAction label="Hat" onClick={noop} />
      <PageAction label="Baca" onClick={noop} />
    </PageActionMenu>
  );

  it("finds the menu that is left once the hidden actions are gone", () => {
    expect(soleMenu(menu())?.props.label).toBe("Ekle");
    expect(
      soleMenu(
        <>
          <PageAction label="Sil" hidden onClick={noop} />
          {menu()}
        </>,
      )?.props.label,
    ).toBe("Ekle");
  });

  it("is null beside another action, and for a menu of the other actions", () => {
    expect(
      soleMenu(
        <>
          <PageAction label="Yazdır" onClick={noop} />
          {menu()}
        </>,
      ),
    ).toBeNull();
    expect(soleMenu(menu({ label: "Diğer işlemler", hideLabel: true }))).toBeNull();
    expect(soleMenu(menu({ hidden: true }))).toBeNull();
    expect(soleMenu(<PageAction label="Ekle" onClick={noop} />)).toBeNull();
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

  it("in bar mode opens with a slim title row instead of the big header", () => {
    const html = render(usersPage(), { pageHeader: "bar" });
    expect(html).not.toContain('data-slot="page-header"');
    const row = html.slice(html.indexOf('data-slot="page-title"'), html.indexOf('data-slot="page-body"'));
    expect(row).toMatch(/<h1[^>]*>Kullanıcılar<\/h1>/);
    // The description is for screen readers only.
    expect(row).toContain('<p class="sr-only">Kurum hesapları</p>');
  });

  it("shows the description under the slim row when the shell or the page asks for it", () => {
    const shown = /<p data-slot="page-description"[^>]*>Kurum hesapları<\/p>/;
    for (const mobile of [false, true]) {
      const bar = { pageHeader: "bar", mobile } as const;
      const html = render(usersPage(), { ...bar, pageDescription: true });
      expect(html).toMatch(shown);
      // It is there once, not for screen readers a second time.
      expect(html.split("Kurum hesapları")).toHaveLength(2);
      expect(render(usersPage({ showDescription: true }), bar)).toMatch(shown);
      expect(render(usersPage({ showDescription: false }), { ...bar, pageDescription: true })).not.toMatch(
        shown,
      );
      expect(render(usersPage({ description: undefined }), { ...bar, pageDescription: true })).not.toContain(
        "page-description",
      );
    }
  });

  it("in tabs mode shows no title: the tab names the page, the h1 is for screen readers", () => {
    const html = render(usersPage(), { pageHeader: "tabs" });
    expect(html).not.toContain('data-slot="page-header"');
    expect(html).not.toContain('data-slot="page-title"');
    expect(html).toContain('<div class="sr-only"><h1>Kullanıcılar</h1><p>Kurum hesapları</p></div>');
    // Without an AppShellPageActions to take them, the meta and the actions keep the slim row.
    const strip = html.slice(html.indexOf('data-slot="page-strip"'), html.indexOf('data-slot="page-body"'));
    expect(strip).toContain("KVKK m.5/2");
    expect(strip).toContain("Kullanıcı ekle");
  });

  it("ends the screen where a fixed footer begins, for what sticks to its lower edge", () => {
    const footer = { footer: "9 kayıt", showFooter: true };
    const body = (html: string) => html.match(/data-slot="page-body"[^>]*/)?.[0];
    expect(body(render(usersPage({ ...footer, footerFixed: true })))).toContain(
      "[--shell-bottom:var(--page-bottom)]",
    );
    // A footer that scrolls away with the page, or none, leaves the edge to the shell.
    expect(body(render(usersPage(footer)))).not.toContain("--shell-bottom");
    expect(body(render(usersPage({ footerFixed: true })))).not.toContain("--shell-bottom");
  });

  it("on phones the app bar names the page; the title stays for screen readers", () => {
    const html = render(usersPage(), { pageHeader: "bar", mobile: true });
    expect(html).not.toContain('data-slot="page-title"');
    expect(html).toContain('<div class="sr-only"><h1>Kullanıcılar</h1><p>Kurum hesapları</p></div>');
  });

  it("in bar mode puts the meta beside the title and the actions as a toolbar on the right", () => {
    const html = render(usersPage(), { pageHeader: "bar" });
    const strip = html.slice(html.indexOf('data-slot="page-strip"'), html.indexOf('data-slot="page-body"'));
    expect(strip).toContain('role="toolbar"');
    expect(strip).toContain('aria-label="İşlemler"');
    expect(strip).toContain("Kullanıcı ekle");
    expect(strip.indexOf("KVKK m.5/2")).toBeGreaterThan(strip.indexOf("Kullanıcılar"));
    expect(strip.indexOf("KVKK m.5/2")).toBeLessThan(strip.indexOf('role="toolbar"'));
  });

  it("puts the secondary actions in a frame and the primary one beside it", () => {
    const html = render(
      usersPage({
        actions: (
          <>
            <PageAction label="Yenile" onClick={noop} />
            <PageActionMenu label="Dışa aktar">
              <PageAction label="CSV dosyası" onClick={noop} />
            </PageActionMenu>
            <PageActionSeparator />
            <PageAction label="Sil" variant="destructive" disabled onClick={noop} />
            <PageAction label="Kullanıcı ekle" variant="default" onClick={noop} />
          </>
        ),
      }),
      { pageHeader: "bar" },
    );
    const frame = html.slice(html.indexOf('data-slot="toolbar-group"'));
    const frameEnd = frame.indexOf("Kullanıcı ekle");
    expect(frame.slice(0, frameEnd)).toContain("Yenile");
    expect(frame.slice(0, frameEnd)).toContain('data-slot="toolbar-menu"');
    expect(frame.slice(0, frameEnd)).toContain('data-slot="toolbar-separator"');
    expect(frame.slice(0, frameEnd)).toMatch(
      /<button[^>]*disabled=""[^>]*data-tone="danger"|data-tone="danger"[^>]*disabled=""/,
    );
    // The primary action closes the frame and stands after it.
    expect(frame.slice(0, frameEnd)).toMatch(/<\/div><button[^>]*data-tone="primary"[^>]*><span[^>]*>$/);
  });

  it("gives a toolbar of actions, such as the switch between two views, a frame of its own", () => {
    const html = render(
      usersPage({
        actions: (
          <>
            <PageAction label="Yenile" onClick={noop} />
            <PageActionToolbar label="Görünüm">
              <PageAction label="Liste" onClick={noop} />
              <PageAction label="Harita" onClick={noop} />
            </PageActionToolbar>
            <PageAction label="Yazdır" onClick={noop} />
            <PageAction label="Kullanıcı ekle" variant="default" onClick={noop} />
          </>
        ),
      }),
      { pageHeader: "bar" },
    );
    const strip = html.slice(html.indexOf('data-slot="page-strip"'), html.indexOf('data-slot="page-body"'));
    const frames = strip.split('role="group"').slice(1);
    expect(frames).toHaveLength(3);
    expect(frames[0]).toContain("Yenile");
    expect(frames[1]).toContain('aria-label="Görünüm"');
    expect(frames[1]).toContain("Harita");
    expect(frames[2]).toContain("Yazdır");
    // Each of them has its line, and none stands in another.
    for (const frame of frames) expect(frame.slice(0, frame.indexOf(">"))).toMatch(/ border /);
    expect(frames[0]).toMatch(/<\/div><div[^>]*$/);
  });

  it("keeps the other actions in one frame where a toolbar between them is left out", () => {
    const html = render(
      usersPage({
        actions: (
          <>
            <PageAction label="Yenile" onClick={noop} />
            <PageActionToolbar label="Görünüm" hidden>
              <PageAction label="Harita" onClick={noop} />
            </PageActionToolbar>
            <PageAction label="Yazdır" onClick={noop} />
          </>
        ),
      }),
      { pageHeader: "bar" },
    );
    const strip = html.slice(html.indexOf('data-slot="page-strip"'), html.indexOf('data-slot="page-body"'));
    const frames = strip.split('role="group"').slice(1);
    expect(frames).toHaveLength(1);
    expect(frames[0]).toMatch(/Yenile.*Yazdır/);
    expect(strip).not.toContain("Harita");
  });

  it("draws a menu that is the primary action without a frame around it", () => {
    const html = render(
      usersPage({
        actions: (
          <PageActionMenu label="Kullanıcı ekle" variant="default">
            <PageAction label="Elle" onClick={noop} />
          </PageActionMenu>
        ),
      }),
      { pageHeader: "bar" },
    );
    expect(html).toMatch(
      /data-slot="toolbar-menu"[^>]*data-tone="primary"|data-tone="primary"[^>]*data-slot="toolbar-menu"/,
    );
    expect(html).not.toContain('data-slot="toolbar-group"');
  });

  // Where an action is a button: in the header, in a toolbar, floating on a phone.
  const buttonPlaces = [{ pageHeader: "page" }, { pageHeader: "bar" }, { mobile: true }] as const;
  const page = (action: Partial<ComponentProps<typeof PageAction>>, shell: Parameters<typeof render>[1]) =>
    renderToStaticMarkup(
      <TooltipProvider>
        <AppShell mobile={false} {...shell}>
          <AppShellMain>
            {usersPage({
              actions: <PageAction label="Kullanıcı ekle" description="Önce bir birim ekleyin" {...action} />,
            })}
          </AppShellMain>
        </AppShell>
      </TooltipProvider>,
    );

  it("says why an action is off wherever it is a button", () => {
    for (const shell of buttonPlaces) {
      const off = page({ disabled: true }, shell);
      const button = off.match(/<button[^>]*aria-disabled="true"[^>]*>/)?.[0] ?? "";
      const reason = button.match(/aria-describedby="([^"]*)"/)?.[1];
      expect(button).not.toContain('disabled=""');
      expect(off).toContain(`<span id="${reason}" hidden="">Önce bir birim ekleyin</span>`);
      // What an action does is said in the phone sheet only.
      expect(page({ disabled: false }, shell)).not.toMatch(/disabled="|Önce bir birim ekleyin/);
      expect(page({}, shell)).not.toMatch(/disabled="|Önce bir birim ekleyin/);
    }
  });

  it("keeps an action that can be off in its box, so that its button stays the same one", () => {
    for (const shell of buttonPlaces) {
      const box = (action: Partial<ComponentProps<typeof PageAction>>) =>
        page(action, shell).match(/<[^>]*data-slot="disabled-reason"[^>]*>/)?.[0];
      expect(box({ disabled: true })).toBeDefined();
      // As with `disabled={!!obstacle} description={obstacle}`.
      expect(box({ disabled: false, description: undefined })).toBeDefined();
      // Nobody asked for it, neither for a button nor for a link.
      expect(box({})).toBeUndefined();
      expect(box({ asChild: true, children: <a href="/ekle">+</a> })).toBeUndefined();
    }
  });

  it("gives the class of an action to its box, which stands in the row", () => {
    for (const shell of buttonPlaces.slice(0, 2)) {
      expect(page({ disabled: true, className: "ml-auto" }, shell)).toMatch(
        /data-slot="disabled-reason" class="[^"]* ml-auto"/,
      );
      expect(page({ className: "ml-auto" }, shell)).toMatch(/<button[^>]* ml-auto"/);
      const link = { asChild: true, children: <a href="/ekle">+</a> };
      expect(page({ className: "ml-auto", ...link }, shell)).toMatch(/<a [^>]* ml-auto"/);
    }
  });

  it("switches off a link too, also if nothing says why", () => {
    for (const shell of buttonPlaces) {
      for (const description of ["Önce bir birim ekleyin", undefined]) {
        const link = page(
          { asChild: true, disabled: true, description, children: <a href="/ekle">+</a> },
          shell,
        );
        expect(link).toMatch(/<a [^>]*aria-disabled="true"/);
        expect(link).not.toContain('disabled=""');
      }
    }
  });

  it("leaves hidden actions out; with none left there is no toolbar and no floating button", () => {
    const hidden = usersPage({
      actions: (
        <>
          <PageAction label="Sil" hidden onClick={noop} />
          <PageAction label="Kullanıcı ekle" variant="default" hidden onClick={noop} />
        </>
      ),
    });
    const desktop = render(hidden, { pageHeader: "bar" });
    expect(desktop).not.toContain('role="toolbar"');
    expect(desktop).not.toContain("Kullanıcı ekle");
    const phone = render(hidden, { pageHeader: "bar", mobile: true });
    expect(phone).not.toContain('data-slot="page-fab"');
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

  it("on phones keeps room for the floating button and clips what it slides into", () => {
    const pageTag = (html: string) => html.match(/<div data-slot="page"[^>]*>/)?.[0] ?? "";
    const bodyTag = (html: string) => html.match(/<div data-slot="page-body"[^>]*>/)?.[0] ?? "";
    // Only a strip that asks for room gets it, or every list ends with an empty band. Both include the safe area that the
    // strip rises above, or the button covers the last row on an iPhone.
    const end = "pb-[calc(1.5rem+var(--page-safe-bottom,env(safe-area-inset-bottom)))]";
    const room =
      "has-[+[data-slot=page-fab][data-room]]:pb-[calc(5.5rem+var(--page-safe-bottom,env(safe-area-inset-bottom)))]";
    const phone = render(usersPage(), { pageHeader: "bar", mobile: true });
    expect(bodyTag(phone).replaceAll("&amp;", "&")).toContain(` ${end} `);
    expect(phone).not.toContain("data-room=");
    expect(bodyTag(phone)).toContain(room);
    expect(bodyTag(phone)).not.toContain("pb-6");
    // Hidden, the button sits below the page's end; unclipped it lengthened the page.
    expect(pageTag(phone)).toContain("overflow-y-clip");
    const desktop = render(usersPage(), { pageHeader: "bar" });
    expect(pageTag(desktop)).not.toContain("overflow-y-clip");
    expect(bodyTag(desktop)).not.toContain(room);
    const noActions = render(usersPage({ actions: undefined }), { pageHeader: "bar", mobile: true });
    expect(pageTag(noActions)).not.toContain("overflow-y-clip");
  });

  it("on phones the floating button has the name of the only menu, unless the page names it", () => {
    const menu = (
      <PageActionMenu label="Sicil ekle">
        <PageAction label="Kişi" onClick={noop} />
        <PageAction label="Kuruluş" onClick={noop} />
      </PageActionMenu>
    );
    const nameOf = (props: Partial<ComponentProps<typeof PageWrapper>>) =>
      render(usersPage(props), { pageHeader: "bar", mobile: true }).match(
        /data-slot="page-fab".*?<button[^>]*>.*?<\/svg>([^<]*)/s,
      )?.[1];
    expect(nameOf({ actions: menu })).toBe("Sicil ekle");
    expect(nameOf({ actions: menu, actionsLabel: "Kayıt" })).toBe("Kayıt");
    expect(
      nameOf({
        actions: (
          <>
            {menu}
            <PageAction label="Yazdır" onClick={noop} />
          </>
        ),
      }),
    ).toBe("İşlemler");
  });

  it("over a body that fills the page the button takes no room of its own, and tells the body how much it covers", () => {
    const fills = usersPage({ fills: true });
    const phone = render(fills, { pageHeader: "bar", mobile: true });
    const body = phone.match(/<div data-slot="page-body"[^>]*>/)?.[0] ?? "";
    expect(body).toContain("--page-fab-room");
    expect(body).not.toMatch(/pb-|px-/);
    // Gutters would keep it from the edges.
    const both = render(usersPage({ fills: true, padded: true }), { pageHeader: "bar", mobile: true });
    expect(both.match(/<div data-slot="page-body"[^>]*>/)?.[0]).toBe(body);
    // On a desktop the actions stand in the row, and nothing covers the body.
    expect(render(fills, { pageHeader: "bar" })).not.toContain("--page-fab-room");
    const noActions = usersPage({ fills: true, actions: undefined });
    expect(render(noActions, { pageHeader: "bar", mobile: true })).not.toContain("--page-fab-room");
  });

  it("the filters narrow with their row instead of sliding under the menu; on phones their row scrolls", () => {
    const rowOf = (html: string) => html.match(/<div data-slot="page-filters"[^>]*>/)?.[0];
    const page = usersPage({ filters: <input aria-label="Kullanıcılarda ara" /> });
    for (const pageHeader of ["page", "bar", "tabs"] as const) {
      expect(rowOf(render(page, { pageHeader })), pageHeader).toContain("min-w-0");
      expect(rowOf(render(page, { pageHeader, mobile: true })), pageHeader).toContain("overflow-x-auto");
    }
  });

  it("in tabs mode a subject opens the slim row as the h1, in two lines that end in an ellipsis", () => {
    const subject = { name: "Gül Apartmanı", detail: "Bina · Çınaraltı Caddesi No: 12" };
    const html = render(usersPage({ subject, meta: undefined }), { pageHeader: "tabs" });
    const strip = html.slice(html.indexOf('data-slot="page-strip"'), html.indexOf('data-slot="page-body"'));
    // One h1 on the page: that of the subject, in place of the hidden title.
    expect(html.match(/<h1/g)).toHaveLength(1);
    // As high as its letters, or the line would cut the dots of "Ö" and the tail of "ş".
    expect(strip).toMatch(/<h1 class="truncate [^"]*leading-snug">Gül Apartmanı<\/h1>/);
    expect(strip).toMatch(/<p class="truncate [^"]*">Bina · Çınaraltı Caddesi No: 12<\/p>/);
    expect(strip).toContain('<p class="sr-only">Kurum hesapları</p>');
    // Nothing in the row wraps: a long name ends in "…", and actions that leave it no 8rem scroll in their toolbar.
    expect(strip).not.toContain("flex-wrap");
    expect(strip).toContain('data-slot="page-subject" class="flex min-w-32 flex-1 ');
    expect(strip).toMatch(/ml-auto flex min-w-0 items-start"><div[^>]*role="toolbar"/);
    // The name of the record is printed with the page; the toolbar is not.
    expect(strip.slice(0, strip.indexOf(">"))).not.toContain("print:hidden");
  });

  it("leaves the subject out where something else names the page: on a phone, beside a title, and in a header", () => {
    const page = usersPage({ subject: { name: "Gül Apartmanı" } });
    for (const shell of [
      { pageHeader: "tabs", mobile: true },
      { pageHeader: "bar" },
      { pageHeader: "page" },
    ] as const) {
      const html = render(page, shell);
      expect(html, shell.pageHeader).not.toContain("Gül Apartmanı");
      expect(html, shell.pageHeader).toMatch(/<h1[^>]*>Kullanıcılar<\/h1>/);
    }
    const alone = render(
      usersPage({ subject: { name: "Gül Apartmanı" }, meta: undefined, actions: undefined }),
      {
        pageHeader: "tabs",
      },
    );
    expect(alone).toContain('data-slot="page-subject"');
  });

  it("a page without a title outside bar mode moves nothing", () => {
    const html = render(usersPage({ title: undefined }));
    expect(html).not.toContain('data-slot="page-strip"');
    expect(html).not.toContain("<h1");
  });
});
