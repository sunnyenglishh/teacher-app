"use client";

import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { App as CapApp } from "@capacitor/app";
import { StatusBar, Style } from "@capacitor/status-bar";
import { SplashScreen } from "@capacitor/splash-screen";

/**
 * Native Capacitor bridge (Android / iOS).
 * Completely no-ops in regular desktop/mobile web browsers.
 */
export function CapacitorBridge() {
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    void StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
    if (Capacitor.getPlatform() === "android") {
      void StatusBar.setBackgroundColor({ color: "#0c1220" }).catch(() => {});
    }
    void SplashScreen.hide().catch(() => {});

    let removeListener: (() => Promise<void>) | undefined;
    void CapApp.addListener("backButton", ({ canGoBack }) => {
      // 1. If a dialog/modal or Writing Slate has an explicit close/back button, trigger it first
      const closeBtn = document.querySelector<HTMLButtonElement>(
        '[data-cap-back="true"], [aria-label="Close"], [aria-label="बंद करें"]'
      );
      if (closeBtn) {
        closeBtn.click();
        return;
      }

      // 2. Otherwise step back in browser history if available
      if (canGoBack && window.history.length > 1) {
        window.history.back();
        return;
      }

      // 3. Otherwise minimize cleanly instead of hard-crashing
      void CapApp.minimizeApp().catch(() => {
        void CapApp.exitApp();
      });
    }).then((handle) => {
      removeListener = () => handle.remove();
    });

    return () => {
      if (removeListener) {
        void removeListener().catch(() => {});
      }
    };
  }, []);

  return null;
}
