# 3D टीचर (`teacher-app`) — संपूर्ण तकनीकी प्रोजेक्ट रिपोर्ट

- **रिपोर्ट दिनांक:** 28 दिसंबर 2026
- **प्रोजेक्ट पथ:** `D:\teacher-app` (Git HEAD: `2ea053a`, `main`)
- **लाइव URL (रिपोर्ट निर्देशों के अनुसार):** `teacher-app-lilac.vercel.app`
- **नियम अनुपालन:** इस रिपोर्ट को बनाने में किसी भी सोर्स/डेटा फ़ाइल में कोई बदलाव नहीं किया गया है। किसी भी API key, पासवर्ड या टोकन का मान शामिल नहीं किया गया है — केवल वेरिएबल नाम लिखे गए हैं। जहाँ कोई बात केवल कोड पढ़कर 100% पक्की नहीं हो सकती, वहाँ **`अनुमान`** लिखा गया है।

---

## 1. प्रोजेक्ट का ढाँचा

### 1.1 पूरा फ़ोल्डर ट्री (`node_modules`, `.next`, `build`, `tools/rhubarb`, `__pycache__`, और व्यक्तिगत MP3/OPUS/lipsync फ़ाइलें छोड़कर)

```text
D:\teacher-app\
├── .gitignore
├── AGENTS.md
├── CREDITS.md
├── GAME_RD_SUMMARY.md
├── GEMINI_DEEP_RESEARCH_BLUEPRINT.md
├── PROMPT.md
├── README.md
├── eslint.config.mjs
├── next-env.d.ts
├── next.config.ts
├── package.json
├── package-lock.json
├── tsconfig.json
├── backend\
│   ├── .env                         (कंटेंट नहीं पढ़ा गया — केवल वेरिएबल नाम कोड से लिए गए)
│   ├── .env.example
│   ├── .gitignore
│   ├── README.md
│   ├── package.json
│   ├── package-lock.json
│   ├── vercel.json
│   ├── api\
│   │   └── index.js
│   ├── src\
│   │   ├── app.js
│   │   ├── server.js
│   │   ├── admin\
│   │   │   ├── adminHtml.js
│   │   │   └── auth.js
│   │   ├── config\
│   │   │   ├── env.js
│   │   │   ├── pgPool.js
│   │   │   └── supabase.js
│   │   ├── routes\
│   │   │   ├── admin.routes.js
│   │   │   ├── audio.routes.js
│   │   │   ├── progress.routes.js
│   │   │   ├── questions.routes.js
│   │   │   ├── stt.routes.js
│   │   │   └── teachers.routes.js
│   │   ├── scripts\
│   │   │   ├── backupPg.js
│   │   │   ├── seedPg.js
│   │   │   ├── seedSupabase.js
│   │   │   └── upsertHardMath.mjs
│   │   ├── services\
│   │   │   └── dataLoader.js
│   │   └── storage\
│   │       └── progressStore.js
│   ├── storage\
│   │   └── progress_db.json
│   └── supabase\
│       └── schema.sql
├── data\
│   ├── dialogues.json               (137.7 KB)
│   ├── hard_questions.json          (26.6 KB — 56 सवाल)
│   ├── maya2_sample_batch.json
│   ├── option_audio_map.json        (male HI)
│   ├── option_audio_map_en.json     (female EN)
│   ├── option_audio_map_en_male.json(male EN)
│   ├── option_audio_map_hi_female.json (female HI)
│   ├── questions.json               (82.7 KB — 220 सवाल)
│   ├── smart_board_manifest.json    (485.9 KB)
│   ├── touch_reactions.json         (6.3 KB)
│   ├── voice_profiles.json          (2.2 KB)
│   ├── teachers\
│   │   ├── danda_sir.json
│   │   ├── gappu_robot.json
│   │   └── meethi_madam.json
│   └── voice_packs\
│       └── registry.json
├── docs\
│   ├── BRUTAL_QA_REPORT.md
│   ├── CLAUDE_PROMPT_BLACKBOARD_AND_MIC.md
│   ├── MASTER_AUDIT_REPORT.md
│   ├── VALIDATION_REPORT_256.md
│   ├── VOICE_ANSWER_MODE_RD.md
│   ├── characters.md
│   └── research\ (PDF/MD/PNG रिसर्च फ़ाइलें)
├── public\
│   ├── audio-sw.js                  (पुराना डुप्लीकेट SW — अब लोड नहीं होता)
│   ├── manifest.json
│   ├── sw.js                        (सक्रिय PWA + Audio Service Worker)
│   ├── icons\
│   │   ├── icon-192.png             (78.0 KB)
│   │   └── icon-512.png             (479.8 KB)
│   ├── models\
│   │   ├── aryabhata.glb            (736,776 B / 0.70 MB)
│   │   ├── danda_sir.glb            (757,476 B / 0.72 MB)
│   │   ├── gappu_robot.glb          (763,192 B / 0.73 MB)
│   │   ├── lab.glb                  (23,304 B / 0.02 MB)
│   │   ├── meethi_madam.glb         (880,096 B / 0.84 MB)
│   │   └── scientist.glb            (795,656 B / 0.76 MB)
│   └── audio\
│       ├── manifest.json            (1,457,921 B / ~1.39 MB, 4,336 keys)
│       ├── *.mp3                    (4,337 फ़ाइलें, कुल 85,884,201 B / ~81.9 MB)
│       ├── opus\*.opus              (3,575 पुरानी फ़ाइलें, कुल 34,877,372 B / ~33.3 MB)
│       └── lipsync\*.json           (522 फ़ाइलें, कुल 777,661 B / ~0.74 MB)
├── src\
│   ├── app\
│   │   ├── globals.css
│   │   ├── icon.png
│   │   ├── layout.tsx
│   │   ├── page.tsx                 (1,035 लाइनें)
│   │   ├── privacy\page.tsx         (66 लाइनें)
│   │   └── api\models\[name]\route.ts (75 लाइनें)
│   ├── character\
│   │   ├── index.ts
│   │   ├── config\profiles.ts
│   │   ├── controller\AnimationOrchestrator.ts
│   │   ├── core\ (assetManager.ts, boneMapper.ts, deviceProfile.ts, intentDetector.ts, materialEnhancer.ts, morphArbiter.ts, proceduralTextures.ts, reducedMotionStore.ts, types.ts)
│   │   └── skills\ (13 skill फ़ाइलें)
│   ├── components\
│   │   ├── BlackboardOverlay.tsx    (128 लाइनें)
│   │   ├── BoardView.tsx            (204 लाइनें)
│   │   ├── LabScene3D.tsx           (1,763 लाइनें)
│   │   ├── OptionArtwork.tsx        (652 लाइनें)
│   │   ├── SceneProps3D.tsx
│   │   ├── SmartLEDBoard3D.tsx
│   │   └── StartScreen.tsx          (697 लाइनें)
│   ├── data\
│   │   ├── optionIconMap.json       (20.9 KB)
│   │   └── optionIcons.json         (251.4 KB — MIT Fluent Emoji SVGs)
│   ├── lib\
│   │   ├── audioEngine.ts           (1,196 लाइनें)
│   │   ├── audioTimeline.ts
│   │   ├── backendClient.ts         (134 लाइनें)
│   │   ├── boardContent.ts          (244 लाइनें)
│   │   ├── countingBoardLayout.ts   (61 लाइनें)
│   │   ├── morphGuard.ts            (51 लाइनें)
│   │   ├── questionDeck.ts          (54 लाइनें)
│   │   ├── useBlink.ts
│   │   ├── useLipSync.ts
│   │   ├── useMicAnswer.ts          (492 लाइनें)
│   │   ├── useQuizStore.ts
│   │   ├── voicePackResolver.ts     (92 लाइनें)
│   │   └── voiceTurn.ts             (208 लाइनें)
│   └── store\
│       └── gameStore.ts             (1,802 लाइनें)
└── tools\ (build, audio generation, merge, audit, और test स्क्रिप्ट्स; .piper_cache में 63.2 MB ONNX मॉडल)
```

### 1.2 मुख्य फ़ाइलों का विवरण (पूरा पाथ, काम, कॉल ग्राफ़)

| पूरा पाथ | काम | किसे बुलाती है (Calls) | कौन इसे बुलाता है (Called by) |
| :--- | :--- | :--- | :--- |
| `D:\teacher-app\src\app\layout.tsx` | Root HTML/fonts (`Plus_Jakarta_Sans`, `Noto_Sans_Devanagari`), PWA metadata, `/sw.js` रजिस्ट्रेशन (`lines 42–48`) | `globals.css`, `navigator.serviceWorker.register('/sw.js')` | Next.js App Router |
| `D:\teacher-app\src\app\page.tsx` | मुख्य एप्लिकेशन शेल: `StartScreen` या गेम स्क्रीन (header, VU meter, question card, 4 options, mic modal, finish overlay) | `StartScreen`, `LabScene3D` (dynamic), `OptionArtwork`, `useGameStore`, `useMicAnswer`, `audioEngine`, `sharedAssetManager`, `backendClient`, `detectDeviceProfile`, `reducedMotionStore` | Next.js route `/` |
| `D:\teacher-app\src\app\privacy\page.tsx` | COPPA/Play Families गोपनीयता नीति पेज | `next/link` | Next.js route `/privacy` |
| `D:\teacher-app\src\app\api\models\[name]\route.ts` | इन-मेमोरी GLB सर्वर रूट (केवल 4 मॉडल allowlisted: `scientist`, `aryabhata`, `danda_sir`, `lab` — `lines 5–10`) | `node:fs`, `node:path`, `NextResponse` | `assetManager.ts:75–78` का fallback URL |
| `D:\teacher-app\src\components\StartScreen.tsx` | चाइल्ड स्टार्ट स्क्रीन (भाषा टॉगल, 1.1s press-and-hold पेरेंट बटन, 5 टीचर, 6 विषय, "खेलो" CTA) और पेरेंट सेटिंग्स स्क्रीन (नाम, स्तर, माइक टॉगल) | `sharedAssetManager.preloadAndParse`, `audioEngine.playClip`, `saveChildName` | `src/app/page.tsx:444–461` |
| `D:\teacher-app\src\components\LabScene3D.tsx` | पूरा Three.js/R3F 3D क्लासरूम, `CharacterGLB`, `CountingBoard3D`, `SmartBoard3D`, `CameraRig`, `Fallback2DTeacherStage`, `ModelErrorBoundary` | `useGameStore`, `audioEngine`, `sharedAssetManager`, `getCharacterProfile`, `detectDeviceProfile`, `countingBoardLayout`, `morphGuard`, `buildBoardForQuestion`, `BoardView`, `SceneProps3D` | `src/app/page.tsx:42–55` (dynamic `ssr: false`) |
| `D:\teacher-app\src\components\BoardView.tsx` | Canvas2D से बना 3D हरा ब्लैकबोर्ड (`1024×832`, `z = -1.465`), `spoils()` एंटी-स्पॉइलर हेल्पर | `optionIcons.json`, `three` (`CanvasTexture`) | `LabScene3D.tsx:1345` (`SmartBoard3D`) |
| `D:\teacher-app\src\components\BlackboardOverlay.tsx` | 2D चॉक टैली ओवरले (Meethi Madam को छोड़कर — `line 11`) | `useGameStore`, `motion/react` | `page.tsx:31` में import है पर **JSX में रेंडर नहीं** (`अनुमान`: डेड/अनयूज़्ड import) |
| `D:\teacher-app\src\components\OptionArtwork.tsx` | ऑप्शन कार्ड्स के SVG आइकॉन (Fluent Emoji Flat JSON + inline SVG fallback) और `getAliveWrongReaction`, `getSemanticOptionTileClass` | `optionIcons.json`, `optionIconMap.json` | `src/app/page.tsx:32` |
| `D:\teacher-app\src\store\gameStore.ts` | पूरा Zustand गेम स्टेट और असिंक्रोनस ऑडियो/क्विज़ टाइमलाइन (`startGame`, `selectOption`, `skipToNext`, `restartRound`, `replayQuestion`, `triggerTouchReaction`) | `audioEngine`, `backendClient`, `questionDeck`, `canvas-confetti`, `data/*.json` | `src/app/page.tsx`, `LabScene3D.tsx`, `BlackboardOverlay.tsx` |
| `D:\teacher-app\src\lib\audioEngine.ts` | Singleton `LabAudioEngine`: manifest लोडिंग, Web Audio API + HTMLAudioElement streaming, Rhubarb/FFT लिप-सिंक, `AudioChannelLock`, cache | `fetchBackendAudioManifest`, `/audio/manifest.json`, `/audio/*.mp3`, `/audio/lipsync/*.json`, `/sw.js` | `gameStore.ts`, `StartScreen.tsx`, `page.tsx`, `LabScene3D.tsx` |
| `D:\teacher-app\src\lib\useMicAnswer.ts` | बच्चों का वैकल्पिक वॉइस आंसर हुक: consent, status probe, `connectMic`, `listenOnce` (Sarvam proxy → Web Speech fallback), VU `AnalyserNode` | `voiceTurn.ts` (`buildVoiceOptions`, `matchAnswer`), `navigator.mediaDevices`, `SpeechRecognition`, `${BACKEND_URL}/api/stt*` | `src/app/page.tsx:341` |
| `D:\teacher-app\src\lib\voiceTurn.ts` | ट्रांसक्रिप्ट नॉर्मलाइज़ेशन, exact + 1-edit fuzzy मैचिंग, Hinglish देवनागरी aliases (`HINGLISH_DEVANAGARI_ALIASES`), `runVoiceTurn` | कोई बाहरी निर्भरता नहीं | `useMicAnswer.ts:4`, ऑडिट स्क्रिप्ट्स |
| `D:\teacher-app\src\lib\boardContent.ts` | सभी 276 सवालों के लिए बिना जवाब लीक किए `before/explain/reveal` बोर्ड डेटा बनाता है | `optionIconMap.json`, `BoardView` types | `LabScene3D.tsx:23, 1339` |
| `D:\teacher-app\src\lib\questionDeck.ts` | CSPRNG shuffle-bag डेक (पूल खत्म होने तक कोई सवाल दोहराता नहीं) | `crypto.getRandomValues` | `gameStore.ts:15, 667, 681` |
| `D:\teacher-app\src\lib\backendClient.ts` | बैकएंड HTTP क्लाइंट (`getBackendBaseUrl`, `saveChildName`, `getAnonymousChildId`, `fetchBackendAudioManifest`, `syncChildProgressToBackend`) | `fetch` | `audioEngine.ts`, `gameStore.ts`, `StartScreen.tsx`, `page.tsx` |
| `D:\teacher-app\src\lib\countingBoardLayout.ts` | 3D चॉक स्टिक्स की विश्व स्थिति (`z = -1.40`) | `TallyState` type | `LabScene3D.tsx:7–12` |
| `D:\teacher-app\src\lib\morphGuard.ts` | चेहरे के रंग/मोर्फ़ क्लैम्पिंग (`WRONG_EXPRESSION_CAP = 0.5`, `VISEME_CAP = 0.9`) | कोई बाहरी निर्भरता नहीं | `LabScene3D.tsx:13` |
| `D:\teacher-app\src\lib\voicePackResolver.ts` | स्ट्रिक्ट वर्ज़नड वॉइस पैक रिज़ॉल्वर (वर्तमान में `gameStore.ts` द्वारा **इस्तेमाल नहीं** हो रहा) | `data/voice_packs/registry.json` | केवल ऑडिट/टेस्ट (UI से नहीं जुड़ा) |
| `D:\teacher-app\src\character\config\profiles.ts` | 5 टीचर्स के `originalModelUrl`, स्किन रंग, बोन/मोर्फ़ मैप, पर्सनैलिटी, कैमरा ऑफ़सेट | `core/types.ts` | `LabScene3D.tsx:17` |
| `D:\teacher-app\src\character\core\assetManager.ts` | `SharedAssetManager`: MeshoptDecoder, RAM buffer cache, persistent `teacher-glb-cache-v2`, deduplication, background preload | `three` `GLTFLoader`, `MeshoptDecoder`, Cache API | `page.tsx`, `StartScreen.tsx`, `LabScene3D.tsx` |
| `D:\teacher-app\src\character\core\deviceProfile.ts` | GPU/RAM/CPU/Save-Data से `low`/`medium`/`high` टियर पहचान | `navigator`, `WEBGL_debug_renderer_info` | `page.tsx:34`, `LabScene3D.tsx:16, 280, 1546` |
| `D:\teacher-app\public\sw.js` | एकीकृत PWA + ऑडियो Service Worker (`teacher-pwa-v4`, `teacher-audio-sw-v6`) | Cache API | `layout.tsx:46`, `audioEngine.ts:201` |
| `D:\teacher-app\public\audio-sw.js` | पुराना ऑडियो-ओनली SW (`teacher-audio-sw-v4`) — कहीं रजिस्टर नहीं है | Cache API | कोई नहीं (अप्रयुक्त) |
| `D:\teacher-app\backend\src\app.js` | मुख्य HTTP राउटर: admin auth, questions, teachers, audio manifest/audit, STT, progress | सभी `routes/*.js`, `admin/*.js`, `dataLoader.js` | `backend/src/server.js`, `backend/api/index.js` |
| `D:\teacher-app\backend\src\routes\stt.routes.js` | स्टेटलेस Sarvam `saaras:v4` STT प्रॉक्सी (मैक्स 1.5 MB मेमोरी बफर, कोई ऑडियो सेव नहीं) | `https://api.sarvam.ai/speech-to-text` | `backend/src/app.js:228–234` |
| `D:\teacher-app\backend\src\routes\audio.routes.js` | `/api/audio/manifest` और डिस्क-वेरिफाइड `/api/audio/audit` | `dataLoader.js`, `node:fs` | `backend/src/app.js:218–226` |
| `D:\teacher-app\backend\src\routes\questions.routes.js` | `/api/questions` (PG → Supabase → local JSON fallback) | `pgPool.js`, `supabase.js`, `dataLoader.js` | `backend/src/app.js:158–161` |
| `D:\teacher-app\backend\src\routes\teachers.routes.js` | `/api/teachers` रोस्टर (स्टेल डिफ़ॉल्ट `Ritvik/Siddhant/Abhay/Nakul` और `has3DModel: id !== "gappu_robot"`) | `dataLoader.js` | `backend/src/app.js:153–156` |
| `D:\teacher-app\backend\src\routes\progress.routes.js` | `GET /api/progress/:childId` और `POST /api/progress` | `progressStore.js` | `backend/src/app.js:236–245` |
| `D:\teacher-app\backend\src\routes\admin.routes.js` | Admin CRUD (सवाल जोड़ें/हटाएँ, वॉइस बदलें, Colab बैच) | `pgPool.js`, `supabase.js`, `progressStore.js`, `dataLoader.js` | `backend/src/app.js:108–140` |
| `D:\teacher-app\backend\src\admin\auth.js` | कुकी-बेस्ड Admin सेशन (`teacher_admin_sid`, इन-मेमोरी `Set`) | `node:crypto`, `env.js` | `backend/src/app.js:73–106` |
| `D:\teacher-app\backend\src\admin\adminHtml.js` | इनलाइन HTML+Tailwind+JS एडमिन कंसोल (39.7 KB) | `/api/admin/*`, `/api/audio/audit` | `backend/src/app.js:99` |
| `D:\teacher-app\backend\src\services\dataLoader.js` | स्टार्टअप पर JSON सवाल, `manifest.json`, `voice_profiles.json`, `teachers/*.json` और `lipsync/` इंडेक्स लोड करता है | `node:fs` | सभी बैकएंड रूट्स |
| `D:\teacher-app\backend\src\storage\progressStore.js` | Supabase `child_progress` या लोकल `progress_db.json` में प्रगति सेव | `supabase.js`, `node:fs` | `progress.routes.js`, `admin.routes.js` |

### 1.3 फ़्रेमवर्क, लाइब्रेरी और वर्ज़न (`package.json` व `backend/package.json`)

**फ्रंटएंड (`D:\teacher-app\package.json`):**
- `next`: `16.5.3` (Turbopack, `cacheComponents: true`, `partialPrefetching: true` — `next.config.ts:6–7`)
- `react` / `react-dom`: `19.3.1`
- `three`: `^0.188.0` (`@types/three`: `^0.188.0`)
- `@react-three/fiber`: `^9.8.2`
- `@react-three/drei`: `^10.7.9`
- `zustand`: `^5.1.1`
- `motion`: `^15.0.3`
- `lucide-react`: `^1.96.0`
- `canvas-confetti`: `^1.9.4`
- `tailwindcss` / `@tailwindcss/turbopack`: `4.3.3`
- `typescript`: `^5`
- `eslint` / `eslint-config-next`: `^10` / `16.5.3`
- `@iconify-json/fluent-emoji-flat`: `^1.2.6` (devDependency)

**बैकएंड (`D:\teacher-app\backend\package.json`):**
- Node engine: `>=20.0.0` (`type: "module"`)
- `@supabase/supabase-js`: `^2.109.0`
- `pg`: `^8.23.1`
- `dotenv`: `^18.0.10`

### 1.4 चलाने, Deploy करने का तरीका और Environment Variables

- **फ्रंटएंड डेव:** `npm run dev` (पोर्ट 3000) | **बिल्ड:** `npm run build` | **प्रोडक्शन स्टार्ट:** `npm run start` | **टेस्ट:** `npm test` (`node tools/run_tests.mjs`) (`package.json:5–11`)
- **बैकएंड डेव:** `cd backend; npm run dev` (`node --watch src/server.js`, पोर्ट 4000) | **स्टार्ट:** `npm start` (`backend/package.json:7–12`)
- **Deploy:** फ्रंटएंड Vercel से `main` ब्रांच पर ऑटो-डिप्लॉय होता है (`अनुमान`: GitHub-Vercel कनेक्शन); बैकएंड में `backend/vercel.json` सभी रूट्स को `/api/index.js` पर rewrite करता है (`backend/vercel.json:1–6`)।
- **कोड में मिले Environment Variable नाम (बिना किसी मान के):**
  - फ्रंटएंड: `NEXT_PUBLIC_BACKEND_URL` (`src/lib/backendClient.ts:11`, `src/lib/useMicAnswer.ts:8`)
  - बैकएंड (`backend/src/config/env.js:10–21`, `stt.routes.js:12`, स्क्रिप्ट्स): `PORT`, `BACKEND_PORT`, `HOST`, `CORS_ORIGIN`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `SUPABASE_DB_PASSWORD`, `ADMIN_USER`, `ADMIN_PASS`, `SARVAM_API_KEY`, `DATA_DIR`, `PUBLIC_DIR`, `STORAGE_FILE`

---

## 2. डेटा और कंट्रोल फ़्लो

### 2.1 "खेलो" दबाने से अगले सवाल तक (क्रमबद्ध Mermaid डायग्राम)

```mermaid
flowchart TD
  A["StartScreen: 'खेलो' बटन क्लिक (StartScreen.tsx:683)"] --> B["page.tsx handlePlay (lines 290-295): localStorage teacher_app_screen_v1='play'"]
  B --> C["gameStore.startGame (lines 840-975)"]
  C --> D["pickRoundQuestions() -> CSPRNG shuffle-bag (questionDeck.ts:23-54)"]
  C --> E["set({ started:true, characterLoaded:false, revealedOptionCount:0, isBusy:true, phase:'asking' })"]
  C --> F["audioEngine.unlockAndStartBgm() (gameStore.ts:878)"]
  C --> G["while !characterLoaded (max 3000ms) + sleep(250) (lines 887-893)"]
  G --> H["await audioEngine.loadManifest() (~1.39 MB JSON) (line 896)"]
  H --> I["await audioEngine.playClip(introId) (line 934)"]
  I --> J["await audioEngine.playClip(qId) (line 953)"]
  J --> K["4 बार loop: highlight + reveal + await playClip(optClip) + sleep(160) (lines 959-970)"]
  K --> L["isBusy=false, revealedOptionCount=4 (line 972)"]
  L --> M{"micEnabled == true?"}
  M -->|हाँ| N["page.tsx:351-376 setTimeout(250) -> mic.listenOnce()"]
  M -->|नहीं| O["बच्चा ऑप्शन टैप करे"]
  N -->|मैच हुआ| P["gameStore.selectOption(value) (line 1301)"]
  O --> P
  P -->|सही जवाब| Q["phase='solved', score/streak अपडेट, confetti, await playClip(happyClip) (line 1419)"]
  Q --> R["await sleep(750) -> ऑटो nextQuestionIdx (lines 1422-1460) (या यूज़र 'अगला' दबाए)"]
  P -->|गलत जवाब| S["phase='explaining', await playClip(angryId), गिनती (यदि math a,b), await playClip(expId), फिर 4 विकल्प दोबारा"]
  S -->|4 बार गलत| T["phase='guide' (केवल सही बटन क्लिक योग्य)"]
  R --> J
```

### 2.2 Game State कहाँ रखी है और कौन बदलता है

- **मुख्य स्टोर:** `useGameStore` (Zustand, `src/store/gameStore.ts:698–1802`) — `started`, `lang`, `characterId`, `category`, `difficulty`, `roundQuestions`, `currentIdx`, `score`, `streak`, `selectedOption`, `lastWrongOption`, `highlightedOptionIdx`, `revealedOptionCount`, `isBusy`, `isExplaining`, `phase` (`"asking" | "explaining" | "guide" | "solved"`), `isFinished`, `tally`, `characterLoaded`, `voiceMuted` आदि।
- **सीधा `setState` अपवाद:** `src/app/page.tsx:281` रीलोड पर `useGameStore.setState({ started: true })` सीधे कॉल करता है (`startGame()` चलाए बिना)।
- **लोकल React State:** `page.tsx` में `lang` (`line 229`), `childName` (`line 259`), `audioStatus` (`line 230`); `StartScreen.tsx` में `parentOpen` (`line 231`), `holdProgress` (`line 245`); `useMicAnswer.ts` में `hasParentConsent`, `micEnabled`, `micState`, `micConn`, `micNotice`, `micLevel`, `lastHeard` (`lines 49–57`)।
- **`localStorage` कुंजियाँ:**
  - `teacher_app_progress_v1` (`gameStore.ts:321, 343, 352`)
  - `teacher_app_deck_v1_<category>_<difficulty>` (`gameStore.ts:658–673`)
  - `teacher_app_diff_v1` (`gameStore.ts:803`, `page.tsx:241, 395`)
  - `teacher_app_char_v1` (`page.tsx:272, 388`)
  - `teacher_app_cat_v1` (`page.tsx:276, 381`)
  - `teacher_app_lang_v1` (`page.tsx:110, 236, 254`)
  - `teacher_app_screen_v1` (`page.tsx:281, 292, 299`, `StartScreen.tsx:236, 242`)
  - `teacher_app_child_name` (`backendClient.ts:21, 27–28`)
  - `teacher_app_anon_child_id` (`backendClient.ts:52–56`)
  - `teacher-app-mic-parent-consent-v1` और `teacher-app-mic-enabled-v1` (`useMicAnswer.ts:6–7`)

---

## 3. माइक और आवाज़ पहचान

- **अनुमति कब और कहाँ माँगी जाती है:**
  1. पेरेंट सेटिंग्स (`StartScreen.tsx:397–413`) में माइक टॉगल ON करने पर पहली बार कस्टम consent modal (`consentOpen`) खुलता है (`useMicAnswer.ts:215–218`)।
  2. हेडर के कार्टून VU पिल (`page.tsx:514–516`) पर टैप करने से `mic.connectMic(lang)` (`useMicAnswer.ts:156–205`) सीधे `navigator.mediaDevices.getUserMedia({ audio: true })` बुलाता है (`line 180`)।
  3. ऑटो-एक्टिवेशन: चारों विकल्प बोल चुकने पर (`page.tsx:351–376`), `setTimeout(250)` से `mic.listenOnce()` अपने-आप कॉल होता है और बैकएंड/ब्राउज़र दोनों पाथ में `getUserMedia` और/या `SpeechRecognition.start()` चलाता है (`useMicAnswer.ts:311, 375, 427`)।
- **SpeechRecognition बनाम सर्वर रिकॉर्डिंग:** दोनों मौजूद हैं (`useMicAnswer.ts:292–431`):
  - **पहले कोशिश:** `GET ${BACKEND_URL}/api/stt/status` (`useMicAnswer.ts:296–305`, timeout `1200ms`)। यहाँ `BACKEND_URL` (`line 8`) डिफ़ॉल्ट रूप से `"http://localhost:4000"` है (जब `NEXT_PUBLIC_BACKEND_URL` न हो)।
  - यदि `configured: true` मिले → `MediaRecorder` से 3.8 सेकंड रिकॉर्ड (`line 336–338`) → `POST ${BACKEND_URL}/api/stt` (`line 342–351`, timeout `4500ms`)। बैकएंड (`backend/src/routes/stt.routes.js:44–56`) इसे **Sarvam AI `saaras:v4`** (`https://api.sarvam.ai/speech-to-text`, `model: "saaras:v4"`, timeout `4500ms`) पर भेजता है।
  - **Fallback (Vercel पर अभी यही चलता है, `अनुमान` — यदि `NEXT_PUBLIC_BACKEND_URL` व `SARVAM_API_KEY` सेट नहीं हैं):** ब्राउज़र का `SpeechRecognition` / `webkitSpeechRecognition` (`useMicAnswer.ts:33–40, 361–428`), `interimResults = true`, `maxAlternatives = 3`, timeout `5500ms` (`line 390`)।
- **भाषा सेटिंग:** `lang === "en" ? "en-IN" : "hi-IN"` (`useMicAnswer.ts:346, 368`, `stt.routes.js:24`).
- **Retry:** `useMicAnswer.ts` में **कोई ऑटो-retry नहीं** है (केवल एक बार `listenOnce` चलता है)। `voiceTurn.ts:75` में `runVoiceTurn` का 2-attempt लूप लिखा है, पर उसे `useMicAnswer.ts` कॉल नहीं करता।
- **"अनुमति बंद है" संदेश किस शर्त पर दिखता और हटता है:**
  1. `useMicAnswer.ts:193–195` (`connectMic`): `getUserMedia` से `NotAllowedError`/`PermissionDeniedError` आने पर `setMicConn("denied")` और `"माइक की अनुमति बंद है — ब्राउज़र/फोन सेटिंग में Microphone Allow करें।"` सेट होता है; `3800ms` बाद साफ़ होता है (`line 201`) — लेकिन पिछला टाइमर कभी `clearTimeout` नहीं होता।
  2. `page.tsx:954–955`: `mic.micState === "denied"` होने पर `"माइक की अनुमति बंद है — बटन दबाकर चुनें।"` दिखता है; `useMicAnswer.ts:438` में `2200ms` बाद `micState` वापस `"idle"` होता है।
  3. **बड़ा बग:** `listenOnce()` सफल होने पर भी कभी `setMicConn("connected")` **नहीं** बुलाता, और `connectMic()` सफल होने पर भी `micState` को `"denied"` से `"idle"` पर रीसेट **नहीं** करता (`useMicAnswer.ts:182–184`)। iOS Safari पर `navigator.permissions.query({ name: "microphone" })` थ्रो करता है (`lines 129–140`), जिससे लोड पर ही `micConn = "disconnected"` हो जाता है।
- **आवाज़ कहाँ भेजी या सेव होती है:** डिस्क, DB या लॉग में कहीं सेव नहीं होती (`stt.routes.js:5–6, 28–37`, अधिकतम 1.5 MB मेमोरी बफर)। केवल `configured: true` होने पर Sarvam AI के API पर भेजी जाती है; Web Speech API पाथ में ब्राउज़र वेंडर के सर्वर (जैसे Chrome/Apple) पर जाती है (`अनुमान`: ब्राउज़र की डिफ़ॉल्ट STT सेवा)।

---

## 4. टीचर की आवाज़

- **ऑडियो कहाँ से आता है:** 100% **पहले से बनी हुई MP3 फ़ाइलों** (`public/audio/*.mp3`, `ASSET_VERSION = "12"`) से। कोई लाइव सर्वर TTS या ब्राउज़र `speechSynthesis` इस्तेमाल नहीं होता (`audioEngine.ts:232–238`)। `public/audio/opus/` में `3,575` पुरानी `.opus` फ़ाइलें (`~33.3 MB`) पड़ी हैं पर `resolveUrl()` (`audioEngine.ts:232–238`) अब हमेशा `.mp3` ही लौटाता है।
- **कैसे पता चलता है आवाज़ खत्म या फेल हुई:**
  - **Streaming (`playStreamClip`, `audioEngine.ts:724–952`):** `ended` (`line 890`), `error` (`line 891`), `loadeddata`/`canplay`/`playing`/`waiting`/`stalled` इवेंट्स, `STALL_TIMEOUT_MS = 7500ms` (`line 186`), `MAX_RETRIES = 2` (`line 187`), और safety timer `Math.max(2500, fallbackMs + 4500)` (`lines 910–913`)।
  - **Buffer (`playBufferClip`, `audioEngine.ts:627–722`):** केवल `count_*` के लिए (`line 974`), `src.onended` और safety timer (`duration + 900ms`, `line 710–713`)।
  - **त्रुटि होने पर यूज़र को दिखने वाला संदेश:** `audioEngine.ts:851, 868, 947` `setStatus("error", 0, "सुनने के लिए सुनो बटन दबाएँ")` सेट करता है, **लेकिन `src/app/page.tsx:230, 266` का `audioStatus` स्टेट JSX में कहीं रेंडर नहीं होता!**
- **अभी बाकी/टूटे/मिसमैच ऑडियो की सटीक सूची (डिस्क व `manifest.json` जाँच से):**
  - `public/audio/manifest.json` में कुल `4,336` keys; **0** keys का MP3 डिस्क पर मिसिंग है।
  - **डिस्क पर 1 orphan MP3** (manifest में नहीं): `kids_laugh.mp3`.
  - **कोड में रेफ़रेंस किए गए पर `manifest.json` में MISSING `9` क्लिप्स (सब `gappu_robot` के):**
    1. `gappu_welcome_1` (`gameStore.ts:433`, `page.tsx:320`)
    2. `en_gappu_robot_welcome` (`gameStore.ts:428`)
    3. `en_gappu_robot_streak` (`gameStore.ts:1354`)
    4. `en_gappu_robot_ok_1` (`gameStore.ts:1355`)
    5. `en_gappu_robot_ok_2` (`gameStore.ts:1355`)
    6. `en_gappu_robot_ok_3` (`gameStore.ts:1355`)
    7. `en_gappu_robot_no_1` (`gameStore.ts:1577`)
    8. `en_gappu_robot_no_2` (`gameStore.ts:1577`)
    9. `en_gappu_robot_no_3` (`gameStore.ts:1577`)
  - **Single-Source Voice (`Satvik`/`Ahana`) से अलग 12 पुरानी `name_*` क्लिप्स:** `name_sunny_*` (6) और `name_victor_*` (6) अभी `Ritvik`/`Siddhant`/`Abhay` में हैं (`manifest.json`).
  - **Lipsync JSON बाकी:** `522` फ़ाइलें मौजूद हैं; गैर-`opt_` वाले **`3,280` keys** (जिनमें सभी 10 नए `pick_*` शामिल हैं) की `lipsync/*.json` फ़ाइल नहीं है — इसलिए हर क्लिक पर 404 लॉग होता है (`audioEngine.ts:971`).

---

## 5. लोडिंग और टीचर चुनना

- **3D मॉडल और ऑडियो कब लोड होते हैं, साइज़ और cache:**
  - **GLB साइज़ (`public/models/`):** `meethi_madam.glb` `880 KB`, `scientist.glb` `796 KB`, `gappu_robot.glb` `763 KB`, `danda_sir.glb` `757 KB`, `aryabhata.glb` `737 KB`, `lab.glb` `23 KB`। कुल ~`3.96 MB`।
  - **StartScreen पर prefetch (`page.tsx:303–336`):** 80ms बाद सक्रिय टीचर GLB प्री-पार्स होता है; Save-Data न होने पर `LabScene3D` चंक और केवल एक `introId` प्रीफ़ेच होता है। (टैप पर `StartScreen.tsx:274` भी `preloadAndParse` चलाता है।)
  - **Cache:** GLB → Cache API `teacher-glb-cache-v2` (`assetManager.ts:5`) + HTTP `public, max-age=31536000, immutable` (`next.config.ts:18–26`)। ऑडियो → Service Worker `teacher-audio-sw-v6` (`sw.js:6`) + Cache API `teacher-audio-cache-v4` (`audioEngine.ts:55`) + HTTP `immutable` (`next.config.ts:48–60`)। `manifest.json` (`1.39 MB`) हर नए सेशन में `cache: "no-cache"` से लोड होता है (`audioEngine.ts:300–302`)।
  - **वर्ज़न स्ट्रिंग असंगति (डुप्लीकेट डाउनलोड जोखिम):** `LabScene3D.tsx:280–288` बैकग्राउंड प्रीलोड में `/models/gappu_robot.glb?v=2` और बाकी को `?v=5` से लोड करता है, जबकि `profiles.ts:151` `gappu_robot.glb?v=4` और `page.tsx:310–316` / `StartScreen.tsx:27–63` बिना `?v=5` के URL उपयोग करते हैं।
- **चुना हुआ टीचर कैसे सेव होकर गेम तक पहुँचता है:**
  - `StartScreen` टैप → `handleTeacherTap` (`StartScreen.tsx:271–277`) → `page.tsx:handleSelectTeacher` (`lines 386–390`) → `useGameStore.setCharacterId` (`gameStore.ts:761–764`) `characterId` सेट करता है और `teacher_app_progress_v1` में लिखता है + `page.tsx:388` अलग से `teacher_app_char_v1` में लिखता है।
  - रीलोड पर `page.tsx:269–289` पहले `hydrateFromStorage()` (`teacher_app_progress_v1`) और फिर `teacher_app_char_v1` पढ़ता है (दूसरा वाला पहले को overwrite कर सकता है)।
  - `LabScene3D.tsx:1543–1548` `getCharacterProfile(characterId)` से `modelUrl` निकालता है और `<CharacterGLB key={modelUrl} ... />` (`line 1738`) माउंट करता है।

---

## 6. कंटेंट

### 6.1 सवाल कहाँ रखे हैं और विषय × उम्र गिनती (`questions.json`: 220 + `hard_questions.json`: 56 = **276 कुल**)

| विषय | आसान (3–5 साल) | मध्यम (6–8 साल) | कठिन (8–10 साल, `hard_questions.json`) | कुल |
| :--- | :---: | :---: | :---: | :---: |
| `math` | 22 | 28 | 20 | **70** |
| `english` | 32 | 18 | 10 | **60** |
| `hindi` | 35 | 15 | 8 | **58** |
| `science` | 15 | 35 | 12 | **62** |
| `colors` | 10 | 10 | 6 | **26** |
| **कुल** | **114** | **106** | **56** | **276** |

### 6.2 गलत, दोहराए गए या जवाब बता देने वाले सवाल

- **गलत गणित/स्ट्रक्चर:** कोई भी सवाल 4 विकल्प, यूनिक ऑप्शन, सही उत्तर उपस्थिति, या जोड़/घटाव/गुणा/भाग की जाँच में फेल नहीं हुआ (**0**).
- **दोहराए गए सवाल (`data/questions.json`):**
  1. `id: 1` (`line 3`) और `id: 91` (`line 1803`): `"2 + 2 = ?"`
  2. `id: 5` (`line 87`) और `id: 94` (`line 1866`): `"5 + 5 = ?"`
  3. `id: 9` (`line 171`) और `id: 92` (`line 1824`): `"3 + 3 = ?"`
  4. `id: 10` (`line 192`) और `id: 95` (`line 1887`): `"4 + 3 = ?"`
  5. `id: 12` (`line 234`) और `id: 93` (`line 1845`): `"4 + 4 = ?"`
  6. `id: 201`–`210` (`lines 3903–4083`): सभी में समान टेक्स्ट `"यह कौन सा रंग है?"` / `"Which color is this?"` (पर `colorSwatch` अलग-अलग है — सही व्यवहार)।
- **जवाब बता देने वाले सवाल (Prompt/Icon Spoilers):**
  1. **`Baby of Cow?` (`data/questions.json:2421`, `id: 123`):** `options: ["Calf","Cub","Kitten","Puppy"]`, `answer: "Calf"` — `src/data/optionIconMap.json:202–206` में `calf → "cow-face"`, `kitten → "cat-face"`, `puppy → "dog-face"`, `cub → "lion"`, `duckling → "duck"` मैप है! यानी **"Baby of Cow"**, **"Baby of Cat" (`id: 121`)**, और **"Baby of Dog" (`id: 122`)** तीनों में वयस्क जानवर का चेहरा ही सही विकल्प के ऊपर छपा है, जिससे सीधे जवाब पता चल जाता है।
  2. **`id: 124` (`data/questions.json:2440`):** `"Which bird flies?"` — उत्तर `"Bird"` प्रश्न में ही लिखा है!
  3. **`id: 211` (`line 4103`):** `"लाल टमाटर का रंग चुनें!"` / `"Pick the color of a red tomato!"` — उत्तर `लाल / Red` प्रश्न में ही लिखा है!
  4. **`id: 213` (`line 4143`):** `"हरी घास का रंग चुनें!"` / `"Pick the color of green grass!"` — उत्तर `हरा / Green` प्रश्न में ही लिखा है!
  5. **`id: 215` (`line 4183`):** `"सफ़ेद खरगोश का रंग चुनें!"` / `"Pick the color of a white rabbit!"` — उत्तर `सफ़ेद / White` प्रश्न में ही लिखा है!
  6. **`id: 216` (`line 4203`):** `"Pick the color of an orange!"` — अंग्रेजी प्रश्न में `"orange"` शब्द सीधे उत्तर है (हालांकि हिंदी में `"संतरे"` ठीक है)।
  *(नोट: `id: 8007` `"सुबह की धूप से हमें कौन सा विटामिन मिलता है?"` में उत्तर `"Vitamin D"` है — यह लीक नहीं है, केवल substring जाँच का false positive था।)*

---

## 7. स्क्रीन रिकॉर्डिंग की 6 दिक्कतों का मूल कारण व सुधार

### दिक्कत 1 (1:40): "माइक की अनुमति बंद है" पॉप-अप (1:41) से पहले आया और Allow के बाद भी रहा
- **मूल कारण:**
  - `src/lib/useMicAnswer.ts:375` व `427`: `listenOnce()` बिना यूज़र जेस्चर (`page.tsx:365` के `setTimeout(250)`) के **`SpeechRecognition.start()`** और **`getUserMedia()`** दोनों एक साथ चलाता है; एक की रेस/देरी से `onerror: "not-allowed"` पहले फायर होकर `micState = "denied"` (`useMicAnswer.ts:436`) सेट कर देता है → `page.tsx:955` तुरंत `"माइक की अनुमति बंद है — बटन दबाकर चुनें।"` दिखाता है, जबकि `getUserMedia` का OS पॉप-अप 1:41 पर आता है।
  - `useMicAnswer.ts:182–184` (`connectMic`): Allow मिलने पर `micState` को `"denied"` से `"idle"` पर रीसेट नहीं करता; और `line 201` का `3800ms` टाइमर पहले वाले को कैंसल नहीं करता।
  - `useMicAnswer.ts:311–385` (`listenOnce`): सफल होने पर `setMicConn("connected")` नहीं बुलाता।
  - `useMicAnswer.ts:129–140`: iOS Safari पर `permissions.query({ name: "microphone" })` अनुपलब्ध होने से लोड पर ही `micConn = "disconnected"` दिखता है।
- **सुधार:** केवल यूज़र टैप पर या पहले एकल `getUserMedia()` पूरा होने के **बाद** ही `rec.start()` चलाएँ; `connectMic` के सफल होने पर `setMicState("idle")` व पिछला notice timer clear करें; `listenOnce` में स्ट्रीम मिलने पर `setMicConn("connected")` सेट करें।
- **जोखिम:** कम। **मेहनत:** मध्यम।
- **जाँचने का तरीका:** Android Chrome व iOS Safari पर पहली बार साइट डेटा क्लियर करके माइक Allow करें — पॉप-अप से पहले कोई error न आए और Allow के तुरंत बाद हरा पल्सिंग VU मीटर दिखे।

### दिक्कत 2 (1:02–1:26): आवाज़ नहीं आई; गेम शुरू होने के बाद टीचर परिचय पर अटका रहा
- **मूल कारण:**
  - `gameStore.ts:878–896`: `unlockAndStartBgm()` यूज़र टैप में चलता है पर उसके बाद `while (!characterLoaded)` (max `3s`) + `sleep(250)` + `loadManifest()` (`1.39 MB`) इंतज़ार के बाद ही `audio.play()` कॉल होता है; **साथ ही `audioEngine.ts:376–402` (`ensureVoiceElement`) क्लिक के भीतर साइलेंट `play()/pause()` प्राइमिंग नहीं करता।** मोबाइल पर `NotAllowedError` (`audioEngine.ts:943–948`) से ऑडियो ब्लॉक हो जाता है या `createMediaElementSource` के पीछे `AudioContext` `suspended` रह जाता है (`अनुमान`: iOS/Android ऑडियो सत्र)।
  - `audioEngine.ts:186–187` (`STALL_TIMEOUT_MS = 7500`, `MAX_RETRIES = 2`): अटकने पर 3 प्रयास × 7.5s + backoff ≈ **`23.5 सेकंड`** (= रिकॉर्डिंग का `1:02–1:26` अंतराल!) तक परिचय पर रुका रहता है।
  - `audioEngine.ts:851, 868, 947` का error संदेश `page.tsx` में रेंडर ही नहीं होता (`audioStatus` अप्रयुक्त)।
  - `gappu_robot` के लिए `gappu_welcome_1` और `en_gappu_robot_welcome` `manifest.json` में हैं ही नहीं (`audioEngine.ts:966`)।
- **सुधार:** (1) `unlockAndStartBgm()` में यूज़र टैप के अंदर ही `voiceAudio` को साइलेंट डेटा URI से `play()/pause()` करें; (2) `STALL_TIMEOUT_MS` घटाकर `3000ms` व `MAX_RETRIES = 1` करें; (3) `gappu_welcome_1` / `en_gappu_robot_welcome` या तो जनरेट करें या मौजूदा `pick_gappu_robot_hi/en` से मैप करें; (4) `audioStatus.status === "error"` पर स्क्रीन पर स्पष्ट "सुनने के लिए टैप करें" बटन दिखाएँ; (5) `manifest.json` को हल्का/स्लाइस्ड करें।
- **जोखिम:** मध्यम (मोबाइल autoplay नियमों से जुड़ा)। **मेहनत:** मध्यम।
- **जाँचने का तरीका:** धीमे 3G थ्रॉटलिंग + iOS Safari/Android Chrome पर कोल्ड लोड में "खेलो" दबाकर देखें कि ≤3s में आवाज़ शुरू हो और फेल होने पर भी 4s में UI अनब्लॉक हो।

### दिक्कत 3 (0:38): "गप्पू रोबोट" चुना दिखा, पर आर्यभट्ट जी लोड हुए
- **मूल कारण:** वर्तमान कोड (`2ea053a`) में `gappu_robot` → `aryabhata` का कोई सीधा मैपिंग बग **नहीं मिला** (`gappu_robot.glb` में रोबोट के `antenna_ball`/`cheek_led_L` मेश मौजूद हैं)। सबसे संभावित कारण (`अनुमान`):
  1. `page.tsx:269–289` में दो अलग-अलग `localStorage` कुंजियाँ (`teacher_app_progress_v1.characterId` बनाम `teacher_app_char_v1`) आपस में ओवरराइट हो सकती हैं।
  2. `LabScene3D.tsx:283–286` के `preloadOthers` में `/models/gappu_robot.glb?v=2` और `profiles.ts:151` में `?v=4` की असंगति है।
  3. यदि लाइव Vercel बिल्ड उस समय पुराने कमिट या कैश पर था (`अनुमान`), जहाँ `has3DModel: id !== "gappu_robot"` (`backend/src/routes/teachers.routes.js:66`) की तरह मॉडल अनुपलब्ध था, तो गलत टीचर/स्टेट दिख सकता है।
- **सुधार:** Single `localStorage` कुंजी (`teacher_app_char_v1`) रखें; सभी जगह `gappu_robot.glb` व बाकी मॉडलों का वर्ज़न URL `profiles.ts` से ही पढ़ें; `src/app/api/models/[name]/route.ts:5–10` में `meethi_madam.glb` व `gappu_robot.glb` जोड़ें; `teachers.routes.js:66` ठीक करें।
- **जोखिम:** कम। **मेहनत:** कम।
- **जाँचने का तरीका:** StartScreen पर पहले आर्यभट्ट फिर गप्पू रोबोट चुनें → रीलोड करें → "खेलो" दबाएँ → 3D सीन में रोबोट ही आए (`antenna_ball` + नीली वर्कशॉप)।

### दिक्कत 4: परिचय, सवाल और विकल्प बोलने में करीब 18 सेकंड लगे
- **मूल कारण (मापी गई वास्तविक औसत अवधि):**
  - `startGame()` में 3D मॉडल इंतज़ार (max `3.0s`) + `sleep(250)` (`gameStore.ts:887–893`) + `1.39 MB` manifest लोड + परिचय (`3.04–5.84s`) + सवाल (`2.17–3.02s`) + 4 विकल्प (`2.84–4.12s`) + 4 × `sleep(160)` (`0.64s`, `gameStore.ts:965`) = कुल **`~13–19 सेकंड`**!
  - और अगर माइक चालू है तो `useMicAnswer.ts:297` `http://localhost:4000/api/stt/status` पर अतिरिक्त `1.2s` timeout लगाता है।
- **सुधार:** `StartScreen` पर पहले से टीचर चुनने पर `pick_*` बज चुका है, इसलिए गेम शुरू होते ही 5s का लंबा परिचय छोड़कर केवल 1–1.5s का शॉर्ट `"चलो खेलें!"` या सीधे सवाल चलाएँ; `sleep(250)` व विकल्पों के बीच `sleep(160)` को `60–80ms` करें; पहले सवाल में विकल्प **तुरंत टैप करने योग्य** रखें (पढ़े जाने के दौरान ब्लॉक न करें — `gameStore.ts:958` `isBusy: true` हटाएँ); `useMicAnswer.ts:8` में प्रोडक्शन के लिए `getBackendBaseUrl()` इस्तेमाल करें।
- **जोखिम:** कम। **मेहनत:** कम।
- **जाँचने का तरीका:** `performance.now()` से "खेलो" क्लिक से पहले सवाल/विकल्प टैप योग्य होने तक का समय मापें (लक्ष्य: `< 4–5 सेकंड`)।

### दिक्कत 5: "Baby of Cow" में सही विकल्प की तस्वीर से जवाब पता चल जाता है
- **मूल कारण:** `data/questions.json:2421` (`id: 123`) में विकल्प `["Calf","Cub","Kitten","Puppy"]` हैं, और `src/data/optionIconMap.json:202–206` में `calf` को `"cow-face"`, `kitten` को `"cat-face"`, `puppy` को `"dog-face"`, `cub` को `"lion"` से मैप किया गया है (`OptionArtwork.tsx:161–171`)। इसलिए बच्चे को बिना उत्तर जाने ही गाय का चेहरा दिखकर जवाब पता चल जाता है। (यही दिक्कत `id: 121` और `id: 122` में भी है।)
- **सुधार:** ऐसे प्रश्न (`"Baby of ..."`) जिनमें वयस्क जानवर का नाम प्रश्न में है और विकल्प में भी वही जानवर का आइकॉन बन रहा है, उन पर **विकल्प आइकॉन छुपाकर केवल टेक्स्ट कार्ड** दिखाएँ (या एक समान तटस्थ स्टार/पंजा आइकॉन दें)। इसी के साथ `id: 124, 211, 213, 215, 216` के टेक्स्ट स्पॉइलर भी सुधारें।
- **जोखिम:** कम। **मेहनत:** कम।
- **जाँचने का तरीका:** `id: 121, 122, 123` खोलकर देखें कि सभी 4 विकल्पों से कोई भी तस्वीर उत्तर न बताए, और `tools/audit_option_artwork.mjs` में नई स्पॉइलर जाँच जोड़ें।

### दिक्कत 6: सही जवाब के बाद "अगला" दबाना पड़ता है
- **मूल कारण:** `gameStore.ts:1388–1460` में ऑटो-एडवांस **लिखा हुआ है**, लेकिन वह `await audioEngine.playClip(clipId)` (`line 1419`) + `await sleep(750)` (`line 1422`) के पूरा होने का इंतज़ार करता है। जब मोबाइल पर हैप्पी क्लिप अटकती या फेल होती है (या `audioStatus` error में चला जाता है), तब तक `phase === "solved"` रहने से `"अगला"` बटन स्क्रीन पर रुका दिखता है (`page.tsx:770–778`) और बच्चे को मैन्युअल क्लिक करना पड़ता है।
- **सुधार:** `playClip(happyClip)` को max **`2.5s` cap** के साथ चलाएँ (या parallel में `setTimeout(1800)` पर सुरक्षित रूप से अगले सवाल पर बढ़ाएँ), और `phase === "solved"` के साथ `skipToNext()` के अलावा fallback auto-advance टाइमर रखें जो ऑडियो अटकने पर भी आगे बढ़ जाए।
- **जोखिम:** कम। **मेहनत:** कम।
- **जाँचने का तरीका:** सही जवाब टैप करके बिना किसी क्लिक के देखें कि 1.5–2.5s में अगला सवाल आ जाए (ऑफ़लाइन/धीमे नेटवर्क पर भी)।

---

## 8. लॉन्च से पहले की जाँच और प्राथमिकता सूची

### 8.1 बाकी Bugs और सुरक्षा कमियाँ
1. **प्राइवेसी नीति बनाम वास्तविक कोड विरोधाभास (गंभीर):** `src/app/privacy/page.tsx:31–41` कहता है कि *"हम नाम नहीं लेते और डेटा डिवाइस से बाहर नहीं जाता"*, जबकि `src/lib/backendClient.ts:24–45, 47–59` और `gameStore.ts:1332` बच्चे का सेव किया नाम `childId` व `sticker` के रूप में बैकएंड `/api/progress` पर भेजते हैं (जब `NEXT_PUBLIC_BACKEND_URL` सेट हो)।
2. **`useMicAnswer.ts:8` हार्डकोडेड `http://localhost:4000`:** हर प्रोडक्शन यूज़र का मोबाइल `/api/stt/status` पर `localhost:4000` हिट करके `1.2s` बर्बाद करता है।
3. **`audioEngine.ts:299`:** `fetchBackendAudioManifest("meethi_madam", "hi")` हार्डकोडेड है (अन्य टीचर/EN का ध्यान नहीं)।
4. **रीलोड पर अधूरा स्टार्ट (`page.tsx:281`):** `teacher_app_screen_v1 === "play"` होने पर `useGameStore.setState({ started: true })` बिना `startGame()` चलाए सेट हो जाता है।
5. **बैकएंड सुरक्षा:**
   - `backend/src/admin/auth.js:5`: इन-मेमोरी `Set` सेशन (Vercel serverless पर रीस्टार्ट/मल्टी-इंस्टेंस में टूट जाता है)।
   - `backend/src/admin/auth.js:24–25`: पासवर्ड तुलना `crypto.timingSafeEqual` के बजाय `===` से; कुकी में `Secure` फ़्लैग नहीं (`line 31`).
   - `backend/src/admin/adminHtml.js:330–570`: कई जगह `innerHTML` में डायनामिक डेटा (XSS जोखिम यदि अनट्रस्टेड सवाल/नाम DB में आएँ)।
   - `backend/src/app.js:50` व `env.js:12`: `CORS_ORIGIN` डिफ़ॉल्ट `"*"`; कोई rate limiting या CSP/`X-Frame-Options` हेडर नहीं।
6. **डिप्लॉयमेंट व रिपो वज़न:** `public/audio/opus/` में `33.3 MB` अप्रयुक्त फ़ाइलें और `public/audio-sw.js` पुराना SW। `public/audio/manifest.json` `1.39 MB` बिना स्लाइसिंग के हर लोड पर जाता है।
7. **निजी नाम वाले ऑडियो:** `public/audio/name_sunny_*` व `name_victor_*` (12 फ़ाइलें, पुराने `Ritvik/Siddhant/Abhay` स्वर)।
8. **असंकलित/स्टेल मेटाडेटा:** `backend/src/routes/teachers.routes.js:16–39, 66` और `src/app/api/models/[name]/route.ts:5–10` और `data/voice_packs/registry.json` (`status: "queued"` जबकि ऑडियो बन चुका है)।

### 8.2 बच्चों की प्राइवेसी और माता-पिता की सहमति
- **सकारात्मक:** माइक डिफ़ॉल्ट रूप से OFF है (`useMicAnswer.ts:50`), पेरेंट सेटिंग्स `1.1s` press-and-hold के पीछे है (`StartScreen.tsx:254–266`), कस्टम consent modal है, कोई विज्ञापन/ट्रैकिंग SDK नहीं, और `stt.routes.js` कोई ऑडियो सेव नहीं करता।
- **कमियाँ:** `/privacy` पेज में माइक/वॉइस मोड/Sarvam AI/Web Speech का कोई उल्लेख नहीं है; बच्चे का नाम बैकएंड पर भेजने वाली बात `/privacy` से मेल नहीं खाती; पेरेंट गेट कीबोर्ड Enter/Space से बिना hold खुल जाता है (`StartScreen.tsx:506`)।

### 8.3 iPhone (Safari, Chrome) और Android Chrome पर क्या जाँचा गया है
- **कोड में मिले सुरक्षा उपाय:** `playsinline` (`audioEngine.ts:395`), `navigator.audioSession.type` स्विच (`useMicAnswer.ts:285, 444`), `webkitSpeechRecognition` fallback (`useMicAnswer.ts:38`), `permissions.query` का try/catch (`useMicAnswer.ts:137`), `viewportFit: "cover"` व `safe-area-inset-*` (`layout.tsx:20`, `StartScreen.tsx:464–467`)।
- **वास्तविक डिवाइस टेस्ट स्थिति (`अनुमान`):** रिपो में किसी iPhone Safari / iPhone Chrome / Android Chrome के वास्तविक डिवाइस टेस्ट लॉग मौजूद नहीं हैं (`अनुमान`: केवल डेस्कटॉप/DevTools रिस्पॉन्सिव प्रीव्यू और यूज़र की 28 दिसंबर की मोबाइल स्क्रीन रिकॉर्डिंग)।

### 8.4 Error Logging
- **स्थिति:** **कोई सेंट्रलाइज़्ड error logging (जैसे Sentry/LogRocket/Vercel Analytics error capture) नहीं है।** पूरे `src/` में केवल **4** `console.warn` कॉल हैं (`voicePackResolver.ts:91`, `gameStore.ts:385, 398, 1289`) और बैकएंड `app.js:249` सीधे `err?.message` JSON में लौटाता है। `audioEngine.ts:246` केवल `window.__AUDIO_ENGINE_METRICS__` पर लोकल मेट्रिक्स रखता है।

### 8.5 प्राथमिकता वाली सुधार सूची (पहले क्या ठीक हो)

| प्राथमिकता | काम | प्रभावित फ़ाइलें | कारण |
| :---: | :--- | :--- | :--- |
| **P0 (तुरंत)** | मोबाइल ऑडियो autoplay प्राइमिंग + `STALL_TIMEOUT_MS` घटाना (`3s`, 1 retry) + `audioStatus.error` UI दिखाना | `audioEngine.ts`, `page.tsx`, `gameStore.ts` | दिक्कत #2 (24s सन्नाटा व अटकना) और #6 (अगला अटकना) सीधे हल |
| **P0 (तुरंत)** | `listenOnce` व `connectMic` रेस फिक्स, `setMicConn("connected")` सिंक, और `localhost:4000` को `getBackendBaseUrl()` से बदलना | `useMicAnswer.ts`, `page.tsx` | दिक्कत #1 ("अनुमति बंद है" पॉप-अप से पहले व बाद में) हल + हर कॉल पर `1.2s` बचत |
| **P1 (जल्द)** | `gappu_robot` के 9 मिसिंग क्लिप्स + `localStorage` एकल कुंजी + GLB URL वर्ज़न एकीकरण | `gameStore.ts`, `page.tsx`, `LabScene3D.tsx`, `teachers.routes.js`, `api/models/[name]/route.ts` | दिक्कत #3 और Gappu के खाली ऑडियो खत्म |
| **P1 (जल्द)** | `"खेलो"` से पहला सवाल `< 5s` करना (छोटा परिचय, विकल्पों पर अनब्लॉकिंग) + सही जवाब पर 2s max-cap ऑटो-एडवांस | `gameStore.ts`, `StartScreen.tsx` | दिक्कत #4 और #6 में बच्चों का अनुभव तुरंत स्मूथ |
| **P1 (जल्द)** | स्पॉइलर कंटेंट सुधार (`id: 121–124, 211, 213, 215, 216`) और डुप्लीकेट गणित प्रश्न (`id: 91–95`) हटाना | `data/questions.json`, `src/components/OptionArtwork.tsx` | दिक्कत #5 हल, क्विज़ निष्पक्ष बने |
| **P1 (जल्द)** | `/privacy` पेज को कोड से मिलाना (बच्चे का नाम बैकएंड भेजना बंद करें या स्पष्ट करें + माइक/STT सेक्शन जोड़ें) | `src/app/privacy/page.tsx`, `src/lib/backendClient.ts` | COPPA / DPDP / Play Families अनुपालन |
| **P2 (लॉन्च के बाद/साथ)** | `public/audio/opus/` (33.3 MB) और `public/audio-sw.js` हटाना; `manifest.json` स्लाइस करना; निजी `name_sunny_*`/`name_victor_*` क्लिप्स साफ़ करना; `admin` XSS/auth/CORS सख़्ती + बेसिक error logging | `public/`, `backend/src/admin/*`, `backend/src/app.js`, `audioEngine.ts` | सुरक्षा, तेज़ डिप्लॉय, और प्रोडक्शन निगरानी |
