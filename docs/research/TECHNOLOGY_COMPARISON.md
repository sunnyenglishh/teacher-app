# Technology Comparison, Scoring & Cost Analysis (INR)

**Exchange Rate Basis:** `1 USD ≈ ₹86.00 INR` (planning estimate for 2026 budgeting; verify live invoice rates before procurement).

---

## 1. Master Technology Comparison & Scoring Matrix

| Category | Technology | Score / 10 | Commercial Safe? | GPU Needed (User)? | Latency | Key Technical Reasoning |
| --- | --- | :---: | :---: | :---: | :---: | --- |
| **Rendering** | **Three.js + R3F + Drei** | **10.0** | Yes (MIT) | No (WebGL2) | <16 ms | Already integrated; lowest risk, smallest bundle, React 19 native |
| **Rendering** | Babylon.js | **8.0** | Yes (Apache-2.0) | No (WebGL2/GPU) | <16 ms | Excellent engine, but full rewrite yields minimal UX gain |
| **Rendering** | Godot Web Export | **6.5** | Yes (MIT) | No (WebGL2) | 16–33 ms | Heavy WASM payload, weak Next.js DOM/PWA integration |
| **Rendering** | Unity WebGL | **5.0** | Paid tiers | No | 16–50 ms | Slow mobile boot, large bundle, licensing fees at scale |
| **Rendering** | Unreal Pixel Stream | **3.0** | Royalty/SaaS | Server RTX | 60–150 ms | Extreme server GPU cost; completely unviable for free kids app |
| **Avatar Spec** | **GLB + VRM 1.0 + ARKit 52** | **9.5** | Yes (MIT) | No | <1 ms | Universal bone/expression/spring-bone reuse across future teachers |
| **Avatar Lib** | **`met4citizen/TalkingHead` (patterns)** | **9.5** | Yes (MIT) | No | <2 ms | Proven real-time R3F/Three.js lip-sync, gaze, emotion & gesture design |
| **Lip Sync** | **Hindi-Aware Offline Visemes (Oculus 15)** | **9.5** | Yes (MIT) | No | **0 ms** | Exact alignment for static clips + full Hindi bilabial/aspirate support |
| **Lip Sync** | **`HeadAudio` / `wLipSync` (WASM)** | **9.0** | Yes (MIT) | No | **<5 ms** | Real-time AudioWorklet live-stream visemes, zero server cost |
| **Lip Sync** | Rhubarb Lip Sync 1.13 | **8.5** | Yes (MIT) | No | 0 ms (offline) | Great baseline; English phonetic model weak on Hindi retroflex/nasals |
| **Lip Sync** | NVIDIA Audio2Face-3D | **6.5** | Mixed* | Server GPU | 40–100 ms | Top fidelity, overkill & costly for stylized cartoon; *Audio2Emotion restricted |
| **Lip Sync** | MuseTalk / LivePortrait / SadTalker | **3.0–4.0** | Mixed/No | Server GPU | 150–600 ms | 2D video only; breaks 3D props, physics & camera angles |
| **Lip Sync** | Wav2Lip | **1.5** | **NO** | Server GPU | 200 ms+ | LRS2 academic restriction prohibits commercial use |
| **Gestures** | **Hybrid Clips + Procedural + `CCDIKSolver`** | **9.5** | Yes (MIT) | No | <1 ms | Expressive, zero-cost, non-repetitive, tracks blackboard & props accurately |
| **Gestures** | `PantoMatrix/EMAGE` (offline bake) | **7.0** | Caution (BEAT NC) | Dev GPU | Offline | Great research reference; don't run live or ship NC dataset weights |
| **Voice (HI)** | **Maya 2 Native (`Abhay`)** | **9.5** | Yes (Apache-2.0†) | Dev/Colab T4 | 0 ms (static) | Native Indian Hindi quality; †Kyutai Mimi codec CC-BY-4.0 attribution |
| **Voice (HI)** | **AI4Bharat IndicF5 / IndicParler-TTS** | **9.0** | Yes (MIT/Apache) | Dev/Colab T4 | 0 ms (static) | Enables distinct expressive voices for Aryabhata Ji & Danda Sir |
| **Voice (EN/HI)** | Kokoro-82M | **8.0** | Yes (Apache-2.0) | No (ONNX) | 80–300 ms | Tiny edge model; verify voice pack license; weaker Hindi than Maya 2 |
| **Voice (HI)** | Piper TTS (`piper1-gpl`) | **6.0** | **GPL-3.0 risk** | No | 50–150 ms | Good speed, copyleft engine risk if distributed in closed app |
| **Voice (API)** | ElevenLabs | **6.0** | Commercial Paid | No | 150–400 ms | Great voice, high recurring cost (~₹7+/min) breaks zero-cost funnel |
| **Voice (OS)** | Coqui XTTS-v2 | **4.0** | **NO (CPML)** | Server GPU | 250–600 ms | Pre-trained weights prohibit commercial use |
| **VAD / Listen** | **Silero VAD (`@ricky0123/vad-web`)** | **9.5** | Yes (MIT/ISC) | No (ONNX) | **<30 ms** | Ultra-light browser barge-in & silence detection |
| **STT** | **Faster-Whisper / `whisper.cpp`** | **8.5** | Yes (MIT) | Server / WASM | 300–1200 ms | Reliable multilingual Hindi+English transcription |
| **Live AI** | **Gemini Live API (opt-in mode)** | **9.0** | Commercial Paid | No | 300–600 ms | Native Hindi speech-to-speech; lowest paid API cost (~₹2/active min) |
| **Live AI** | OpenAI Realtime (`gpt-realtime-2.1-mini`) | **7.5** | Commercial Paid | No | 300–500 ms | Very good latency, ~2×–5× costlier than Gemini Live |
| **Live AI** | Self-hosted (`Pipecat` + `Ollama` + GPU) | **6.5** | Yes (BSD/MIT) | Server GPU | 700–1400 ms | Full control, only cheaper at massive scale (>50k min/mo) |
| **Compression** | **`glTF-Transform` + `Meshopt` + `KTX2`** | **9.5** | Yes (MIT/Apache) | No | Fast decode | Cuts GLB payload 65–80%, cuts mobile VRAM 4×–6× |
| **Compression** | Draco Geometry | **8.5** | Yes (Apache-2.0) | No | Slower decode | Smaller static meshes, less suited for heavy morph targets |

---

## 2. Free vs. Paid Solutions & Estimated Monthly Operating Cost (INR)

### Scenario Comparison (India EdTech Traffic Tiers)

| Scenario | Architecture | 1,000 MAU | 10,000 MAU | 100,000 MAU |
| --- | --- | ---: | ---: | ---: |
| **Tier 0 — Core Free Quiz (Recommended Default)** | Static Next.js + Vercel/Cloudflare CDN + pre-baked Maya 2 MP3 + Meshopt GLBs + Client Orchestrator | **₹0 / mo** | **₹0 – ₹1,700 / mo** (Pro CDN) | **₹1,700 – ₹6,500 / mo** (Bandwidth) |
| **Tier 1 — Hybrid + Opt-In Live Tutor (5 min/user/mo, Parent-Gated)** | Tier 0 + Gemini Live API (`~$0.023/min ≈ ₹2.00/min` active speech) | **₹10,000 / mo** (if 100% use 5m) or **₹1,000/mo** (10% convert) | **₹10,000 – ₹1,00,000 / mo** | Revenue-backed (₹99–₹149/mo plan easily covers!) |
| **Tier 2 — OpenAI Realtime (`gpt-realtime-2.1-mini`, ~₹5–₹8/min)** | Tier 0 + OpenAI Realtime API | ₹25,000 – ₹40,000 / mo | ₹2.5L – ₹4.0L / mo | Requires high ARPU |
| **Tier 3 — ElevenLabs Agents (~₹8–₹12/min incl. LLM)** | Tier 0 + ElevenLabs platform + LLM | ₹40,000 – ₹60,000 / mo | ₹4.0L – ₹6.0L / mo | Too expensive for Indian B2C |
| **Tier 4 — Self-Hosted GPU Avatars (Audio2Face / MuseTalk)** | Dedicated A10G/L4/T4 GPU cluster (min 2–20 GPUs) | **₹45,000+ / mo** | **₹2.5L – ₹12L+ / mo** | High ops & latency risk |

> **Unit Economics Check (GuruKul Plus @ ₹149/month):**  
> If a paying family uses **45 minutes/month** of live Gemini Live tutoring (`45 × ₹2.00 = ₹90/mo`), gross margin after API & gateway fees remains **positive** — while **core quiz learning stays ₹0 forever**!

---

## 3. Hardware & Browser Compatibility Matrix

| Target Device | Minimum Spec | Expected FPS (Post-Optimization) | Target Load Time (4G) |
| --- | --- | :---: | :---: |
| **Entry Android Phone** (₹8k–₹12k) | Snapdragon 4/6-series, 3–4 GB RAM, Chrome | **30–45 FPS** (`dpr=1`, baked `ContactShadows`) | **< 2.5 s** (1.1 MB active GLB) |
| **Mid-Range Phone / iPad** | Snapdragon 7/8 or Apple A13+, 4–6 GB RAM | **50–60 FPS** (`dpr=[1, 1.5]`) | **< 1.5 s** |
| **Ordinary Office Laptop** | Intel i5 / Ryzen 5, integrated GPU, 8 GB RAM | **60 FPS** | **< 1.0 s** |
| **School Smart Board / Kiosk** | Chromium / Android TV box, 4 GB RAM | **30–45 FPS** (adaptive quality tier) | **< 2.0 s** (offline PWA: **< 0.3 s**) |

**Server Hardware for Production (Tier 0):** **₹0 GPU required.** Static CDN + optional lightweight serverless function for ephemeral Gemini Live tokens (only if paid AI mode is enabled).

---

## 4. Commercial Licensing Checklist

Before commercial launch, verify **four separate license layers**:
1. **Code License:** All recommended runtime libraries are **MIT / Apache-2.0 / BSD-2 / ISC** (zero GPL-3.0 embedded in frontend bundle).
2. **Model Weights License:**
   - Maya 2 Native: **Apache-2.0** (keep Kyutai Mimi `CC-BY-4.0` attribution in `CREDITS.md`!).
   - AI4Bharat IndicF5: **MIT**; IndicParler-TTS: **Apache-2.0**.
   - **Avoid:** Coqui XTTS-v2 (`CPML`), Wav2Lip (`LRS2`), InsightFace `buffalo_l` (non-commercial).
3. **3D Assets & Animations:**
   - Original Blender models sculpted/authored in-house → **100% owned IP** (Blender's GPL covers the editor, NOT your `.glb` outputs).
   - Mixamo animations → royalty-free commercial use in apps/games (do NOT redistribute raw FBX files standalone).
   - Keep `original/*.glb` intact; tag all third-party HDRIs/textures (`Poly Haven` CC0 preferred!).
4. **Child Privacy Compliance (India DPDP Rules 2025):**
   - Core quiz remains **zero-login, zero-ad-SDK, zero-PII** (`localStorage` / `IndexedDB` only).
   - Microphone / Live AI mode strictly **opt-in behind a Parent Gate** with explicit consent and zero raw audio retention.
