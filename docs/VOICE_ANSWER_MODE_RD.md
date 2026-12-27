# Voice Answer Mode (Kids Speech Recognition) — R&D Spec
*Status: Future Phase (after all 5 single-voice Maya 2 teacher packs are complete)*  
*Updated: 27 Dec 2026*

## Core Rule
- **Voice is ALWAYS an optional second way to answer — NEVER replace the 4 large tap buttons.**
- Leading ASR models show **40–76% word error** on children under 6 (and no published benchmark exists for Indian children speaking Hindi).
- Our advantage: **closed-set matching (pick 1 of 4 options)**, NOT free-form transcription.

## Engine Comparison
| Option | Strengths | Trade-offs |
| --- | --- | --- |
| **Sarvam Saaras v4** *(1st choice to benchmark)* | Hindi, English & Hinglish + up to 50 keyterms | Cloud-only (~₹30/hr; ~₹670 for 1,000 kids × 20 × 4s answers). Must proxy through backend so API key stays hidden. |
| **Web Speech API** | Free quick prototype | Audio leaves device on Android; inconsistent across browsers. |
| **Whisper / Vosk / IndicConformer** | Self-hosted / offline option | Needs real device testing for speed, size & kids' accuracy. |
| **Google Cloud / Deepgram** | Benchmark candidates | Cloud cost; verify children's-data terms. |

*(Offline fallback: always tap buttons cleanly.)*

## Audio Capture & UX Flow
- **Turn lifecycle:** `speaking → listening → checking → feedback` (single `AbortController`; tap **always** aborts listening immediately and wins over late transcripts).
- **Capture:** Mono `16 kHz PCM` via `AudioWorklet` + Silero VAD; keep `300 ms` pre-speech buffer; wait `1–1.5 s` silence before ending (kids pause).
- **Mic open timing:** Open mic ONLY after teacher finishes speaking (prevents self-hearing).
- **iOS fix:** Switch `navigator.audioSession` between `"playback"` (teacher speaking) and `"play-and-record"` (child listening).
- **Accepted synonyms per option:** e.g. `["सात", "seven", "saat", "7"]` — accept ONLY when **exactly one** option matches.
- **UX guardrails:** Never mark a child wrong on uncertain speech!
  - Speech stops → immediate `"मैंने सुना!"` / `"I heard you!"`
  - Steady partial match on right answer → celebrate early
  - Final match on wrong option → confirm `"तुमने पाँच कहा?"` (Yes/No tap)
  - No match → 1 gentle retry, then highlight tap buttons
  - Silence 5s or no result 2s → offer tapping

## Privacy & Legal (India DPDP Act)
- Child voice = personal data. India's **verifiable parental consent** requirement for under-18 users starts **13 May 2027**.
- **Required defaults:**
  - Parent opt-in gate before enabling mic
  - Mic **OFF by default**
  - **Do NOT store child voice recordings**
  - Confirm provider's children's-data policy before launch

## Pre-Build Validation
Before shipping Voice Mode, collect a small **parent-consented test set** (varying ages, HI + EN, real home noise), benchmark Sarvam Saaras v4 vs Web Speech vs Whisper/IndicConformer, and measure:
1. Correct-option pick rate
2. Confident wrong-option rate (must be near zero)
