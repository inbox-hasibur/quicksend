import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { AppDownloads } from "@/components/AppDownloads";
import { PLATFORM_DOWNLOADS, RELEASES_PAGE_URL } from "@/lib/downloads";

// @ts-expect-error React act environment flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("AppDownloads Component", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("renders all five platform download cards with SVG logos and links", async () => {
    await act(async () => {
      root.render(<AppDownloads />);
    });

    expect(container.textContent).toContain("Download Offline Apps");
    const releasesLink = container.querySelector(`a[href="${RELEASES_PAGE_URL}"]`);
    expect(releasesLink).not.toBeNull();

    for (const platform of PLATFORM_DOWNLOADS) {
      const card = container.querySelector(`a[data-platform="${platform.id}"]`);
      expect(card).not.toBeNull();
      expect(card?.getAttribute("href")).toBe(platform.url);
      expect(card?.getAttribute("download")).toBe(platform.filename);
      expect(card?.textContent).toContain(platform.name);
      expect(card?.textContent).toContain(platform.format);
      expect(card?.textContent).toContain("Download");
      // Has both platform logo SVG and download icon SVG
      expect(card?.querySelectorAll("svg").length).toBeGreaterThanOrEqual(2);
    }
  });
});
