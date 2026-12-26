
export function registerServiceWorker(): void {
  if (
    !import.meta.env.PROD ||
    !("serviceWorker" in navigator)
  ) {
    return;
  }

  async function register() {
    try {
      const registration =
        await navigator.serviceWorker.register(
          "/sw.js",
          {
            scope: "/",
            updateViaCache: "none"
          }
        );

      console.info(
        "[PWA] Service worker registered",
        registration.scope
      );
    } catch (error) {
      console.warn(
        "[PWA] Registration failed",
        error
      );
    }
  }

  if (document.readyState === "complete") {
    void register();
  } else {
    window.addEventListener(
      "load",
      () => void register(),
      { once: true }
    );
  }
}
