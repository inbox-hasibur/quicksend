const { contextBridge } = require("electron");

contextBridge.exposeInMainWorld("quicksendNative", {
  platform: process.platform,
  isDesktop: true,
  isOfflineBundle: true,
  version: "1.0.0",
});
