import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ConnectionBanner, connectionPhase } from "./connection-banner";

describe("connectionPhase", () => {
  it("follows the browser in auto: warning offline, confirmation after, else nothing", () => {
    expect(connectionPhase("auto", true, false)).toBeNull();
    expect(connectionPhase("auto", false, false)).toBe("offline");
    expect(connectionPhase("auto", true, true)).toBe("reconnected");
    // Still offline wins over a confirmation left from before.
    expect(connectionPhase("auto", false, true)).toBe("offline");
  });

  it("lets the status override the browser", () => {
    expect(connectionPhase("offline", true, false)).toBe("offline");
    expect(connectionPhase("online", false, false)).toBe("reconnected");
  });
});

describe("ConnectionBanner", () => {
  it("warns while offline, with an icon and the default Turkish text", () => {
    const out = renderToStaticMarkup(<ConnectionBanner status="offline" />);
    expect(out).toContain('role="status"');
    expect(out).toContain('aria-live="polite"');
    expect(out).toContain("İnternet bağlantısı yok. Bağlantı gelince yeniden deneyin.");
    expect(out).toContain('data-phase="offline"');
    expect(out).toContain("<svg");
    expect(out).toContain("--status-warning-bg");
  });

  it("confirms the reconnection with the success tokens", () => {
    const out = renderToStaticMarkup(<ConnectionBanner status="online" />);
    expect(out).toContain("Bağlantı yeniden kuruldu");
    expect(out).toContain('data-phase="reconnected"');
    expect(out).toContain("--status-success-bg");
  });

  it("takes its texts and className from props", () => {
    const out = renderToStaticMarkup(
      <ConnectionBanner status="offline" offlineText="Çevrimdışısınız" className="rounded-lg" id="net" />,
    );
    expect(out).toContain("Çevrimdışısınız");
    expect(out).toContain("rounded-lg");
    expect(out).toContain('id="net"');
  });

  it("stays an empty live region while connected, so changes are announced", () => {
    // Server rendering always reads "online".
    const out = renderToStaticMarkup(<ConnectionBanner />);
    expect(out).toContain('role="status"');
    expect(out).not.toContain("<svg");
    expect(out).not.toContain("data-phase");
  });
});
