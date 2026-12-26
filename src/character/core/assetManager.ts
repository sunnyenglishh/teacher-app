import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import type * as THREE from "three/webgpu";

const GLB_CACHE_NAME = "teacher-glb-cache-v2";

// Clean up stale GLB caches asynchronously so kids' low-storage phones stay lean.
function cleanupStaleCaches(): void {
  if (typeof window === "undefined" || !("caches" in window)) return;
  scheduleIdle(() => {
    void window.caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("teacher-glb-cache-") && k !== GLB_CACHE_NAME)
            .map((k) => window.caches.delete(k))
        )
      )
      .catch(() => {});
  });
}

// Yield back to the browser event loop so pending taps/frames paint before heavy parsing.
function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window !== "undefined" && "requestAnimationFrame" in window) {
      window.requestAnimationFrame(() => setTimeout(resolve, 0));
    } else {
      setTimeout(resolve, 0);
    }
  });
}

export interface AssetLoadMetrics {
  url: string;
  loadTimeMs: number;
  cached: boolean;
  triangles: number;
  vertices: number;
  drawCalls: number;
  estimatedGeometryMB: number;
  estimatedTextureMB: number;
}

export interface LoadedCharacterAsset {
  gltf: GLTF;
  metrics: AssetLoadMetrics;
}

type IdleHandle = number;
type ProgressCallback = (progress: number) => void;

const scheduleIdle = (cb: () => void): IdleHandle => {
  if (typeof window !== "undefined" && "requestIdleCallback" in window) {
    return (
      window as unknown as {
        requestIdleCallback: (fn: () => void, opts?: { timeout: number }) => number;
      }
    ).requestIdleCallback(cb, { timeout: 1200 });
  }
  return setTimeout(cb, 150) as unknown as number;
};

const cancelIdle = (id: IdleHandle): void => {
  if (typeof window !== "undefined" && "cancelIdleCallback" in window) {
    (window as unknown as { cancelIdleCallback: (id: number) => void }).cancelIdleCallback(id);
  } else {
    clearTimeout(id);
  }
};

function toFallbackApiUrl(url: string): string {
  const match = /^\/models\/((?:scientist|aryabhata|danda_sir|lab)\.glb)$/.exec(url);
  return match ? `/api/models/${match[1]}` : url;
}

/**
 * Single shared GLTFLoader + decoder pipeline with:
 * - Fast direct static /models/* delivery (immutable Cache-Control, zero App Router overhead)
 * - In-memory rawBufferCache so start-screen prefetches skip redundant disk Cache API reads
 * - Persistent browser Cache API storage for instant repeat & offline loads
 * - Background pre-parse (preloadAndParse) so active teacher is 0ms ready on Start click
 * - Streaming download progress reporting (0..1) and in-flight deduplication
 */
class SharedAssetManager {
  private loader: GLTFLoader | null = null;
  private dracoLoader: DRACOLoader | null = null;
  private ktx2Loader: KTX2Loader | null = null;
  private cache = new Map<string, LoadedCharacterAsset>();
  private rawBufferCache = new Map<string, ArrayBuffer>();
  private inflight = new Map<string, Promise<LoadedCharacterAsset>>();
  private prefetchInflight = new Map<string, Promise<void>>();
  private backgroundHandles: IdleHandle[] = [];
  private latestMetricsByUrl = new Map<string, AssetLoadMetrics>();

  private getLoader(): GLTFLoader {
    if (this.loader) return this.loader;

    const loader = new GLTFLoader();

    // Shared MeshoptDecoder (tiny bundled WASM decoder, zero network calls)
    try {
      if (MeshoptDecoder) {
        loader.setMeshoptDecoder(MeshoptDecoder);
      }
    } catch {
      // Safe fallback when running in restricted environments
    }

    // Lazily attach DRACOLoader (WASM for 3-5x faster decode, JS fallback for older WebViews) & KTX2Loader
    const draco = new DRACOLoader();
    draco.setDecoderPath("https://www.gstatic.com/draco/versioned/decoders/1.5.7/");
    const supportsWasm = typeof WebAssembly !== "undefined" && typeof WebAssembly.instantiate === "function";
    draco.setDecoderConfig({ type: supportsWasm ? "wasm" : "js" });
    draco.preload();
    loader.setDRACOLoader(draco);
    this.dracoLoader = draco;
    cleanupStaleCaches();

    this.ktx2Loader = new KTX2Loader();
    this.ktx2Loader.setTranscoderPath("https://unpkg.com/three@0.188.0/examples/jsm/libs/basis/");

    this.loader = loader;
    return loader;
  }

  /**
   * Synchronous cache lookup so React mounts pre-parsed teachers immediately with zero flash.
   */
  getCached(url: string): LoadedCharacterAsset | null {
    return this.cache.get(url) ?? null;
  }

  /**
   * Optional renderer binding for KTX2Loader GPU format detection once WebGPURenderer initializes.
   */
  attachRendererForKTX2(renderer: unknown): void {
    if (!this.ktx2Loader || !this.loader) return;
    try {
      if (
        renderer &&
        typeof (this.ktx2Loader as { detectSupport?: unknown }).detectSupport === "function"
      ) {
        const r = renderer as { isWebGPURenderer?: boolean };
        if (!r.isWebGPURenderer) {
          this.ktx2Loader.detectSupport(
            renderer as Parameters<KTX2Loader["detectSupport"]>[0]
          );
          this.loader.setKTX2Loader(this.ktx2Loader);
        }
      }
    } catch {
      // Safe no-op for current untextured GLBs
    }
  }

  /**
   * Fetches raw GLB bytes checking:
   * 1) In-memory rawBufferCache (0ms — populated by start-screen prefetch)
   * 2) Persistent browser Cache API (offline & repeat sessions)
   * 3) Direct static /models/*.glb (fastest, Accept-Ranges, gzip/br, immutable cache),
   *    with /api/models/*.glb as fallback.
   */
  private async fetchModelBuffer(
    url: string,
    onProgress?: ProgressCallback,
    keepInMemory = false
  ): Promise<{ buffer: ArrayBuffer; fromDiskCache: boolean }> {
    // 1. In-memory buffer hit (instant, zero disk read)
    const memHit = this.rawBufferCache.get(url);
    if (memHit) {
      if (!keepInMemory) this.rawBufferCache.delete(url);
      onProgress?.(0.97);
      return { buffer: memHit, fromDiskCache: true };
    }

    const fallbackUrl = toFallbackApiUrl(url);

    // 2. Persistent browser Cache API (check both static and legacy API key)
    if (typeof window !== "undefined" && "caches" in window) {
      try {
        const store = await window.caches.open(GLB_CACHE_NAME);
        const hit = (await store.match(url)) || (await store.match(fallbackUrl));
        if (hit) {
          const buffer = await hit.arrayBuffer();
          if (keepInMemory) this.rawBufferCache.set(url, buffer);
          onProgress?.(0.97);
          return { buffer, fromDiskCache: true };
        }
      } catch {
        // Private browsing or quota limits — fall through to network
      }
    }

    // 3. Network fetch directly from static /models/* (bypasses App Router overhead!)
    let res: Response;
    try {
      res = await fetch(url, { cache: "force-cache" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch {
      res = await fetch(fallbackUrl, { cache: "force-cache" });
      if (!res.ok) throw new Error(`Failed to fetch model ${url} (${res.status})`);
    }

    const totalHeader = res.headers.get("content-length") || res.headers.get("x-raw-bytes");
    const total = totalHeader ? Number(totalHeader) : 0;
    const responseClone =
      typeof window !== "undefined" && "caches" in window && !res.bodyUsed ? res.clone() : null;

    let buffer: ArrayBuffer;
    if (res.body && onProgress && total > 0) {
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let received = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          received += value.byteLength;
          onProgress(Math.min(0.95, received / total));
        }
      }
      const merged = new Uint8Array(received);
      let offset = 0;
      for (const c of chunks) {
        merged.set(c, offset);
        offset += c.byteLength;
      }
      buffer = merged.buffer;
    } else {
      buffer = await res.arrayBuffer();
    }

    if (keepInMemory) {
      this.rawBufferCache.set(url, buffer);
    }

    onProgress?.(0.97);

    // 4. Persist raw bytes into Cache API during idle time (avoids synchronous buffer.slice(0) copy on critical path)
    if (responseClone && buffer.byteLength > 0) {
      scheduleIdle(() => {
        void window.caches
          .open(GLB_CACHE_NAME)
          .then((store) => store.put(url, responseClone))
          .catch(() => {
            // Ignore quota errors on low-storage devices
          });
      });
    }

    return { buffer, fromDiskCache: false };
  }

  /**
   * Warm-prefetches GLB bytes into RAM + persistent Cache API while user is on the start screen.
   */
  prefetchRaw(url: string): Promise<void> {
    if (this.cache.has(url) || this.rawBufferCache.has(url) || this.inflight.has(url)) {
      return Promise.resolve();
    }
    const existing = this.prefetchInflight.get(url);
    if (existing) return existing;

    const p = this.fetchModelBuffer(url, undefined, true)
      .then(() => undefined)
      .catch(() => undefined)
      .finally(() => {
        this.prefetchInflight.delete(url);
      });

    this.prefetchInflight.set(url, p);
    return p;
  }

  /**
   * Pre-downloads AND parses a GLB ahead of time (safe without WebGPU context for untextured GLBs)
   * so clicking "शुरू करो" renders the teacher immediately with zero load bar.
   */
  preloadAndParse(url: string): Promise<void> {
    if (this.cache.has(url)) return Promise.resolve();
    return this.load(url)
      .then(() => undefined)
      .catch(() => undefined);
  }

  private measureScene(root: THREE.Object3D): {
    triangles: number;
    vertices: number;
    drawCalls: number;
    estimatedGeometryMB: number;
    estimatedTextureMB: number;
  } {
    let triangles = 0;
    let vertices = 0;
    let drawCalls = 0;
    let geoBytes = 0;
    const seenGeo = new Set<string>();
    const seenTex = new Set<string>();
    let texBytes = 0;

    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      drawCalls++;

      const geom = mesh.geometry;
      if (geom && !seenGeo.has(geom.uuid)) {
        seenGeo.add(geom.uuid);
        const pos = geom.getAttribute("position");
        if (pos) vertices += pos.count;
        const idx = geom.getIndex();
        if (idx) triangles += Math.floor(idx.count / 3);
        else if (pos) triangles += Math.floor(pos.count / 3);

        for (const key of Object.keys(geom.attributes)) {
          const attr = geom.getAttribute(key);
          geoBytes += attr.array.byteLength;
        }
        if (idx) geoBytes += idx.array.byteLength;
        if (geom.morphAttributes) {
          for (const list of Object.values(geom.morphAttributes)) {
            if (!list) continue;
            for (const mAttr of list) {
              geoBytes += mAttr.array.byteLength;
            }
          }
        }
      }

      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const anyMat = m as unknown as Record<
          string,
          { uuid?: string; image?: { width?: number; height?: number } }
        >;
        for (const k of ["map", "normalMap", "roughnessMap", "metalnessMap", "emissiveMap"]) {
          const t = anyMat?.[k];
          if (t && t.uuid && !seenTex.has(t.uuid)) {
            seenTex.add(t.uuid);
            const w = t.image?.width ?? 0;
            const h = t.image?.height ?? 0;
            texBytes += w * h * 4 * 1.33;
          }
        }
      }
    });

    return {
      triangles,
      vertices,
      drawCalls,
      estimatedGeometryMB: +(geoBytes / (1024 * 1024)).toFixed(2),
      estimatedTextureMB: +(texBytes / (1024 * 1024)).toFixed(2),
    };
  }

  /**
   * Load & parse a GLB asset with in-memory buffer reuse, Cache API persistence, and deduplication.
   */
  load(url: string, onProgress?: ProgressCallback): Promise<LoadedCharacterAsset> {
    const cached = this.cache.get(url);
    if (cached) {
      const m = { ...cached.metrics, cached: true, loadTimeMs: 0 };
      this.latestMetricsByUrl.set(url, m);
      onProgress?.(1);
      return Promise.resolve({ gltf: cached.gltf, metrics: m });
    }

    const pending = this.inflight.get(url);
    if (pending) return pending;

    const loader = this.getLoader();
    const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();

    const promise = (async () => {
      try {
        const { buffer, fromDiskCache } = await this.fetchModelBuffer(url, onProgress, false);
        await yieldToMainThread();
        const gltf = await new Promise<GLTF>((resolve, reject) => {
          loader.parse(buffer, "", resolve, reject);
        });
        // Free raw bytes once parsed into typed geometry buffers
        this.rawBufferCache.delete(url);
        const t1 = typeof performance !== "undefined" ? performance.now() : Date.now();
        const stats = this.measureScene(gltf.scene as unknown as THREE.Object3D);
        const metrics: AssetLoadMetrics = {
          url,
          loadTimeMs: +(t1 - t0).toFixed(1),
          cached: fromDiskCache,
          ...stats,
        };
        const entry: LoadedCharacterAsset = { gltf, metrics };
        this.cache.set(url, entry);
        this.latestMetricsByUrl.set(url, metrics);
        onProgress?.(1);
        return entry;
      } finally {
        this.inflight.delete(url);
      }
    })();

    this.inflight.set(url, promise);
    return promise;
  }

  /**
   * Preload secondary models sequentially during browser idle frames so switching teachers is instant
   * without spiking RAM or blocking input on low-end phones.
   */
  preloadInBackground(urls: string[]): void {
    this.cancelBackgroundPreloads();
    const queue = urls.filter((u) => !this.cache.has(u) && !this.inflight.has(u));
    const step = (idx: number) => {
      if (idx >= queue.length) return;
      const handle = scheduleIdle(() => {
        const target = queue[idx];
        void this.preloadAndParse(target).finally(() => {
          const timer = window.setTimeout(() => step(idx + 1), 450);
          this.backgroundHandles.push(timer);
        });
      });
      this.backgroundHandles.push(handle);
    };
    if (queue.length > 0) {
      step(0);
    }
  }

  cancelBackgroundPreloads(): void {
    for (const h of this.backgroundHandles) {
      cancelIdle(h);
      clearTimeout(h);
    }
    this.backgroundHandles = [];
  }

  getMetricsSnapshot(): AssetLoadMetrics[] {
    return Array.from(this.latestMetricsByUrl.values());
  }

  /**
   * Dispose derived/cloned materials when unmounting an active character instance.
   * Cached source GLB geometries are preserved for zero-reparse teacher switching.
   */
  disposeInstanceMaterials(materials: Set<{ dispose: () => void }>): void {
    for (const m of materials) {
      try {
        m.dispose();
      } catch {
        // Ignore already-disposed material
      }
    }
    materials.clear();
  }

  disposeDecoders(): void {
    this.cancelBackgroundPreloads();
    this.rawBufferCache.clear();
    this.dracoLoader?.dispose();
    this.ktx2Loader?.dispose();
    this.dracoLoader = null;
    this.ktx2Loader = null;
    this.loader = null;
  }
}

export const sharedAssetManager = new SharedAssetManager();
