export { AnimationOrchestrator } from "./controller/AnimationOrchestrator";
export { BoneMapper } from "./core/boneMapper";
export { MorphArbiter } from "./core/morphArbiter";
export { detectConversationIntent } from "./core/intentDetector";
export { sharedAssetManager, type AssetLoadMetrics } from "./core/assetManager";
export {
  enhanceCharacterMaterials,
  createRadialContactShadowTexture,
  createStudioEnvironmentMap,
} from "./core/materialEnhancer";
export {
  createEnvironmentTexturePack,
  type EnvironmentTexturePack,
} from "./core/proceduralTextures";
export {
  detectDeviceProfile,
  type DevicePerformanceProfile,
  type QualityTier,
} from "./core/deviceProfile";
export {
  useReducedMotion,
  toggleReducedMotion,
  getReducedMotion,
  setReducedMotion,
} from "./core/reducedMotionStore";
export { CHARACTER_PROFILES, getCharacterProfile } from "./config/profiles";
export type {
  CharacterId,
  CharacterProfile,
  BaseClipName,
  EmotionName,
  EmotionVector,
  ConversationIntent,
  SkillContext,
  SkillOutput,
  LipSyncSample,
} from "./core/types";
