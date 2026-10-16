/** Forget the field app's saved data (sign-in and sign-out), so a shared phone never shows the previous person's data. */
export function clearOfflineData() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  navigator.serviceWorker.controller?.postMessage({ type: "clear-data" });
  // also when no worker controls this page (e.g. the login page): the cache is shared by the whole origin
  if ("caches" in window) void caches.keys().then((keys) => keys.filter((k) => k.startsWith("boothops-data-")).forEach((k) => caches.delete(k)));
}
