# Character research

## Keep the teacher, repair the motion

Recommend an asset-first, local-first upgrade. Keep the existing game, the three silhouettes, the current speech library and a single WebGL canvas. First validate a separate Scientist export. The same faulty displacement pattern affects all three rigs. Prove a reusable fix on one before adapting the other two.

### Which approach fits?

| Approach | Best contribution | Decision |
|---|---|---|
| Native GLB clips and procedural layers | Precise pointing, deterministic explanations and simultaneous facial control | Use now after approval. No dedicated inference GPU. |
| Motion capture | Reference timing or authored poses using consenting adult performers | Optional offline workflow. Retarget manually, then simplify. |
| Speech-to-motion networks | Expressive motion priors and beat selection | Research only. Motion formats, inference and data rights add work. |
| Talking video | Portrait synthesis or dubbing in a fixed view | Exclude. No usable hand target, scene depth or editable skeleton. |
| Live voice agents | Open-ended turns with interruption | Defer. The quiz has no server trust boundary or approved voice data flow. |

### Identity and visual direction

Retain the Scientist's round glasses, white hair, moustache and bow tie, Aryabhata's topknot, forehead mark and sash, and Danda Sir's gold frames, jacket and board pointer. Preserve head-to-body ratio and compare front, side and three-quarter silhouettes before accepting new topology.

The captures show bright highlights, segmented spherical hands and shoulders, and narrow or separated lip surfaces. Sculpt connected mouth corners, eyelid arcs and hand silhouettes first. Keep teeth behind the lips, restrict the tongue to its cavity and test consonants beneath moustaches. Add eyebrow independence and subtle lash lines only where visible at gameplay size.

Test a broader soft key, lower skin clearcoat, rougher cloth, restrained hair variation and a single consistent eye highlight. Compare baked contact shading with current shadow costs. Avoid extra full-screen occlusion or texture downloads until measured. Expected gains are clearer eye contact, lip closure, hand intent and less glare. These are proposals.

## Thirteen skills and one pose owner

| Skill | Current capability | Proposed interface and test |
|---|---|---|
| 01 Lip sync | Timed A-H and rest, amplitude fallback | Sample audio time into lip weights and bounded jaw. Test Hindi and English closures, vowels, gaps and mute. |
| 02 Hands | Whole arm and pointer | Intent, free hand and beat select wave, open palm, count or point. Test reach and prop collisions. |
| 03 Face | Happy, angry and surprise | Blend brows, eyelids and cheeks independently. Add sadness, confusion, curiosity, excitement, confidence and concern. |
| 04 Eyes | Timed blink and random left, right or up | Prioritize listener, board and thought targets. Clamp gaze, couple lids and use brief seeded saccades. |
| 05 Head | Clip and whole-group movement | Layer head and neck nod, shake or tilt with bounded limits. Avoid doubling clip rotations. |
| 06 Breath | No independent controller | Continuous phase drives low-amplitude chest and shoulders. Reduce excursion during speech. |
| 07 Posture | Group effects and full-body clips | Balance spine, shoulder and hips over planted feet. Preserve jump and fall ownership. |
| 08 Listening | Waiting for taps | Maintain gaze and sparse acknowledgment. Cancel predicted speech on confirmed interruption. |
| 09 Thinking | Mood directs gaze up and right | Latency-driven brow lift and short glance. Cancel immediately on response or exit. |
| 10 Emotion | Authored mood labels | Select valence and intensity from teacher-approved intent. Ramp toward neutral after the phrase. |
| 11 Personality | Danda Sir JSON and teacher selection | Profile controls warmth, tempo, gesture frequency and rules. Preserve no insults and board-only pointer. |
| 12 Idle | Two-second loop and gaze timers | Seed posture and glance intervals independently. Pause large motion while solving a question. |
| 13 Orchestrator | Store, audio and scene each write state | Compose one pose from priorities and channel masks. Test simultaneous talk, blink, smile, breath and wave. |

## Architecture and conversation timing

### Minimal change to the current tree

Keep gameStore responsible for scoring, persistence, question selection and lesson transitions. Keep LabScene3D as the view. Add src/character with core types, profiles, skills, controller, audio adapters, materials and tests. Keep original public/models files immutable and resolve an optional versioned enhanced URL only after capability validation. Fall back to original, then the existing placeholder.

Each profile maps semantic slots to named bones, axes, limits, neutral transforms, morph aliases and clip masks. Cache numeric bindings per mounted clone. Missing fingers select a whole-arm cue. Missing facial shapes reduce intensity or drop the channel. Never mutate the shared useGLTF cache. Dispose only instance-owned resources.

### Frame order and cancellation

| Step | Rule |
|---|---|
| 1. Collect | Read one immutable snapshot with turn ID, lesson intent, speaker state, target, audio position and confidence. Use seeded random choices for replayable tests. |
| 2. Schedule | Choose at most one major gesture per phrase. Align its stroke to emphasis or the drawn tally. Apply a configurable cooldown and exclude recent variants. |
| 3. Compose | Sample the base mixer once. Strip other tracks from gesture clips. Apply additive breathing and head offsets relative to rest, then solve reachable hand targets. |
| 4. Resolve | Exit and interruption outrank lesson actions, then gesture, then idle. Speech owns jaw and lips. Smiles use cheeks or limited corners. Blink overrides the emotional lid offset. |
| 5. Publish | Normalize competing weights, clamp joints and write each channel once before render. Return smoothly to the current base pose, without accumulating frame deltas. |
| 6. Cancel | Increment generation before stopping sources. Abort requests, clear queued PCM, cues and timers, drop late results and release hands. Keep listening independent of scoring. |

### Event examples

A greeting selects a brief smile and a free-hand wave. Explanation uses one open palm, then a board look. Uncertainty selects a shoulder shrug and asymmetrical brows. Agreement triggers one nod. Thinking starts only if a response is delayed. A short interruption silences the active voice, closes lips and restores eye contact. A teacher holding a pointer never waves that hand at the pupil.

## Bilingual speech and operating costs

### Use recorded lessons as the first timing source

Generate cues for the uncovered options in an isolated output directory and set explicit manifest links. Retain the original recordings and align corrections against decoded samples. Compare Hindi bilabials, aspirated stops, dental and retroflex sequences, rounded vowels, English fricatives and code-switches. Map sounds by visible articulation. Do not invent a different lip pose for every phoneme.

For future streams, map provider phoneme timestamps to the same curve format. Anchor chunks to scheduled sample offsets on the playback clock. Buffer a short look-ahead, interpolate adjacent shapes and reset on underrun. For untimed streams, compare HeadAudio against hand labels and keep a silence-gated RMS fallback. ASR text alone cannot supply reliable mouth timing.

For approved listening, start with push-to-talk, local VAD and echo controls. Only send an allowlisted quiz intent to game logic. Validate answers deterministically. Do not retain child recordings by default. Require a separate privacy, consent, safety, language and budget review before any microphone or hosted service rollout.

### INR planning scenarios

| Scenario | Assumptions | Incremental estimate |
|---|---|---|
| Recorded clips | Existing hosting and laptop, current clips reused | INR 0 per AI call. Hosting, electricity and staff excluded. |
| Asset delivery | 1,000 uncached loads of all four GLBs at an assumed INR 8 per decimal GB | 10.154 GB or about INR 81, excluding audio, app, HDR and caching. |
| Local generation | Assume 150 W incremental for 10 hours at INR 9 per kWh | 1.5 kWh or INR 13.50. Hardware purchase and operator time excluded. |
| Hosted example | GPT-Realtime-2.1 mini, 1M uncached audio input and 1M output tokens at USD 10 and 20, assumed INR 90 per USD | INR 2,700 for those tokens. Excludes text, history, extra services, taxes and network. |

The exchange rate, power and traffic rates are planning assumptions. Tokens are a usage scenario, not a minute conversion. Reprice against [model rates](https://developers.openai.com/api/docs/models/gpt-realtime-2.1-mini), [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing) and [voice plans](https://elevenlabs.io/pricing) before any trial. No paid API, subscription, model training or voice generation was used.

## Commercial release gates

### Require evidence per artifact

| Artifact | Evidence | Decision |
|---|---|---|
| Project content | No root license file identified. CREDITS.md identifies the Scientist and lab but does not fully inventory the later teachers. | Confirm ownership of code, dialogue, teacher likenesses, models, fonts, audio and effects before redistribution. |
| Existing narration | Credits name Piper Rohan. Danda Sir JSON names Maya Abhay. The Maya script selects Abhay for dialogue generation. | A script cannot prove which release made an MP3. Collect per-file hashes, generator revision, speaker permissions and recording origin. |
| Piper | Legacy code was MIT. Maintained engine is GPL-3.0. [Rohan card](https://huggingface.co/rhasspy/piper-voices/blob/main/hi/hi_IN/rohan/medium/MODEL_CARD) points to separate IndicTTS terms. | Review voice rights and package distribution obligations independently. Hold commercial reuse until documented. |
| Maya 2 Native | [Model card](https://huggingface.co/maya-research/maya2-native) lists Apache-2.0 code and weights, Apache dependencies and CC BY 4.0 Mimi. | Preserve required notices and attribution. Verify the chosen voice and consent terms independently. Avoid voice cloning. |
| Other voices | [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) weights are Apache-2.0. [XTTS-v2](https://huggingface.co/coqui/XTTS-v2) specifies CPML despite MPL toolkit code. | Check voices, dictionaries and phonemizers separately. No XTTS commercial approval inferred. |
| Motion data | [BEAT](https://huggingface.co/datasets/haiyangliu0/BEAT) and [BEAT2](https://huggingface.co/datasets/haiyangliu0/BEAT2) list Apache-2.0 in dataset metadata. SMPL-X and FLAME have separate terms. | Verify model files, performers, source motion and redistributable derivatives. No dataset ingestion proposed. |
| Face inference | [Audio2Face model](https://huggingface.co/nvidia/Audio2Face-3D-v3.0) has custom terms. [Audio2Emotion](https://huggingface.co/nvidia/Audio2Emotion-v2.2) requires gated access. | MIT SDK status cannot authorize weights. No model download or agreement accepted. |
| Lighting and artwork | Drei references third-party HDR files. Existing GLBs use material factors. | Confirm exact source and permission before local packaging. Record provenance for each new material or clip. |

### Approval record

For every distributed item record source URL, version, hash, license text, attribution, modification history, allowed use and reviewer. Retain MIT and BSD notices and applicable Apache notices. Review GPL, MPL and AGPL obligations for the actual packaging. Unknown terms remain a hold. This is engineering due diligence, not legal clearance.
