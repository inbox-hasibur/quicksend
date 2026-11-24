<div align="center">
  <img src="public/icon.svg" alt="QuickSend Logo" width="84" height="84" />
  <h1>QuickSend</h1>

  <p>
    <a href="https://quicksend.vercel.app"><img src="https://img.shields.io/badge/Live_App-quicksend.vercel.app-2563EB?style=flat-square&logo=vercel" alt="Live App" /></a>
    <a href="https://nextjs.org"><img src="https://img.shields.io/badge/Next.js-16%20Turbopack-000000?style=flat-square&logo=next.js" alt="Next.js" /></a>
    <a href="https://www.typescriptlang.org"><img src="https://img.shields.io/badge/TypeScript-5.0-3178C6?style=flat-square&logo=typescript" alt="TypeScript" /></a>
    <a href="https://tailwindcss.com"><img src="https://img.shields.io/badge/Tailwind_CSS-4.0-38B2AC?style=flat-square&logo=tailwind-css" alt="Tailwind CSS" /></a>
    <a href="https://webrtc.org"><img src="https://img.shields.io/badge/WebRTC-Encrypted%20P2P-F36523?style=flat-square&logo=webrtc" alt="WebRTC Encrypted" /></a>
    <a href="https://upstash.com/docs/redis"><img src="https://img.shields.io/badge/Upstash_Redis-Signaling_&_Rooms-00E9A3?style=flat-square&logo=redis&logoColor=white" alt="Upstash Redis" /></a>
    <a href="https://upstash.com/docs/blob"><img src="https://img.shields.io/badge/Upstash_Blob-Encrypted_Relay-00E9A3?style=flat-square&logo=icloud&logoColor=white" alt="Upstash Blob" /></a>
    <img src="https://img.shields.io/badge/PWA-Offline_Installable-5A0FC8?style=flat-square&logo=pwa&logoColor=white" alt="PWA Installable" />
  </p>

  <h3>Instant, Zero-Login File &amp; Text Sharing Between Any Device.</h3>

  <p>
    Transfer files of any size, folders, code snippets, or clipboard text directly between your phone, PC, and laptop.<br />
    No accounts. No apps to install. No cloud uploads.
  </p>

  <p>
    <a href="https://quicksend.vercel.app">
      <img src="https://img.shields.io/badge/%F0%9F%9A%80%20Launch%20QuickSend-quicksend.vercel.app-2563EB?style=for-the-badge&logo=vercel&logoColor=white" alt="Launch QuickSend Web App" />
    </a>
  </p>

  <br />

  <a href="https://quicksend.vercel.app">
    <img src="public/preview.png" alt="QuickSend Web App Interface Preview" width="900" style="border-radius: 12px; box-shadow: 0 12px 40px rgba(0,0,0,0.35);" />
  </a>
</div>

---

## ⚡ Why QuickSend? (Problem & Solution)

- **The Problem:** Moving a file, photo, or link between a phone and a computer (especially on public university or office PCs) is a pain. You usually have to log into personal accounts (WhatsApp, Google Drive, email) on untrusted computers, hit file size upload caps, or download clunky apps.
- **The Solution:** QuickSend runs 100% in your web browser. Just open the website on both devices, scan a QR code or enter a 6-digit PIN, and beam files directly peer-to-peer. Data streams straight between browsers at full local or internet speed — without ever touching a server.

---

## ✨ Key Features

- ⚡ **Direct Device-to-Device:** Files beam straight from browser to browser with no middleman server.
- 🔒 **Zero Cloud Storage:** Your files never touch a cloud drive and are never saved in any database.
- 🔓 **No Accounts or Logins:** Start sharing the second you open the page. No emails, phone numbers, or passwords.
- 📦 **Files & Text of Any Size:** Send photos, large videos, folders, code snippets, or clipboard text.
- ⏱️ **Live Speed & Time Estimates:** See real-time transfer speed (MB/s) and estimated time remaining.
- 📱 **Works Everywhere & Offline:** Runs on iOS, Android, Windows, macOS, and Linux — even offline without internet.

---

## 📡 6 Transfer Channels

| Channel | Best For | How to Connect |
| :--- | :--- | :--- |
| **🌐 Via Internet** | Sharing across different networks & mobile data | 6-Digit PIN, phone number, or QR code |
| **📡 Same Wi-Fi** | Fast local sharing on home or office Wi-Fi | Auto radar discovery & 1-tap beam |
| **📶 Wi-Fi Hotspot** | Offline sharing with no internet | Scan mobile hotspot QR to join & transfer |
| **🔵 Bluetooth** | Quick nearby handoff | Native Quick Share, AirDrop, or Bluetooth |
| **📷 Camera Scan** | 100% air-gapped security (no network needed) | Stream files as animated QR codes via camera |
| **🔌 Via Cable** | Ultra-fast transfers (1–10 Gbps) | Direct USB-C, Ethernet, or USB tethering cable |

---

## 🛠️ Tech Stack & Key Technologies

| Domain / Layer | Technology | Role in QuickSend |
| :--- | :--- | :--- |
| **Framework & Engine** | [Next.js 16](https://nextjs.org/) (App Router, Turbopack) & [React 19](https://react.dev/) | High-performance serverless web framework with sub-second hot reloads. |
| **Language & Styling** | [TypeScript 5](https://www.typescriptlang.org/) & [Tailwind CSS 4](https://tailwindcss.com/) | Strict type safety, minimal footprint, and responsive fluid dark/light design. |
| **Direct P2P Transport** | [WebRTC DataChannel](https://webrtc.org/) (SCTP) | Direct peer-to-peer binary streaming with adaptive backpressure and host-candidate priority. |
| **Signaling & Room Coordination** | [Upstash Redis](https://upstash.com/docs/redis) (Serverless REST) | Real-time WebRTC SDP exchange, candidate signaling, and atomic room state with automatic TTL expiry. |
| **Encrypted Relay Storage** | [Upstash Blob](https://upstash.com/docs/blob) (`@upstash/blob`) | Zero-knowledge fallback storage for Mode 1 internet transfers when direct P2P is blocked by symmetric NATs. |
| **End-to-End Cryptography** | [Web Crypto API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API) (AES-GCM 256) | Client-side chunk-level encryption before relay uploads — server never sees plain data or decryption keys. |
| **Offline Optical Signaling** | Binary Base32 `Q4` Codec, Base45 (RFC 9285), [`qrcode.react`](https://github.com/zpao/qrcode.react), [`html5-qrcode`](https://github.com/mebjas/html5-qrcode) | Pure camera-to-camera SDP offer/answer handshakes and air-gapped QR file streaming without internet. |
| **Acoustic Audio Transfer** | Web Audio API (FSK Audio Modem) | Experimental near-ultrasonic (18–20 kHz) data transmission via device speaker and microphone. |
| **PWA & Offline Execution** | Service Worker & Web App Manifest | Standalone 1-click installable web app across desktop and mobile with offline asset caching. |
| **Testing & Quality** | [Vitest](https://vitest.dev/), Happy-DOM, ESLint 9 | Isolated unit testing for cryptographic chunking, signaling protocols, and component state. |

---

## 💻 Quick Start & Local Setup

```bash
# 1. Clone the repository
git clone https://github.com/inbox-hasibur/quicksend.git
cd quicksend

# 2. Install dependencies
npm install

# 3. Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🔒 Privacy & Security

- **Direct Memory & Disk:** Transferred chunks stream straight to your local disk or memory without server storage.
- **End-to-End Encrypted:** WebRTC transfers are encrypted end-to-end between browsers using DTLS-SRTP.
- **Zero-Knowledge Cloud Relay:** When direct P2P is blocked by symmetric NATs, chunks are encrypted with client-side AES-GCM 256 before uploading to Upstash Blob and automatically destroyed after 24 hours.
- **Ephemeral Signaling:** Room codes and WebRTC negotiation packets in Upstash Redis expire automatically via short TTLs and are never persisted to a database.
- **Air-Gapped Optical Mode:** Mode 5 uses pure visual light (screen to camera) for isolated environments.
- **Zero Tracking:** No tracking cookies, user profiling, or third-party ads.

---

## 📄 License

- **License:** [MIT License](LICENSE)
- **Author & Maintainer:** [IncodeBD / Hasibur](https://github.com/inbox-hasibur)
- **Live App:** [quicksend.vercel.app](https://quicksend.vercel.app)
