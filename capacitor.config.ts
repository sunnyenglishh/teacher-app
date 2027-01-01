import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.nanheguru.app",
  appName: "Nanhe Guru",
  webDir: "cap-web",
  server: {
    url: "https://nanheguru.in",
    cleartext: false,
    androidScheme: "https",
    errorPath: "index.html",
  },
  android: {
    backgroundColor: "#0c1220",
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      launchAutoHide: true,
      backgroundColor: "#0c1220",
      androidScaleType: "CENTER_CROP",
      showSpinner: false,
    },
    StatusBar: {
      style: "DARK",
      backgroundColor: "#0c1220",
      overlaysWebView: false,
    },
  },
};

export default config;
