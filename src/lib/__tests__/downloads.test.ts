import { describe, it, expect } from "vitest";
import {
  PLATFORM_DOWNLOADS,
  RELEASES_BASE_URL,
  detectDownloadPlatform,
} from "@/lib/downloads";

describe("downloads config", () => {
  it("lists all five target platforms with release URLs", () => {
    const ids = PLATFORM_DOWNLOADS.map((p) => p.id);
    expect(ids).toEqual(["android", "windows", "macos", "linux", "ios"]);

    for (const item of PLATFORM_DOWNLOADS) {
      expect(item.url).toBe(`${RELEASES_BASE_URL}/${item.filename}`);
      expect(item.name.length).toBeGreaterThan(0);
      expect(item.format.length).toBeGreaterThan(0);
      expect(item.requirement.length).toBeGreaterThan(0);
    }
  });

  it("includes sideload guidance note for iOS unsigned IPA", () => {
    const ios = PLATFORM_DOWNLOADS.find((p) => p.id === "ios");
    expect(ios?.format).toBe("IPA");
    expect(ios?.note).toContain("AltStore");
  });
});

describe("detectDownloadPlatform", () => {
  it("detects android user agents", () => {
    expect(
      detectDownloadPlatform("Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile Safari/537.36")
    ).toBe("android");
  });

  it("detects windows user agents", () => {
    expect(
      detectDownloadPlatform("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36")
    ).toBe("windows");
  });

  it("detects macos and iPadOS desktop mode correctly", () => {
    expect(
      detectDownloadPlatform("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) Safari/605.1.15", 0)
    ).toBe("macos");
    expect(
      detectDownloadPlatform("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Safari/605.1.15", 5)
    ).toBe("ios");
  });

  it("detects ios user agents", () => {
    expect(
      detectDownloadPlatform("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)")
    ).toBe("ios");
  });

  it("detects linux desktop user agents", () => {
    expect(detectDownloadPlatform("Mozilla/5.0 (X11; Linux x86_64) Gecko/20100101 Firefox/130.0")).toBe(
      "linux"
    );
  });

  it("returns null for empty or unknown user agents", () => {
    expect(detectDownloadPlatform(undefined)).toBeNull();
    expect(detectDownloadPlatform("")).toBeNull();
    expect(detectDownloadPlatform("CustomBot/1.0")).toBeNull();
  });
});
