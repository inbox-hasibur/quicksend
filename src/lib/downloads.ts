export type DownloadPlatformId = "android" | "windows" | "macos" | "linux" | "ios";

export interface PlatformDownload {
  id: DownloadPlatformId;
  name: string;
  format: string;
  filename: string;
  url: string;
  requirement: string;
  note?: string;
}

export const RELEASES_BASE_URL =
  "https://github.com/inbox-hasibur/quicksend/releases/latest/download";

export const RELEASES_PAGE_URL =
  "https://github.com/inbox-hasibur/quicksend/releases/latest";

export const PLATFORM_DOWNLOADS: PlatformDownload[] = [
  {
    id: "android",
    name: "Android",
    format: "APK",
    filename: "QuickSend-android.apk",
    url: `${RELEASES_BASE_URL}/QuickSend-android.apk`,
    requirement: "Android 7.0+",
  },
  {
    id: "windows",
    name: "Windows",
    format: "EXE",
    filename: "QuickSend-windows-x64.exe",
    url: `${RELEASES_BASE_URL}/QuickSend-windows-x64.exe`,
    requirement: "Windows 10/11",
  },
  {
    id: "macos",
    name: "macOS",
    format: "DMG",
    filename: "QuickSend-macos.dmg",
    url: `${RELEASES_BASE_URL}/QuickSend-macos.dmg`,
    requirement: "macOS 12+",
  },
  {
    id: "linux",
    name: "Linux",
    format: "AppImage",
    filename: "QuickSend-linux-x64.AppImage",
    url: `${RELEASES_BASE_URL}/QuickSend-linux-x64.AppImage`,
    requirement: "64-bit Linux",
  },
  {
    id: "ios",
    name: "iOS",
    format: "IPA",
    filename: "QuickSend-ios-unsigned.ipa",
    url: `${RELEASES_BASE_URL}/QuickSend-ios-unsigned.ipa`,
    requirement: "iOS 15+",
    note: "Sideload via AltStore / Sideloadly",
  },
];

/**
 * Detect the visitor's likely platform from navigator userAgent for subtle UI highlighting.
 * Returns null on SSR or when unrecognized.
 */
export function detectDownloadPlatform(userAgent?: string, maxTouchPoints = 0): DownloadPlatformId | null {
  if (!userAgent) return null;
  const ua = userAgent.toLowerCase();
  if (ua.includes("android")) return "android";
  if (ua.includes("iphone") || ua.includes("ipad") || ua.includes("ipod")) return "ios";
  if (ua.includes("macintosh") || ua.includes("mac os x")) {
    return maxTouchPoints > 1 ? "ios" : "macos";
  }
  if (ua.includes("windows") || ua.includes("win64") || ua.includes("win32")) return "windows";
  if (ua.includes("linux") && !ua.includes("android")) return "linux";
  return null;
}
