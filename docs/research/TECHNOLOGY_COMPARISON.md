# Technology comparison

Scores are out of 10 for this existing teacher app. Prioritize 9-10, prototype 7-8, defer 4-6 and exclude 0-3 for now. Fit weighs integration, expressive control, hardware cost, license evidence and preservation of existing game behavior. GitHub and reference links support the technology descriptions. Scores are recommendations.

## Rendering and authoring

| Technology | Fit / 10 | Evidence | Reason for this project |
|---|---|---|---|
| Three.js | 10 | [GitHub](https://github.com/mrdoob/three.js) [Reference](https://threejs.org/docs/pages/GLTFLoader.html) | Keep the MIT renderer. Existing GLTFLoader and animation mixer already handle skins and morphs on integrated graphics. |
| React Three Fiber | 10 | [GitHub](https://github.com/pmndrs/react-three-fiber) [Reference](https://docs.pmnd.rs/react-three-fiber/advanced/scaling-performance) | Keep one render loop. Order mixer and pose application explicitly and avoid React state updates per frame. |
| Drei | 9 | [GitHub](https://github.com/pmndrs/drei) [Reference](https://drei.docs.pmnd.rs/staging/environment) | Retain loaders and helpers. Pin or replace remote environment presets after checking image rights and offline behavior. |
| Babylon.js | 4 | [GitHub](https://github.com/BabylonJS/Babylon.js) [Reference](https://playground.babylonjs.com/) | Capable browser engine with native skeletons. Replacing R3F would rework every scene and pointer interaction. |
| Three-VRM | 5 | [GitHub](https://github.com/pixiv/three-vrm) [Reference](https://vrm.dev/en/) | Useful for future standardized rigs. Current GLBs lack humanoid metadata. Each avatar carries its own permissions. |
| Blender | 10 | [GitHub](https://github.com/blender/blender) [Reference](https://www.blender.org/about/license/) | Extend the existing Python exporters offline. GPL tool, separately document source artwork and add-ons. CPU export is sufficient. |
| Mixamo | 4 | [Reference](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html) | Adobe ID, free under service terms. Humanoid retargeting and raw clip redistribution require care. No upload proposed. |
| MakeHuman | 3 | [GitHub](https://github.com/makehumancommunity/makehuman) [Reference](https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.md) | AGPL program with separate bundled asset terms. Human proportions and replacement topology lose the teachers' silhouettes. |
| MB-Lab | 2 | [GitHub](https://github.com/animate1978/MB-Lab) [Reference](https://github.com/animate1978/MB-Lab-docs/blob/master/docs/license.rst) | Archived GPL add-on. Check generated assets independently. Poor fit for a maintained stylized export pipeline. |
| Godot | 3 | [GitHub](https://github.com/godotengine/godot) [Reference](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html) | MIT engine with web export. Another runtime and UI bridge add download cost without fixing facial geometry. |
| Unity | 2 | [Reference](https://docs.unity3d.com/Manual/webgl-technical-overview.html) [Reference](https://unity.com/products/pricing-updates) | Proprietary tier eligibility and Web build constraints. Reauthoring a React game to gain an animator is disproportionate. |
| Unreal Engine | 1 | [Reference](https://www.unrealengine.com/license) | EULA, seat or royalty conditions vary. Pixel streaming adds GPU sessions and transport latency for a simple quiz. |
| WebGL 2 | 10 | [GitHub](https://github.com/KhronosGroup/WebGL) [Reference](https://www.khronos.org/registry/webgl/specs/latest/2.0/) | Current tested backend. Integrated GPU viable with a measured shadow, DPR and draw budget. Offer a non-3D fallback. |
| WebGPU | 5 | [GitHub](https://github.com/gpuweb/gpuweb) [Reference](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API) | Probe adapter and renderer support later. Changes shader and device coverage, with no proven fix for observed stalls. |
| glTF and GLB | 10 | [GitHub](https://github.com/KhronosGroup/glTF) [Reference](https://www.khronos.org/gltf/) | Keep binary distribution and author-owned source. Validate sparse deltas, weights and extras with each export. |
| VRM | 5 | [Reference](https://vrm.dev/en/) | Consider an import adapter for outside avatars only. A format cannot grant asset rights or create missing joints. |

## Speech animation and video

| Technology | Fit / 10 | Evidence | Reason for this project |
|---|---|---|---|
| TalkingHead | 6 | [GitHub](https://github.com/met4citizen/TalkingHead) [Reference](https://met4citizen.github.io/TalkingHead/) | Browser-native avatar orchestration reference. Map its richer face and body assumptions first. Avoid competing clocks and hosted TTS defaults. |
| NVIDIA Audio2Face 3D | 4 | [GitHub](https://github.com/NVIDIA/Audio2Face-3D-SDK) [Card](https://huggingface.co/nvidia/Audio2Face-3D-v3.0) [Card](https://huggingface.co/nvidia/Audio2Emotion-v2.2) | MIT SDK, separate model terms and gating. GPU inference yields face curves needing retargeting. Excess cost for recorded lessons. |
| NVIDIA ACE | 3 | [Reference](https://docs.nvidia.com/ace/) | Vendor avatar stack with component terms and GPU services. Consider only after a separately funded latency trial. |
| Rhubarb Lip Sync | 9 | [GitHub](https://github.com/DanielSWolf/rhubarb-lip-sync) [Reference](https://github.com/DanielSWolf/rhubarb-lip-sync/blob/master/LICENSE.md) | MIT offline CLI already matches A-H/X. Phonetic mode supports non-English input but cannot certify Hindi timing or stream live. |
| Oculus LipSync | 1 | [Reference](https://developers.meta.com/vr/documentation/unreal/audio-ovrlipsync/) | Meta marks the plug-in end of life. Its XR successor and 15 shapes do not directly match these browser rigs. |
| Wav2Lip | 1 | [GitHub](https://github.com/Rudrabha/Wav2Lip) | Video mouth editing. Public repo limits results to personal, research or academic use. Reject for commercial lessons. |
| MuseTalk | 2 | [GitHub](https://github.com/TMElyralab/MuseTalk) | GPU video inpainting. Verify exact official weight release and HDTF or third-party conditions. No bone channel output. |
| LivePortrait | 1 | [GitHub](https://github.com/KlingAIResearch/LivePortrait) [Reference](https://github.com/KlingAIResearch/LivePortrait/blob/main/LICENSE) | Portrait video transfer. Bundled InsightFace models restrict commercial use. Cannot target the classroom board. |
| SadTalker | 2 | [GitHub](https://github.com/OpenTalker/SadTalker) [Reference](https://github.com/OpenTalker/SadTalker/blob/main/LICENSE) | Still image to talking video. Apache terms with component exceptions. No reusable WebGL pose stream. |
| Audio2Gestures | 3 | [Study](https://arxiv.org/abs/2108.06720) | Closest match to Audio2Gesture. CVAE research maps speech to diverse motion. Requires rights, inference and skeletal retargeting. |
| ARKit 52 shapes | 7 | [Reference](https://developer.apple.com/documentation/arkit/arfaceanchor/blendshapelocation) | Use a subset as semantic aliases, with no camera requirement. Actual capture uses Apple APIs and compatible hardware. |
| HeadAudio | 7 | [GitHub](https://github.com/met4citizen/HeadAudio) [Reference](https://met4citizen.github.io/HeadAudio/) | Browser audio processor worth testing on live input. English training material limits Hindi confidence. Audit model separately. |

## Motion and coordination

| Technology | Fit / 10 | Evidence | Reason for this project |
|---|---|---|---|
| MediaPipe | 5 | [GitHub](https://github.com/google-ai-edge/mediapipe) [Reference](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) | Optional animator capture from video on CPU or GPU. Landmark tracking does not generate listener behavior. Avoid child camera capture. |
| Kalidokit | 4 | [GitHub](https://github.com/yeemachine/kalidokit) | MIT landmarks-to-pose helper. Test axes and rig assumptions for authoring only. Provides no speech intent. |
| PantoMatrix | 3 | [GitHub](https://github.com/haiyangliu0/character-policy) | Legacy URL now resolves to character-policy. Useful research index. Pin a revision and obtain grants before reuse. |
| EMAGE | 3 | [Study](https://arxiv.org/abs/2401.00374) | Holistic masked gesture research with SMPL-X and FLAME representations. GPU inference and retargeting exceed baseline needs. |
| BEAT | 2 | [Study](https://arxiv.org/abs/2203.05297) [Card](https://huggingface.co/datasets/haiyangliu0/BEAT) | Apache-tagged multimodal corpus for analysis, not playback code. Verify subject releases, data terms and derived motion rights. |
| BEAT2 | 2 | [Study](https://arxiv.org/abs/2401.00374) [Card](https://huggingface.co/datasets/haiyangliu0/BEAT2) | Apache-tagged mesh corpus with expressive hands and face. Dataset permissions do not automatically cover body models or trained weights. |
| TISCH | 0 | [Study](https://pmc.ncbi.nlm.nih.gov/articles/PMC7778907/) | Could not identify a gesture resource with this name. The indexed namesake concerns biology. Exclude pending an exact reference. |
| GestureMaster | 5 | [Study](https://openreview.net/pdf/539a662ee7b60a49d719aa1cea6f3544e024f2f2.pdf) | GENEA graph selection from speech and transcript suggests phrase-level scheduling. No reusable licensed library established. |
| Inverse kinematics | 8 | [Reference](https://threejs.org/examples/webgl_animation_skinning_ik.html) | A two-bone solve can aim at a tally with elbow limits. Requires articulated elbows and wrists first. CPU cost bounded. |
| CCDIKSolver | 7 | [Reference](https://threejs.org/docs/pages/CCDIKSolver.html) | Three.js add-on. Useful for constrained chains after skin setup. Limit iterations and test for flipping near full reach. |
| FABRIK | 6 | [Study](https://www.andreasaristidou.com/FABRIK.html) | Forward and backward position solve for longer chains. Must reconstruct twist and joint limits. Review any source implementation. |
| Procedural animation | 10 | [Reference](https://threejs.org/examples/webgl_animation_skinning_additive_blending.html) | Small seeded offsets and damped targets run locally. Cap motion per persona. Use an authored recovery pose. |
| Motion matching | 3 | [Study](https://www.ubisoft.com/en-us/studio/laforge/news/6xXL85Q3bF2vEj76xmnmIu/introducing-learned-motion-matching) | A large rights-cleared clip library and search index are unjustified for eight existing clips and a stationary teacher. |
| Animation layering | 10 | [Reference](https://threejs.org/examples/webgl_animation_skinning_additive_blending.html) | Filter tracks by body region to keep pointing independent of head and facial movement. One writer per channel. |
| Additive animation | 9 | [Reference](https://threejs.org/docs/pages/AnimationUtils.html) | Convert relative to a known rest pose. Good for breath and nods. Incorrect reference transforms double the deformation. |

## Conversation and transport

| Technology | Fit / 10 | Evidence | Reason for this project |
|---|---|---|---|
| OpenAI Realtime API | 5 | [Reference](https://developers.openai.com/api/docs/guides/realtime/) [Reference](https://developers.openai.com/api/docs/pricing) | Metered speech interaction. WebRTC and server-authorized sessions require privacy review, interruption tests and a spending cap. |
| Gemini Live API | 5 | [Reference](https://ai.google.dev/gemini-api/docs/live) [Reference](https://ai.google.dev/gemini-api/docs/pricing) | Hosted bidirectional audio. Validate exact model, language, retention and region terms. Keep quiz scoring deterministic. |
| LiveKit Agents | 6 | [GitHub](https://github.com/livekit/agents) [Reference](https://docs.livekit.io/agents/) | Useful for networked rooms and turn management. Self-hosting adds media infrastructure and provider costs. |
| Pipecat | 6 | [GitHub](https://github.com/pipecat-ai/pipecat) [Reference](https://docs.pipecat.ai/) | Composable Python voice pipeline with replaceable providers. Adds a service to a client-only application. |
| LangGraph | 4 | [GitHub](https://github.com/langchain-ai/langgraph) [Reference](https://docs.langchain.com/oss/python/langgraph/overview) | Durable workflows may help multi-step tutoring. Current finite quiz flow already lives in Zustand. |
| Ollama | 5 | [GitHub](https://github.com/ollama/ollama) [Reference](https://docs.ollama.com/) | Local inference can avoid token charges. RAM, latency and commercial model terms depend on the checkpoint. Keep off mobile. |
| WebRTC | 8 | [Reference](https://www.w3.org/TR/webrtc/) | Prefer for interactive media with jitter handling. Needs signaling and sometimes TURN bandwidth. Standards and service rights differ. |
| WebSockets | 7 | [Reference](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket) | Simple ordered control messages and timing events. Raw audio requires explicit buffers, backpressure and late-packet handling. |
| Zustand | 10 | [GitHub](https://github.com/pmndrs/zustand) | Retain authority over game events and cancellation. Keep transient poses outside the store. |
| Next.js | 9 | [GitHub](https://github.com/vercel/next.js) | Retain existing client boundary and lockfile. Add a protected session endpoint only if hosted speech receives approval. |
| React | 9 | [GitHub](https://github.com/react/react) | Keep menus, captions and controls. Use refs for time-sensitive animation to avoid per-frame reconciliation. |

## Speech and audio

| Technology | Fit / 10 | Evidence | Reason for this project |
|---|---|---|---|
| Whisper | 6 | [GitHub](https://github.com/openai/whisper) | Multilingual ASR reference. Local inference is possible but heavy for a live browser. Test Hindi numerals and child speech first. |
| Faster Whisper | 7 | [GitHub](https://github.com/SYSTRAN/faster-whisper) | CTranslate2 CPU quantization or CUDA server candidate. Benchmark Hindi turn latency and include converted model terms. |
| Whisper.cpp | 7 | [GitHub](https://github.com/ggml-org/whisper.cpp) | Native CPU and WASM paths support an offline trial. Use a worker and multilingual quantized weights. Watch memory pressure. |
| Piper TTS | 6 | [GitHub](https://github.com/OHF-Voice/piper1-gpl) [Card](https://huggingface.co/rhasspy/piper-voices/blob/main/hi/hi_IN/rohan/medium/MODEL_CARD) | Fast CPU generation. Current engine GPL-3.0. Rohan's model card points to separate IndicTTS terms. Resolve before reuse. |
| Legacy Piper | 3 | [GitHub](https://github.com/rhasspy/piper) | Archived MIT repository explains CREDITS. Pin existing provenance for reproduction only. No grant for arbitrary voices. |
| Kokoro TTS | 7 | [GitHub](https://github.com/hexgrad/kokoro) [Card](https://huggingface.co/hexgrad/Kokoro-82M) | Apache 82M weights are attractive offline. Compare Hindi-English switching, voice continuity and phonemizer obligations. |
| Coqui TTS | 4 | [GitHub](https://github.com/coqui-ai/TTS) [Card](https://huggingface.co/coqui/XTTS-v2) | MPL toolkit and XTTS-v2 CPML are distinct. No blanket commercial clearance. Heavy relative to precomputed clips. |
| Idiap Coqui fork | 5 | [GitHub](https://github.com/idiap/coqui-ai-TTS) | Maintenance alternative for offline experiments. Does not change checkpoint permissions or compute costs. |
| ElevenLabs | 4 | [Reference](https://elevenlabs.io/pricing) | Hosted speech with plan-specific commercial rights and voice permissions. Paid dependency and network exposure need approval. |
| Silero VAD | 8 | [GitHub](https://github.com/snakers4/silero-vad) | Low-cost CPU speech detection. Combine minimum speech duration with echo suppression. Cannot interpret meaning. |
| Web Audio API | 10 | [Reference](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API) [Reference](https://webaudio.github.io/web-audio-api/) | Use the current playback clock for cues and scheduling. Audio unlock and suspended tabs need lifecycle handling. |
| ONNX Runtime | 7 | [GitHub](https://github.com/microsoft/onnxruntime) | Portable CPU or GPU execution for approved VAD and related models. Execution provider support varies by operator. |
| Maya 2 Native | 8 | [GitHub](https://github.com/MayaResearch/maya2-native) [Card](https://huggingface.co/maya-research/maya2-native) | Current generator candidate for offline continuity. Apache weights plus upstream attribution. Existing script assumes CUDA. |
| AudioWorklet | 8 | [Reference](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet) | Useful for streaming sample counts and RMS without render stalls. Avoid model inference on the audio thread. |

## Performance and validation

| Technology | Fit / 10 | Evidence | Reason for this project |
|---|---|---|---|
| Draco | 5 | [GitHub](https://github.com/google/draco) [Reference](https://threejs.org/docs/pages/GLTFLoader.html) | Compress base meshes offline. Decoder overhead and separate morph payloads reduce likely benefit. Compare end-to-end load time. |
| Meshopt | 8 | [GitHub](https://github.com/zeux/meshoptimizer) [Reference](https://threejs.org/docs/pages/GLTFLoader.html) | First compression trial for buffer views and animation. Validate sparse targets, decode time and pose error on real devices. |
| KTX2 | 3 | [GitHub](https://github.com/KhronosGroup/KTX-Software) [Reference](https://threejs.org/docs/pages/KTX2Loader.html) [Reference](https://github.com/KhronosGroup/KTX-Software/blob/main/LICENSE.md) | GPU texture container with mixed tooling notices. Current GLBs have zero textures. Revisit if texture maps are added. |
| Basis Universal | 3 | [GitHub](https://github.com/BinomialLLC/basis_universal) | ETC1S or UASTC encoding adds a transcoder. No benefit for flat material factors or untextured geometry. |
| Level of detail | 6 | [Reference](https://threejs.org/docs/pages/LOD.html) | Reduce distant props first. Facial LOD swaps can disrupt lip and eyelid continuity at this fixed distance. |
| GPU instancing | 7 | [Reference](https://threejs.org/docs/pages/InstancedMesh.html) | Batch repeated static meshes with common materials. Separate animated skins and transparent shapes need other strategies. |
| Web Workers | 8 | [Reference](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API) | Move ASR and inference off the UI thread. Transfer typed arrays, bound queues and discard stale generations. |
| WebAssembly | 7 | [GitHub](https://github.com/WebAssembly/spec) [Reference](https://www.w3.org/TR/wasm-core-2/) | Portable SIMD execution where supported. Measure download and warm-up. Threaded builds may require cross-origin isolation. |
| ONNX Runtime Web | 7 | [GitHub](https://github.com/microsoft/onnxruntime) [Reference](https://onnxruntime.ai/docs/get-started/with-javascript/web.html) | Try WASM first for small VAD. Feature-detect WebGPU and test operator coverage. Keep optional on low-memory phones. |
| glTF Transform | 9 | [GitHub](https://github.com/donmccurdy/glTF-Transform) [Reference](https://gltf-transform.dev/) | Offline inspection, deduplication and compression trials on copies. Compare every skin, morph and animation before adoption. |
| glTF Validator | 10 | [GitHub](https://github.com/KhronosGroup/glTF-Validator) [Reference](https://github.khronos.org/glTF-Validator/) | Run as an export gate. Add visual and numerical pose checks because structurally valid files can still deform badly. |
