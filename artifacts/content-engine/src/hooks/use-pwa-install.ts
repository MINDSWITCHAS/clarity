import { useEffect, useState, useCallback } from "react";

export type DeviceKind = "ios" | "android" | "desktop";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

function detectDevice(): DeviceKind {
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent || "";
  if (/iPad|iPhone|iPod/i.test(ua)) return "ios";
  if (
    typeof navigator !== "undefined" &&
    (navigator as any).platform === "MacIntel" &&
    typeof (navigator as any).maxTouchPoints === "number" &&
    (navigator as any).maxTouchPoints > 1
  ) {
    return "ios";
  }
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}

function detectStandalone(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(display-mode: standalone)").matches
    ) {
      return true;
    }
  } catch {
    /* noop */
  }
  if (typeof navigator !== "undefined" && (navigator as any).standalone === true) {
    return true;
  }
  return false;
}

export function usePwaInstall() {
  const [device, setDevice] = useState<DeviceKind>(() => detectDevice());
  const [isStandalone, setIsStandalone] = useState<boolean>(() => detectStandalone());
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    setDevice(detectDevice());
    setIsStandalone(detectStandalone());

    if (typeof window === "undefined") return;

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setDeferred(null);
      setIsStandalone(true);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    let mql: MediaQueryList | null = null;
    let onMqlChange: ((e: MediaQueryListEvent) => void) | null = null;
    try {
      if (typeof window.matchMedia === "function") {
        mql = window.matchMedia("(display-mode: standalone)");
        onMqlChange = (e) => setIsStandalone(e.matches);
        if (typeof mql.addEventListener === "function") {
          mql.addEventListener("change", onMqlChange);
        }
      }
    } catch {
      /* noop */
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
      if (mql && onMqlChange && typeof mql.removeEventListener === "function") {
        mql.removeEventListener("change", onMqlChange);
      }
    };
  }, []);

  const promptInstall = useCallback(async (): Promise<"accepted" | "dismissed" | "unavailable"> => {
    if (!deferred) return "unavailable";
    setInstalling(true);
    try {
      await deferred.prompt();
      const choice = await deferred.userChoice;
      return choice.outcome;
    } catch {
      return "unavailable";
    } finally {
      setDeferred(null);
      setInstalling(false);
    }
  }, [deferred]);

  return {
    device,
    isStandalone,
    canPromptInstall: !!deferred,
    installing,
    promptInstall,
  };
}
