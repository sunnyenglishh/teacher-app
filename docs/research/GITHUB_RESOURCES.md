# Verified GitHub Resources Directory (36 Repositories)

All repositories below are verified open-source / official projects checked for license, commercial usability, platform compatibility, and demo availability.  
*Always verify specific **model weights, voice packs, and dataset licenses** independently from repository code licenses before commercial shipping.*

---

## A. 3D Character, Rendering & Avatar Standards

| # | Repository | URL | License | Commercial? | Demo / Docs | Score | Relevance |
| --- | --- | --- | --- | :---: | --- | :---: | --- |
| 1 | `mrdoob/three.js` | https://github.com/mrdoob/three.js | MIT | Yes | https://threejs.org/examples/ | **10/10** | Core WebGL/WebGPU 3D engine (already installed: `0.188.0`) |
| 2 | `pmndrs/react-three-fiber` | https://github.com/pmndrs/react-three-fiber | MIT | Yes | https://r3f.docs.pmnd.rs/ | **10/10** | Declarative React 19 renderer for Three.js (installed) |
| 3 | `pmndrs/drei` | https://github.com/pmndrs/drei | MIT | Yes | https://drei.docs.pmnd.rs/ | **9.5/10** | Helpers (`useGLTF`, `useAnimations`, `Environment`, `ContactShadows`) |
| 4 | `pixiv/three-vrm` | https://github.com/pixiv/three-vrm | MIT | Yes | https://pixiv.github.io/three-vrm/ | **9.5/10** | Humanoid bone map, expressionManager, lookAt, SpringBones physics |
| 5 | `BabylonJS/Babylon.js` | https://github.com/BabylonJS/Babylon.js | Apache-2.0 | Yes | https://playground.babylonjs.com/ | **8.0/10** | Great alternative 3D engine; unnecessary rewrite cost here |
| 6 | `blender/blender` | https://github.com/blender/blender | GPL-3.0 | Yes (outputs are yours) | https://www.blender.org/ | **9.5/10** | Primary offline sculpting, rigging, ARKit shape keys & animation authoring |
| 7 | `makehumancommunity/mpfb2` | https://github.com/makehumancommunity/mpfb2 | GPL-3.0 (code) / CC0 assets | Yes (check asset tags) | https://static.makehumancommunity.org/mpfb.html | **7.5/10** | Blender addon for base humanoid proportions/rigging reference |
| 8 | `godotengine/godot` | https://github.com/godotengine/godot | MIT | Yes | https://editor.godotengine.org/ | **6.5/10** | Strong game engine, heavier web export & rewrite vs. R3F |
| 9 | `readyplayerme/visage` | https://github.com/readyplayerme/visage | MIT | Yes | https://github.com/readyplayerme/visage | **7.0/10** | Reference React/Three.js avatar viewer, lighting & morph patterns |

---

## B. Real-Time Talking Avatars & Lip Synchronization

| # | Repository | URL | License | Commercial? | Demo / Docs | Score | Relevance |
| --- | --- | --- | --- | :---: | --- | :---: | --- |
| 10 | `met4citizen/TalkingHead` | https://github.com/met4citizen/TalkingHead | MIT | Yes | https://met4citizen.github.io/TalkingHead/ | **9.5/10** | Gold-standard browser 3D talking avatar reference (lip-sync, gestures, gaze, moods) |
| 11 | `met4citizen/HeadAudio` | https://github.com/met4citizen/HeadAudio | MIT | Yes | https://github.com/met4citizen/HeadAudio | **9.0/10** | Real-time AudioWorklet viseme detection for live streaming audio |
| 12 | `met4citizen/HeadTTS` | https://github.com/met4citizen/HeadTTS | MIT | Yes | https://github.com/met4citizen/HeadTTS | **8.0/10** | Companion neural TTS + timestamped visemes (English focus) |
| 13 | `mrxz/wLipSync` | https://github.com/mrxz/wLipSync | MIT | Yes | https://github.com/mrxz/wLipSync | **8.5/10** | Zero-server WASM MFCC lip-sync port of uLipSync for Web Audio |
| 14 | `hecomi/uLipSync` | https://github.com/hecomi/uLipSync | MIT | Yes | https://github.com/hecomi/uLipSync | **7.0/10** | Unity MFCC algorithm reference (ported to web by `wLipSync`) |
| 15 | `DanielSWolf/rhubarb-lip-sync` | https://github.com/DanielSWolf/rhubarb-lip-sync | MIT | Yes | https://github.com/DanielSWolf/rhubarb-lip-sync | **8.5/10** | Already used offline for 171 clips; great base, upgrade Hindi G2P |
| 16 | `NVIDIA/Audio2Face-3D-SDK` | https://github.com/NVIDIA/Audio2Face-3D-SDK | Apache-2.0 / NVIDIA Open Model | Yes (Audio2Emotion restricted) | https://docs.nvidia.com/ace/ | **6.5/10** | High-quality 3D blendshape inference; requires dedicated GPU |
| 17 | `TMElyralab/MuseTalk` | https://github.com/TMElyralab/MuseTalk | MIT (code) | Caution (3rd-party weights) | https://github.com/TMElyralab/MuseTalk | **4.0/10** | 2D video lip-sync (requires GPU; incompatible with interactive 3D scene) |
| 18 | `KwaiVGI/LivePortrait` | https://github.com/KwaiVGI/LivePortrait | MIT (code) | **No** w/ InsightFace `buffalo_l` | https://github.com/KwaiVGI/LivePortrait | **3.5/10** | 2D portrait video driver; non-commercial detector dependency |
| 19 | `OpenTalker/SadTalker` | https://github.com/OpenTalker/SadTalker | Apache-2.0 (code) | Caution (legacy weights) | https://github.com/OpenTalker/SadTalker | **3.0/10** | Offline 2D single-image talking video generator; slow & non-3D |
| 20 | `Rudrabha/Wav2Lip` | https://github.com/Rudrabha/Wav2Lip | No formal license | **NO (LRS2 restricted)** | https://github.com/Rudrabha/Wav2Lip | **1.5/10** | Strictly prohibited for commercial use; legacy 2D video only |

---

## C. Body Movement, Gestures & Inverse Kinematics

| # | Repository | URL | License | Commercial? | Demo / Docs | Score | Relevance |
| --- | --- | --- | --- | :---: | --- | :---: | --- |
| 21 | `google-ai-edge/mediapipe` | https://github.com/google-ai-edge/mediapipe | Apache-2.0 | Yes | https://ai.google.dev/edge/mediapipe | **8.0/10** | Optional webcam face/hand tracking & mocap prototyping |
| 22 | `yeemachine/kalidokit` | https://github.com/yeemachine/kalidokit | MIT | Yes | https://github.com/yeemachine/kalidokit | **6.5/10** | Useful kinematics math reference (maintenance winding down) |
| 23 | `PantoMatrix/EMAGE` | https://github.com/PantoMatrix/EMAGE | Apache-2.0 (code) | Caution (BEAT dataset NC) | https://pantomatrix.github.io/EMAGE/ | **7.0/10** | State-of-art co-speech gesture research; offline clip baking only |
| 24 | `jsantell/THREE.IK` | https://github.com/jsantell/THREE.IK | MIT | Yes | https://github.com/jsantell/THREE.IK | **7.5/10** | Lightweight FABRIK solver for Three.js arm/pointer targeting |
| 25 | `zalo/MathUtilities` | https://github.com/zalo/MathUtilities | Unlicense (Public Domain) | Yes | https://github.com/zalo/MathUtilities | **8.0/10** | Clean CCD/FABRIK IK & spring-damper math references |

*(Note: `CCDIKSolver` is also bundled directly inside `three/examples/jsm/animation/CCDIKSolver.js`, MIT License.)*

---

## D. Conversational AI, Agents & Real-Time Orchestration

| # | Repository | URL | License | Commercial? | Demo / Docs | Score | Relevance |
| --- | --- | --- | --- | :---: | --- | :---: | --- |
| 26 | `pipecat-ai/pipecat` | https://github.com/pipecat-ai/pipecat | BSD-2-Clause | Yes | https://docs.pipecat.ai/ | **8.5/10** | Cleanest modular voice/multimodal pipeline for optional live mode |
| 27 | `livekit/agents` | https://github.com/livekit/agents | Apache-2.0 | Yes | https://docs.livekit.io/agents/ | **8.5/10** | Production WebRTC voice agent framework with barge-in support |
| 28 | `langchain-ai/langgraph` | https://github.com/langchain-ai/langgraph | MIT | Yes | https://langchain-ai.github.io/langgraph/ | **7.5/10** | Stateful multi-turn pedagogy/quiz graph (optional for live mode) |
| 29 | `ollama/ollama` | https://github.com/ollama/ollama | MIT | Yes | https://ollama.com/ | **7.0/10** | Local dev LLM testing; too heavy for end-user mobile laptops |
| 30 | `OpenBMB/MiniCPM-o` | https://github.com/OpenBMB/MiniCPM-o | Apache-2.0 | Yes (review terms) | https://github.com/OpenBMB/MiniCPM-o | **7.0/10** | Strong omni-modal edge model for future self-hosted speech/vision |

---

## E. Voice, TTS, STT & Voice Activity Detection (Hindi & English)

| # | Repository | URL | License | Commercial? | Demo / Docs | Score | Relevance |
| --- | --- | --- | --- | :---: | --- | :---: | --- |
| 31 | `MayaResearch/maya2-native` | https://github.com/MayaResearch/maya2-native | Apache-2.0 (codec CC-BY-4.0) | Yes | https://huggingface.co/maya-research/maya2-native | **9.5/10** | Best Indic/Hindi TTS already integrated (`Abhay` voice); 11 Indic langs |
| 32 | `ai4bharat/IndicF5` | https://github.com/ai4bharat/IndicF5 | MIT | Yes | https://huggingface.co/ai4bharat/IndicF5 | **9.0/10** | Zero-shot Indic voice cloning for unique teacher voices (Danda Sir, Aryabhata) |
| 33 | `ai4bharat/IndicParler-TTS` | https://github.com/ai4bharat/IndicParler-TTS | Apache-2.0 | Yes | https://huggingface.co/ai4bharat/indic-parler-tts | **9.0/10** | Emotion/style promptable Hindi TTS (22+ Indic languages!) |
| 34 | `ai4bharat/Indic-TTS` | https://github.com/ai4bharat/Indic-TTS | MIT | Yes | https://github.com/ai4bharat/Indic-TTS | **7.5/10** | Legacy FastPitch+HiFi-GAN Indic TTS (superseded by IndicF5/Parler) |
| 35 | `hexgrad/kokoro` | https://github.com/hexgrad/kokoro | Apache-2.0 | Yes (check voice packs) | https://huggingface.co/hexgrad/Kokoro-82M | **8.0/10** | Tiny 82M ONNX/WASM TTS; strong English, weaker Hindi than Maya 2 |
| 36 | `OHF-Voice/piper1-gpl` | https://github.com/OHF-Voice/piper1-gpl | **GPL-3.0** | Copyleft risk! | https://github.com/OHF-Voice/piper1-gpl | **6.0/10** | Fast offline TTS; GPL-3.0 code copyleft requires legal review |
| 37 | `SYSTRAN/faster-whisper` | https://github.com/SYSTRAN/faster-whisper | MIT | Yes | https://github.com/SYSTRAN/faster-whisper | **8.5/10** | Fast server STT for Hindi/English live tutor mode |
| 38 | `ggml-org/whisper.cpp` | https://github.com/ggml-org/whisper.cpp | MIT | Yes | https://github.com/ggml-org/whisper.cpp | **8.0/10** | Browser WASM / edge STT option |
| 39 | `snakers4/silero-vad` | https://github.com/snakers4/silero-vad | MIT | Yes | https://github.com/snakers4/silero-vad | **9.5/10** | Ultra-light accurate speech start/stop & barge-in detector |
| 40 | `ricky0123/vad` | https://github.com/ricky0123/vad | ISC | Yes | https://docs.vad.ricky0123.com/ | **9.5/10** | Drop-in browser `@ricky0123/vad-web` wrapper for Silero VAD |
| 41 | `idiap/coqui-ai-TTS` | https://github.com/idiap/coqui-ai-TTS | MPL-2.0 / **CPML weights** | **NO (XTTS weights)** | https://github.com/idiap/coqui-ai-TTS | **4.0/10** | Non-commercial XTTS-v2 model license restricts commercial apps |

---

## F. 3D Asset Compression & Client-Side ML Performance

| # | Repository | URL | License | Commercial? | Demo / Docs | Score | Relevance |
| --- | --- | --- | --- | :---: | --- | :---: | --- |
| 42 | `donmccurdy/glTF-Transform` | https://github.com/donmccurdy/glTF-Transform | MIT (core) | Yes | https://gltf-transform.dev/ | **9.5/10** | Automated GLB optimization, dedupe, resize, Meshopt, KTX2 CLI |
| 43 | `zeux/meshoptimizer` | https://github.com/zeux/meshoptimizer | MIT | Yes | https://meshoptimizer.org/ | **9.5/10** | `gltfpack` — fastest browser decode & great morph/anim compression |
| 44 | `google/draco` | https://github.com/google/draco | Apache-2.0 | Yes | https://google.github.io/draco/ | **8.5/10** | Strong geometry compression (slower decode vs Meshopt; morph caveats) |
| 45 | `KhronosGroup/KTX-Software` | https://github.com/KhronosGroup/KTX-Software | Apache-2.0 | Yes | https://github.khronos.org/KTX-Software/ | **9.0/10** | GPU-compressed KTX2 textures (reduces mobile VRAM 4×–6×) |
| 46 | `BinomialLLC/basis_universal` | https://github.com/BinomialLLC/basis_universal | Apache-2.0 | Yes | https://github.com/BinomialLLC/basis_universal | **9.0/10** | Universal ETC1S/UASTC supercompression backing KTX2 |
| 47 | `microsoft/onnxruntime` | https://github.com/microsoft/onnxruntime | MIT | Yes | https://onnxruntime.ai/ | **8.5/10** | Runs Silero VAD / lightweight ML models in WebAssembly/WebGPU |

**Total verified repositories documented: 47.**
