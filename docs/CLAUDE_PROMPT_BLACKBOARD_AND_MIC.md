# Claude Prompt — 3D Blackboard Visuals + Asset Sourcing & Kids' Mic Voice Mode

Copy everything inside the fenced block below and paste it straight into Claude.

```text
We are building a React Three Fiber (Next.js + Three.js) kids' educational PWA/Android TWA app (Hindi + English, 5 3D teachers, 276 questions: 220 easy + 56 hard).
Please answer TWO focused parts with concrete, production-ready specs (no fluff, no unrelated app redesign):

========================================================
PART 1 — GREEN 3D BLACKBOARD LAYOUT + SVG/ICON SOURCING
========================================================

Focus strictly on the single 3D green classroom blackboard behind the teacher:
- Green board surface: ~3.18 × 1.40 units at z = -1.475 (3D props/sticks sit at z = -1.40).
- Teacher stands on the LEFT side (x ≈ -0.84) and points rightward with a pointer stick.
- Safe uncovered area: x ∈ [-0.14, +1.28], y ∈ [1.20, 2.35].
- Must be lightweight, deterministic (no runtime AI generation), offline-PWA-friendly, and crisp on low-end Android phones.
- Working baseline (already looks great): Math easy "4 + 2 = ?" draws 4 yellow 3D tally sticks (numbered 1–4) on row A, "+ " and 2 blue sticks (5–6) on row B, and a green "=6" badge on the right when revealed.

Current gap:
- For non-math questions, the blackboard stays empty or shows nothing contextual.
- Many Hindi/English/Science options fall back to plain letter circles (e.g., "स" for सपेरा, "ट" for टीचर, "ड" for डॉक्टर, "क" for किसान) because we don't have SVGs for every noun yet.
- If a question mentions sky/clouds/duck/lotus/rainbow/planet, we want clean matching visuals on the blackboard (NEVER spoiling the answer before the child picks!).

Real question examples from our 276-question bank:
1. Math — Easy (50, addition only):
   - "2 + 2 = ?" (opts: 3, 4, 5, 6 | ans: 4)
   - "3 + 1 = ?" (opts: 2, 4, 5, 3 | ans: 4)
2. Math — Hard (20, +, -, ×, ÷):
   - "6 × 4 = ?" (ans: 24), "12 × 5 = ?" (ans: 60), "50 - 16 = ?" (ans: 34), "81 ÷ 9 = ?" (ans: 9)
3. English — Easy (50):
   - Sequence: "A, B, C के बाद क्या आता है?" (opts: D, F, Z, M | ans: D)
   - Phonics: "A for ... ?" (opts: Apple, Ball, Cat, Dog | ans: Apple)
   - Phonics: "U for ... ?" (opts: Umbrella, Sun, Shoe, Cup | ans: Umbrella)
4. English — Hard (10):
   - Grammar: "'Go' का Past Tense (भूतकाल) क्या है?" (opts: Went, Goed, Going, Goes | ans: Went)
   - Synonym: "'Brave' का समानार्थी शब्द (Synonym) क्या है?" (opts: Courageous, Scared, Lazy, Weak | ans: Courageous)
5. Hindi — Easy (50):
   - Sequence: "अ, आ, इ के बाद क्या आता है?" (opts: ई, उ, क, म | ans: ई)
   - Letter-word: "क से क्या होता है?" (opts: कमल, आम, मछली, नल | ans: कमल)
   - Letter-word: "ब से क्या होता है?" (opts: बतख, शेर, गाय, हाथी | ans: बतख)
   - Professions / daily words: सपेरा (snake charmer), टीचर (teacher), डॉक्टर (doctor), किसान (farmer)
6. Hindi — Hard (8):
   - Idiom: "'आँखों का तारा' मुहावरे का सही अर्थ क्या है?" (ans: बहुत प्यारा)
   - Synonym: "'सूर्य' का पर्यायवाची शब्द कौन सा है?" (ans: दिनकर)
7. Science — Easy (50):
   - "दिन में आसमान का रंग कैसा होता है?" (opts: नीला, काला, हरा, लाल | ans: नीला — sky/clouds scene!)
   - "हमें दिन में रोशनी कौन देता है?" (opts: सूर्य, चाँद, बादल, पेड़ | ans: सूर्य)
   - "एक हाथ में कितनी उंगलियाँ होती हैं?" (ans: 5)
   - "इंद्रधनुष (Rainbow) में कितने रंग होते हैं?" (ans: 7)
   - "रात में आसमान में क्या चमकता है?" (opts: चाँद और तारे, सूरज, इंद्रधनुष, बर्फ़ | ans: चाँद और तारे)
8. Science — Hard (12):
   - "किस ग्रह को 'लाल ग्रह' (Red Planet) कहते हैं?" (ans: मंगल / Mars)
   - "वयस्क मानव शरीर में कुल कितनी हड्डियाँ होती हैं?" (ans: 206)
   - "पौधे धूप से अपना भोजन बनाने की प्रक्रिया को क्या कहते हैं?" (ans: प्रकाश संश्लेषण / Photosynthesis)
   - "पानी कितने डिग्री सेल्सियस पर उबलता है?" (ans: 100°C)
9. Colors — Easy (20, includes colorSwatch hex):
   - "यह कौन सा रंग है?" with colorSwatch: "#ef4444" (ans: लाल / Red)
10. Colors — Hard (6, color mixing):
   - "लाल (Red) और नीला (Blue) मिलाने पर कौन सा रंग बनता है?" (ans: बैंगनी / Purple)

Please deliver for Part 1:
A. Best commercial-safe, lightweight icon/illustration source(s) for ~250–350 Hindi/English kid nouns (e.g., cloud/sky, duck, lotus, pot, rainbow, professions like farmer/doctor/teacher/snake charmer, planets, hand, thermometer). Compare licensing, visual consistency, SVG/WebP size, offline PWA caching, and how to handle Indian-specific nouns that emoji packs miss.
B. A compact template table mapping all 10 question types to: BEFORE answer (no spoilers!), DURING explanation, and AFTER reveal.
C. Exact zone coordinates inside x ∈ [-0.14, +1.28], y ∈ [1.20, 2.35] so nothing clips or touches the teacher.
D. Canvas2D texture plane vs 3D meshes recommendation + a concise TypeScript `BoardView` schema and React Three Fiber component skeleton.

========================================================
PART 2 — KIDS' MIC / VOICE ANSWER MODE (CONNECTIVITY)
========================================================

Current constraints & prior decisions:
- Voice MUST be optional alongside the 4 large tap buttons (tap always aborts listening immediately and wins).
- Target users: young Indian kids speaking Hindi, English, or Hinglish (closed-set: only 1 of 4 known options!).
- Stack: Next.js frontend (PWA + Android TWA APK) + Node.js/Express backend on Vercel.
- Earlier R&D shortlisted **Sarvam Saaras v4** (HI/EN/Hinglish + keyterms, ~₹30/hr, cloud proxy via backend) vs Web Speech API (free prototype, inconsistent on Android) vs self-hosted Whisper/IndicConformer.
- Privacy: India DPDP Act verifiable parental consent (effective 13 May 2027) — mic OFF by default, parent opt-in gate, ZERO stored child audio recordings.

Please deliver for Part 2:
A. Concrete end-to-end architecture for mic connectivity in PWA + Android TWA (permissions, HTTPS, AudioWorklet 16kHz mono PCM, VAD with 300ms pre-roll + 1.2s silence tail, iOS `audioSession` switch from playback to play-and-record, Android TWA mic permission checklist).
B. Streaming WebSocket vs short HTTP POST (chunked/one-shot) recommendation for a 2–5 second child answer — including Vercel serverless limits (if backend can't hold WS, what's the simplest reliable alternative?).
C. Exact closed-set fuzzy matching algorithm (TypeScript pseudocode) mapping noisy HI/EN/Hinglish transcripts (e.g., "पांच"/"पाँच"/"five"/"paanch"/"5", "कमल"/"kamal") to the 4 shuffled options without confident false-wrongs.
D. Single `AbortController` turn state machine (`teacherSpeaking → micListening → checking → confirmIfWrong → feedback`) and exact failure fallbacks (offline, mic denied, noisy room, silence).
E. Realistic latency budget (tap-less spoken answer → lock/feedback in ms) and monthly cost estimate for 1,000 / 10,000 daily active kids.
```
