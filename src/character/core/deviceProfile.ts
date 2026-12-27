export type QualityTier = "high" | "medium" | "low";

export interface DevicePerformanceProfile {
  tier: QualityTier;
  isSoftwareGl: boolean;
  isMobile: boolean;
  saveData: boolean;
  dpr: number | [number, number];
  antialias: boolean;
  shadows: boolean;
  shadowMapSize: number;
  envTextureSize: 128 | 256;
  liteMaterials: boolean;
  preloadOthers: boolean;
}

function getWebGLRendererString(): { isSoftwareGl: boolean; isLowEndGpu: boolean } {
  if (typeof document === "undefined") {
    return { isSoftwareGl: false, isLowEndGpu: false };
  }
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return { isSoftwareGl: true, isLowEndGpu: true };
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();

    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    // Common budget / older mobile GPUs (keep smooth 30-60 FPS automatically on frame 0!)
    const isLowEndGpu =
      isSoftwareGl ||
      /Mali-4|Mali-T|Mali-G31|Mali-G51|Mali-G52|Mali-G57|Adreno\s*\(TM\)\s*[2345]|Adreno\s*610|Adreno\s*612|PowerVR|IMG|VideoCore/i.test(
        gpu
      );
    return { isSoftwareGl, isLowEndGpu };
  } catch {
    return { isSoftwareGl: false, isLowEndGpu: false };
  }
}

let cachedDeviceProfile: DevicePerformanceProfile | null = null;

/**
 * Classifies the client device on frame 0 (CPU cores, RAM, Save-Data, mobile GPU)
 * so budget phones render silky-smooth immediately instead of lagging while waiting to throttle.
 * Cached so we never probe/leak multiple temporary WebGL contexts on budget Android phones.
 */
export function detectDeviceProfile(): DevicePerformanceProfile {
  if (typeof window === "undefined") {
    return {
      tier: "high",
      isSoftwareGl: false,
      isMobile: false,
      saveData: false,
      dpr: [1, 1.5],
      antialias: true,
      shadows: true,
      shadowMapSize: 1024,
      envTextureSize: 256,
      liteMaterials: false,
      preloadOthers: true,
    };
  }
  if (cachedDeviceProfile) return cachedDeviceProfile;

  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  const cores = nav.hardwareConcurrency ?? 4;
  const memoryGb = nav.deviceMemory ?? 4;
  const saveData = Boolean(nav.connection?.saveData);
  const effType = nav.connection?.effectiveType ?? "4g";
  const isSlowNetwork = saveData || effType === "slow-2g" || effType === "2g" || effType === "3g";
  const isMobile =
    /Android|iPhone|iPad|iPod|Mobile/i.test(nav.userAgent ?? "") ||
    window.innerWidth < 768;

  const { isSoftwareGl, isLowEndGpu } = getWebGLRendererString();

  let tier: QualityTier = "high";
  if (isSoftwareGl || isLowEndGpu || memoryGb <= 3 || cores <= 4 || (isMobile && memoryGb <= 4)) {
    tier = isSoftwareGl || memoryGb <= 2 || cores <= 2 || isLowEndGpu ? "low" : "medium";
  } else if (isMobile) {
    tier = "medium";
  }

  if (tier === "low") {
    cachedDeviceProfile = {
      tier: "low",
      isSoftwareGl,
      isMobile,
      saveData,
      dpr: 1,
      antialias: false,
      shadows: false, // Soft radial contact shadow decal delivers 3x FPS boost on budget phones!
      shadowMapSize: 512,
      envTextureSize: 128,
      liteMaterials: true,
      preloadOthers: false,
    };
    return cachedDeviceProfile;
  }

  if (tier === "medium") {
    cachedDeviceProfile = {
      tier: "medium",
      isSoftwareGl,
      isMobile,
      saveData,
      dpr: [1, 1.15],
      antialias: true,
      shadows: true,
      shadowMapSize: 512,
      envTextureSize: 128,
      liteMaterials: false,
      preloadOthers: !isSlowNetwork,
    };
    return cachedDeviceProfile;
  }

  cachedDeviceProfile = {
    tier: "high",
    isSoftwareGl,
    isMobile,
    saveData,
    dpr: [1, 1.5],
    antialias: true,
    shadows: true,
    shadowMapSize: 1024,
    envTextureSize: 256,
    liteMaterials: false,
    preloadOthers: !isSlowNetwork,
  };
  return cachedDeviceProfile;
}
