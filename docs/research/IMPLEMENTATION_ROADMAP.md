# Implementation roadmap

## Approval gates and reversible changes

Research is the only delivered phase. After approval, work on nikhil-ai-character in small commits. Keep the enhanced path off by default during validation. No automatic merge, hosted service, database change or deployment is part of this plan.

| Phase | Change after approval | Independent acceptance check |
|---|---|---|
| 1 • Rig | Create a Scientist copy with neutral defaults, mesh-local pivots, neck, shoulders, elbows, wrists, fingers and jaw. Define profile schema. | Validate all clips and every isolated morph at 0, 0.5 and 1. Check signed bounds, skin sums, first frame, original fallback and silhouette. |
| 2 • Look | Tune lids, lip corners, hair, eye highlights, cloth and lighting. Extend validated export process to remaining teachers. | Match original cameras and poses. Compare identity, contrast and intersections under all three environments. |
| 3 • Voice | Fill option timing gaps and introduce audio-clock sampling with smoothing and silence handling. | Verify every spoken manifest entry resolves or explicitly opts out. Blind-review bilingual test clips. |
| 4 • Eyes and face | Add attention targets, left and right lid controls and brow and cheek channels. | Review speech, smile and blink together. Test gaze limits, missed frames and recovery. |
| 5 • Idle | Separate breathing and posture from full-body clips. | Observe two minutes per teacher. Require stable feet, bounded motion and reduced-motion behavior. |
| 6 • Hands | Author greetings, points, counts, open palms and shrugs. Add IK only where needed. | Inspect board reach at each tally and both viewport orientations. Reject self-intersections or pointer misuse. |
| 7 • Emotion | Map lesson events to intensity and character-specific gesture budgets. | Test a curated matrix of positive, uncertain and corrective responses. Keep teacher rules intact. |
| 8 • Conversation | Adapt existing authored turns first. Simulate streamed events and interruption offline. | Inject slow downloads, replay and cancellation. Require zero stale speech or unintended score changes. |
| 9 • Orchestration | Consolidate masks, priorities and crossfades into one frame owner. | Simultaneously speak, smile, blink, breathe and wave. Assert no duplicate channel writes or pose drift. |
| 10 • Performance | Profile selected-model loading, local lighting, batching, compression and adaptive quality separately. | Retain only improvements supported by paired timings and visual checks. Repeat the entire existing suite. |

## Proposed acceptance protocol

### Performance and quality targets

These are proposed gates for approval. No enhanced build exists. Preserve a fixed camera, scene seed, clip and audio start marker for comparisons. Record build hash, browser, power mode, screen scale, device temperature and network conditions.

| Area | Method | Proposed pass condition |
|---|---|---|
| Frame delivery | Three 60-second traces per scene on the AMD laptop, an Android phone and iOS Safari. Test cold and warm on a production-like local build. | Target p95 at or below 33.3 ms for 30 FPS and 16.7 ms on capable devices. Inspect actual presented frames and long tasks. |
| Speech sync | Hand-label 20 Hindi, 20 English and 10 mixed utterances including plosives, pauses and digits. Compare visible pose to audio output markers. | Median absolute offset at most 60 ms and p95 at most 120 ms. Silence closes the mouth within 150 ms. Review with fluent listeners. |
| Interruption | Inject 100 cancellations before fetch, during decode, mid-phrase and at turn boundaries. | No stale cue or scoring event. Audible stop within 150 ms of confirmed cancel. Record detector delay separately. |
| Loading | Measure interaction to first complete teacher pose with network and shader traces. | No slower median than paired original. One selected teacher fetched initially. Exercise offline HDR and missing-model fallbacks. |
| Memory | Repeat 20 menu, teacher and replay cycles. Compare post-GC heap, texture and geometry counters. | No persistent growth trend. Investigate more than 10% retained heap uplift after warm-up. Keep each new GLB under 5 MB initially. |
| Regression | Run npm test plus browser scenarios for all subjects, score, streaks, skip, retry, nose tap, tally, subtitle, mute, saved progress and exit. | All existing checks and new deterministic cases pass. No change to original URLs or question outcomes. |

### Rollback and evidence

Use one commit per independently testable change, preserve old assets and capture matched before and after images. Disable the enhanced profile on capability failure. Revert only the relevant feature commit on this branch if needed. Request additional approval before any billable experiment or production action.
