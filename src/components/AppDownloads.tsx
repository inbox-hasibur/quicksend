"use client";

import { useSyncExternalStore } from "react";
import { Download, ExternalLink } from "lucide-react";
import {
  PLATFORM_DOWNLOADS,
  RELEASES_PAGE_URL,
  detectDownloadPlatform,
  type DownloadPlatformId,
} from "@/lib/downloads";

const emptySubscribe = () => () => {};

function getClientPlatform(): DownloadPlatformId | null {
  if (typeof navigator === "undefined") return null;
  return detectDownloadPlatform(navigator.userAgent, navigator.maxTouchPoints || 0);
}

function getServerPlatform(): DownloadPlatformId | null {
  return null;
}

function PlatformLogo({ id }: { id: DownloadPlatformId }) {
  switch (id) {
    case "android":
      return (
        <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current" aria-hidden="true">
          <path d="M17.523 15.341a1 1 0 1 1 0-2 1 1 0 0 1 0 2m-11.046 0a1 1 0 1 1 0-2 1 1 0 0 1 0 2m11.405-6.02 1.997-3.46a.416.416 0 0 0-.152-.567.416.416 0 0 0-.568.152l-2.022 3.503C15.59 8.244 13.853 7.85 12 7.85s-3.59.394-5.137 1.099L4.841 5.446a.416.416 0 0 0-.568-.152.416.416 0 0 0-.152.567l1.997 3.46C2.688 11.186.343 14.658 0 18.761h24c-.343-4.103-2.688-7.575-6.118-9.44" />
        </svg>
      );
    case "windows":
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
          <path d="M2 3.5 10.6 2.3v8.8H2V3.5zm9.7-1.4L22 .6v10.5H11.7V2.1zM2 12.2h8.6v8.8L2 19.8v-7.6zm9.7 0H22v10.5l-10.3-1.5v-9z" />
        </svg>
      );
    case "macos":
      return (
        <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current" aria-hidden="true">
          <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.96 6.33c.67-.81 1.12-1.94 1-3.07-.96.04-2.13.64-2.82 1.45-.61.71-1.15 1.86-1.01 2.96 1.08.08 2.16-.54 2.83-1.34" />
        </svg>
      );
    case "linux":
      return (
        <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current" aria-hidden="true">
          <path d="M12 2C9.24 2 7.5 4.46 7.5 7.5c0 1.42.36 2.75.77 3.74-.81.88-2.27 2.9-2.27 5.26 0 .88.24 1.67.62 2.29-.44.27-.92.6-1.17.98-.27.41-.23.95.1 1.31.34.37.98.61 1.95.61 1.14 0 2.2-.33 2.95-.71.49.15 1.01.22 1.55.22s1.06-.07 1.55-.22c.75.38 1.81.71 2.95.71.97 0 1.61-.24 1.95-.61.33-.36.37-.9.1-1.31-.25-.38-.73-.71-1.17-.98.38-.62.62-1.41.62-2.29 0-2.36-1.46-4.38-2.27-5.26.41-.99.77-2.32.77-3.74C16.5 4.46 14.76 2 12 2zm-1.6 4.75a.85.85 0 1 1 0 1.7.85.85 0 0 1 0-1.7zm3.2 0a.85.85 0 1 1 0 1.7.85.85 0 0 1 0-1.7zM12 9.1c1.1 0 2 .52 2 .95 0 .45-.9 1.25-2 1.25s-2-.8-2-1.25c0-.43.9-.95 2-.95zm0 3.35c1.82 0 3.45 1.87 3.45 4.15 0 1.65-.92 2.75-2.18 3.05-.34-.22-.78-.35-1.27-.35s-.93.13-1.27.35c-1.26-.3-2.18-1.4-2.18-3.05 0-2.28 1.63-4.15 3.45-4.15z" />
        </svg>
      );
    case "ios":
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="6" y="2" width="12" height="20" rx="3" />
          <line x1="10" y1="5" x2="14" y2="5" />
          <circle cx="12" cy="18.2" r="0.6" className="fill-current stroke-none" />
        </svg>
      );
  }
}

export function AppDownloads() {
  const detectedPlatform = useSyncExternalStore(
    emptySubscribe,
    getClientPlatform,
    getServerPlatform
  );

  return (
    <section
      id="downloads"
      aria-labelledby="downloads-heading"
      className="w-full max-w-4xl mt-8 sm:mt-10 pt-6 sm:pt-8 border-t border-[var(--border-hairline)]"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-4">
        <div className="text-center sm:text-left">
          <h2
            id="downloads-heading"
            className="text-sm sm:text-base font-bold tracking-tight text-[var(--text)]"
          >
            Download Offline Apps
          </h2>
          <p className="text-[11px] sm:text-xs text-[var(--text-muted)] mt-0.5">
            Standalone native packages for offline access on any device — not just a browser shortcut.
          </p>
        </div>

        <a
          href={RELEASES_PAGE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text)] transition-colors shrink-0"
        >
          <span>All releases &amp; checksums</span>
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 sm:gap-3">
        {PLATFORM_DOWNLOADS.map((platform) => {
          const isCurrent = detectedPlatform === platform.id;
          return (
            <a
              key={platform.id}
              href={platform.url}
              download={platform.filename}
              target="_blank"
              rel="noopener noreferrer"
              data-platform={platform.id}
              data-recommended={isCurrent ? "true" : "false"}
              className={`group relative flex flex-col items-center text-center gap-2 p-3.5 rounded-2xl border transition-all duration-200 ${
                isCurrent
                  ? "bg-[var(--surface)] border-[var(--accent)] shadow-sm"
                  : "bg-[var(--surface-subtle)] border-[var(--border-hairline)] hover:bg-[var(--surface)] hover:shadow-xs"
              }`}
            >
              {isCurrent && (
                <span className="absolute -top-2 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wide bg-[var(--accent)] text-[var(--bg)] shadow-2xs">
                  For you
                </span>
              )}

              <div className="squircle h-11 w-11 flex items-center justify-center text-[var(--text)] group-hover:scale-105 transition-transform">
                <PlatformLogo id={platform.id} />
              </div>

              <div className="space-y-0.5">
                <div className="text-xs font-bold text-[var(--text)] leading-tight">
                  {platform.name}
                </div>
                <div className="text-[10px] font-medium text-[var(--text-muted)]">
                  {platform.format} • {platform.requirement}
                </div>
              </div>

              <span className="mt-auto w-full inline-flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-xl bg-[var(--accent)] text-[var(--bg)] text-[11px] font-semibold group-hover:opacity-90 transition-opacity">
                <Download className="h-3 w-3 shrink-0" />
                <span>Download</span>
              </span>

              {platform.note && (
                <span className="text-[9px] text-[var(--text-muted)] leading-tight">
                  {platform.note}
                </span>
              )}
            </a>
          );
        })}
      </div>
    </section>
  );
}

export default AppDownloads;
