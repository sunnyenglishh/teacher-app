# Teacher App • Character atlas

![Happy pose comparison](Teacher-comparison.png)

## What changed in the quiz

### Decision
Ship for internal review on the feature branch. Keep Three.js, React Three Fiber, Drei, WebGL, GLB and the existing audio timeline. The best next investment is an artist pass on continuous lids and lips, followed by a real wrist and finger rig. No speech replacement or cloud inference is needed.
### Implemented in 7f9ab06, dbe2e47 and 5a60dc7
The three original GLBs remain in public/models. tools/build_enhanced.py derives enhanced copies with neutral weights, localized shape edits, colored surfaces and new detail geometry. Scientist keeps the bow and white tufts, Aryabhata the topknot and scroll, Danda Sir the round glasses and pointer. The warmer palette is a proposed art choice. Review in the real lab on several displays.
In src/components/LabScene3D.tsx each selection loads its own variant and clones the skeleton. If loading fails, the original is attempted. If both fail the placeholder remains. Blink closes in 72 ms and opens more slowly. Breathing varies between idle and talking. Counting shifts gaze across the tally. Speech reduces smile strength. Changed lighting and shadow bias replace an extra contact pass.
### Limits
Seven joints and eight clips remain. Individual fingers are sculpted suggestions without individual articulation. Smiling and eye closure are still stylized mesh deformations. The model lacks a full independent facial muscle rig. Reduced motion limits new breath and gaze motion only. The scenario catalogue, streaming behavior, child controls and advanced development below are design specifications.
### Reproduce
Check out nikhil-ai-character. Run npm ci then npm run dev locally. Select each teacher and start the quiz. For offline rebuild install NumPy in an isolated Python environment, run python -B tools/build_enhanced.py, then python -B tools/test_enhanced.py. Rebuild writes the enhanced directory. Run npm test and npx tsc --noEmit --incremental false. Revert the scene integration first for a planned rollback.

## Measurement and acceptance

### Local measurements • two passes each
Chrome 159 headless, Windows AMD Radeon integrated-class test context, 1280 × 720 DPR 1, muted Next dev. After canvas mount wait five seconds, take a screenshot then sample requestAnimationFrame for ten seconds. Rows show callbacks per second and 95th percentile interval in ms. Order D, A, S, S, A, D. Measurements preceded the final whitelist guard for unknown IDs.
### Scientist
53,744 triangles • 19 primitives • 3,611,356 bytes. 32.8 / 117.5 then 55.7 / 17.5. Prior audit 50.7 and 59.9 callbacks/s.
### Aryabhata
41,848 triangles • 18 primitives • 3,106,744 bytes. 49.8 / 41.0 then 59.0 / 17.7. Prior audit 40.3 and 46.3.
### Danda Sir
45,876 triangles • 18 primitives • 3,264,156 bytes. 47.0 / 50.6 then 58.5 / 18.0. Prior audit 28.8 and 48.8.
### Interpretation
Main-thread callbacks cannot prove presented FPS. Prior warm-up differed by one second. No causal speed claim. Some intervals exceed the 33.3 ms target. Browser observed a single teacher request per normal run. Forced Scientist 404 recovered the original. Unit checks cover GLB bounds and clip preservation. Eight app checks and TypeScript passed. Audio quality, thermal behavior and child response remain unmeasured.
### Release gates
Compare tagged originals and candidates in alternating order with identical camera, audio, lighting, cold and warm caches. Record 5 × 60 s per device plus a 15 min soak. Log presented frames, p50/95/99, GPU time, heap after ten switches, GL resources, bytes and first usable pose. Require p95 under 33.3 ms on floor hardware and aim for 16.7 ms on capable devices. Repeat Android and iOS portrait, keyboard, offline failure and tab restore.

## Art direction by age

### Shared visual language
Use the silhouette of a familiar teacher at a blackboard. Repeat rounded shapes in cheek, lens, lapel and open palm. Use an uninterrupted brow arc above each lens. Preserve iris centers, head mass and hair outline. Keep the mouth cavity one clear value darker than lips. Avoid an immobile realistic wet eye on a toy face. Balance hair detail with simple painted fabric and matte soft skin. Keep board symbols the highest contrast after the eyes.
### 3–5 • one clear idea
Borgi and preschool categorization studies (1–2) motivate testing readable, rounded faces. Static attention does not establish an ideal child tutor. Keep adult identity. Compare current proportions with 5% larger projected iris and a slightly rounder cheek. Hold one warm expression across one short instruction. Point once, pause and offer a simple turn. Humor can be a surprising object size. Omit failure theatrics.
### 6–8 • show relationships
Sensitivity varies with age and intensity (3–6). Compare two poses that share speech but differ in eyebrow and cheek motion. Show hands grouping items as the teacher names the total (10–12). Use a visible start and end point. Offer a repeat. Let an unexpected pattern supply humor. Keep symbols legible through hand motion.
### 9–12 • respect autonomy
Test smaller nods, less head bounce and fewer decorations. Invite explanation of the strategy, then glance back to the worked example. Short wordplay can be optional. No sarcasm directed at mistakes. Evidence for age 12 specifically is limited here. Ask older children whether the adult teacher feels patronizing.
### Design experiments, not developmental laws
No defensible universal golden ratio or color-to-emotion dictionary (7–8). Measure head height / standing height, eye span / face width and iris / lid aperture from orthographic neutral renders. Compare baseline with ±5% variants one factor at a time. Test a 120 px face, monochrome and silhouette. Preserve skin diversity. Ask who the teacher is and what they mean before asking which looks nicest.

## A comfortable end to each lesson

### Joint attention
Point at the same mark that speech names. Let the eyes arrive first. Keep it visible through the answer. Wait without filling every pause. If the child interrupts, release speech and acknowledge once. Contingency work in younger children and physical robots (14–17) suggests a hypothesis for screen testing. Do not infer trust, comprehension or emotion from gaze.
### Confidence
After a wrong answer show the next useful step. After success name the strategy. Use effort feedback accurately (13). Avoid shame, punishment gestures, pressure, exclusive friendship claims and rewards for staying. Keep the pointer facing the board. Audit existing angry, fall and dizzy events separately before a child trial. The teacher should explain it is software and encourage help from a real adult.
### Stop by choice
Offer natural exits after each worked example. Prototype break offers after 3–5, 5–8 and 8–12 minutes for ages 3–5, 6–8 and 9–12 respectively. These are product test intervals, not health prescriptions. Allow a caregiver to shorten, pause, disable autoplay or end immediately. Save the place without a streak. Offer an offline counting activity. [WHO](https://www.who.int/news-room/detail/24-04-2019-to-grow-up-healthy-children-need-to-sit-less-and-play-more) discusses total daily sedentary screen time for ages 3–4, at most one hour and less is better. Use a [family plan](https://www.healthychildren.org/English/family-life/Media/Pages/How-to-Make-a-Family-Media-Use-Plan.aspx).
### Accessible by design
Follow [WCAG](https://www.w3.org/TR/WCAG22/) and [interaction motion](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html). Provide captions, keyboard focus, repeat and still modes. Preserve instructional content with static diagrams. No flashes. Process turn events locally with no camera, biometric inference or stored voice. See [UNICEF](https://www.unicef.org/innocenti/stories/can-ai-be-friend-what-children-told-us).
### Evaluate
With guardian consent and child assent, compare randomized short matched tasks within each age and language group. Measure meaning identified, transfer to a new example, comfort and voluntary stopping. Record only minimal anonymous task results. Stop on discomfort. Predefine sample size and uncertainty before rollout.

## Ten visual priorities for the artist

### 1–3 • expression topology
1. Build concentric upper and lower eyelid loops that slide over the globe. Match lid seams at full closure. 2. Wrap mouth loops through the corners into cheek and chin. Add an inner lip rim, cavity, separate teeth and hidden resting tongue. 3. Lift the cheek volume into the smile, then make the moustache follow without swallowing lip corners.
### 4–6 • shape and silhouette
4. Retain the low-frequency identity sculpt under subdivision. Move poles outside expressive folds. Retopologize one patch at a time, transfer weights and rebuild morph deltas against the same indexed basis. 5. Replace ball shoulders with deltoid and sleeve transitions. Sculpt one elbow bend corrective per side. 6. Separate thumb web, knuckles and relaxed finger arcs. Preserve negative space between hand and body.
### 7–10 • finish
7. Model a shallow iris dish and brow shadow. 8. Group hair into large tapered clumps with one smaller accent per side. 9. Bake soft directional fabric folds and collar contact. 10. Grade the character against each classroom in a single color-managed pass. See [Blender export](https://docs.blender.org/manual/en/5.3/addons/scene_gltf2.html) and [glTF](https://www.khronos.org/gltf/).
### Repair or remodel
Keep the existing cage where vertex order, silhouettes and attachment points work in neutral, full smile, blink and wide jaw. Patch detached facial pieces when they intersect in compound poses. If the lip ring cannot seal or eyelids cannot cover the globe across the pose grid, rebuild the affected facial shell and project approved landmarks. Preserve body, hair and props. A complete remake needs evidence of widespread topology failure.
### Acceptance targets
Zero nonfinite weights, flipped visible faces, stray spikes or visible eye penetration in 5 angles × 9 mouth poses × 3 emotions × 2 lid states. Normalize skin weights, start with four influences per vertex. Aim for <1 px visible seam at 720p. Check symmetry in bind pose and continuity of UV seams, normals and tangents. Validate in [Khronos viewer](https://github.khronos.org/glTF-Sample-Viewer-Release/) and the actual app.

## Skinning and rendering budget

### Deformation
Use [Rigify](https://docs.blender.org/manual/en/5.3/addons/rigify/bone_positioning.html) for authoring if helpful. Export deform bones and baked clips. Paint shoulder and forearm twist gradients. Compare dual quaternion volume against [runtime skinning](https://threejs.org/docs/pages/SkinnedMesh.html). Bake elbow, cheek and jaw residuals as pose-space correctives driven by joint angle or smile × jaw. Do not depend on Blender constraints or dual quaternion playback surviving GLB export.
### Shading experiments
Try skin roughness 0.55–0.75, subtle vertex blush, broad soft key 35° to one side, fill half the key, dim back rim and low irradiance environment. [Scattering reference](https://developer.nvidia.com/gpugems/gpugems3/part-iii-rendering/chapter-14-advanced-techniques-realistic-real-time-skin). Approximate warmth with gradients. Avoid costly screen diffusion on phones. Use a restrained corneal highlight, painted limbal ring, narrow tear line and soft upper-lid AO. One glint must move with light. Avoid duplicate white dots behind glasses.
Hair clumps beat many transparent cards for this silhouette. Use baked directional gradients on mobile and test [anisotropy](https://threejs.org/docs/pages/MeshPhysicalMaterial.html) on desktop. Add one damped tip chain and sleeve fold morph before cloth simulation. Prefer matte fabric to noisy weave.
### Texture and frame tiers
The variants currently have zero texture images. If adding maps, start with one 1K atlas, pad UV islands by 8 px at 1K and inspect mip bleed. Bake high sculpt to tangent normals and masked AO, use displacement only offline. Use sRGB color, linear data, [color management](https://threejs.org/manual/en/color-management) and [KTX2](https://threejs.org/docs/pages/KTX2Loader.html) after measuring. One RGBA8 1K image with mips costs about 5.33 MiB uncompressed.
Try one 512–1024 shadow map, a baked contact patch, MSAA where supported and fixed exposure. Prefer environment fill over dynamic GI. Disable SSAO, bloom and depth blur first. Cap DPR before reducing face quality. Test 55k/30k/15k triangle [LODs](https://threejs.org/docs/pages/LOD.html) with identical morph names and switch hysteresis. [Instance](https://threejs.org/docs/pages/InstancedMesh.html) repeated props. Avoid extra passes on mobile.

## Face control key and eyes

### Shared rig requirements
Every pose uses head and neck aim, paired eye pivots or equivalent directional shapes, upper spine and clavicle controls for posture. Add the listed facial shapes. L/R refers to the teacher. Blank side means both. [FACS](https://www.paulekman.com/facial-action-coding-system/) describes visible actions. Our compact AU references are artist instructions, not certified coding or inferred feelings. [ARKit channels](https://developer.apple.com/documentation/arkit/arfaceanchor/blendshapelocation) are a separate naming vocabulary. No tracking is required.
1 inner brow lift, 2 outer lift, 4 brow lower, 5 upper lid rise, 6 cheek lift, 7 lid tension, 12 corner lift, 15 corner down, 18 pucker, 24 lip press, 25 lips part, 26 jaw drop. BL closes both lids. REST returns to bind. Map 12 to mouthSmileLeft/Right and 6 to cheekSquintLeft/Right. Use distinct lip-part and jaw controls, plus smile-open and blink-squint correction shapes. Full 52-channel coverage is optional.
### Timing and ownership
Ease in, dwell, release. Apply small asymmetry 30–60 ms apart on one brow for uncertainty. Blend emotions from the sampled current pose. Release a tense brow before entering joy. Protect the speech seal over every smile. Keep cheek lift during lip closure. Use brief reaction accents at idea changes. Avoid continuous facial noise or involuntary emotion labels for children.
### Eye direction
Design target from studies 23–26. Choose a board anchor or camera, intersect both eye axes at the same point, clamp near convergence, reduce extremes under frames. Begin gaze about 100 ms before head motion. Follow vertical rotation with lids. Keep pupil attached to iris and avoid visible dilation pulses. Use small occasional fixations within an object. Omit literal microsaccades below one pixel.
Blink at phrase breaks with varied refractory times. Occasionally author a lighter second blink after a long shift. If blinking, compose lid closure as 1 minus the product of open fractions. Look aside briefly during thought, then reconnect on the question. During listening allow a relaxed glance back to the work. Review staring and glint drift at phone size.

## Speech without a new audio service

### Existing contract
Keep audioEngine.getLipSyncFrame(), current MP3s and Rhubarb A–H/X keys. Current single-cue interpolation is the starting point. Target improvement is a local timeline with corrected overlapping envelopes. Inspect actual mesh poses before changing the dictionary. X releases to neutral.
### Bilingual pose sheet
A closes for p, b, m and aspirated bilabial stops. B narrows for many consonants and spread vowels, C opens moderately, D opens wide for aa, E rounds for oh, F tightens for oo or w, G rests lower lip near upper teeth for f/v, H shows raised tongue for l. Tune Hindi v/w by recording. Avoid forcing English f on an aspirated p. Hindi dental and retroflex t/d differ mainly inside the mouth. Test separate tongue tip poses behind teeth and curled back, with modest external jaw variation (27).
Hand-check papa, mummy, phool, paani, tamatar, daant, doodh, five, blue and “ab five bolo”. Annotate the actual pronunciation across code switches. Keep upper teeth attached to skull and lower teeth to jaw. Rotate jaw around the hinge, then add independent rounding, stretch, cheek tension and closure.
### Proposed timing test
Align to playback position, never accumulated render time. For PCM schedule by sample index and [Web Audio](https://www.w3.org/TR/webaudio/) output mapping via [output timestamp](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/getOutputTimestamp). For media seek or rate change rebuild the cue cursor from currentTime. Test 40–80 ms vowel anticipation, normalize overlap and preserve a clear bilabial seal. Add per-device offset only after measuring signed error. At silence damp to X, then take a small breath at a phrase boundary.
For streaming, order by utterance and sample index. Buffer one short cue window, discard stale chunks, fade out on underflow and cancel on interruption. If timings are missing, bound jaw motion using a calibrated noise floor and hysteresis. Energy cannot identify consonants. Compare 30 utterances per language group via aligned capture, measure median and p95 onset error and closure misses. Target p95 under 80 ms and visually silent within 120 ms after stop. These criteria remain untested.

## Speech and movement technology decisions

### Local first
Rhubarb 8/10 for deterministic offline clips, with manual Hindi correction. Wawa and HeadAudio 7/10 each for experiments with unknown audio. Test consonant confusion, quiet rooms and background sound. TalkingHead 7/10 as an animation reference. A second renderer would duplicate state. [ONNX Web](https://onnxruntime.ai/docs/get-started/with-javascript/web.html) 6/10 only with a licensed compact model, [WASM](https://www.w3.org/TR/wasm-core-2/) CPU fallback and bounded worker queues.
### Outside the current path
[Azure visemes](https://learn.microsoft.com/en-us/azure/cognitive-services/speech-service/how-to-speech-synthesis-viseme) 3/10. Vendor timing depends on synthesized audio. Check [locale support](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support?tabs=viseme) separately for IDs and continuous animation. Do not assume 55-channel output for Hindi. NVIDIA Audio2Face 4/10 and ACE 3/10 involve runtime, hardware and weight review. Oculus LipSync 2/10 has lifecycle and browser integration risk. Portrait video systems such as MuseTalk and Wav2Lip provide pixels without reusable joint ownership. See the companion technology matrix for broader comparisons.
### Motion choices
Rank authored beats plus procedural target correction 10/10. Use a finite clip graph with entry and exit hand poses. Match nearest compatible pose by wrist position, velocity and torso angle. Full motion matching 5/10 becomes useful with a much larger curated library. [Two bone IK](https://docs.unity3d.com/Packages/com.unity.animation.rigging@1.2/manual/constraints/TwoBoneIKConstraint.html) 9/10 after elbow rigging. [CCDIK](https://threejs.org/docs/pages/CCDIKSolver.html) 7/10 for short chains, [FABRIK](https://www.andreasaristidou.com/FABRIK.html) 7/10 for longer reaches with separate twist limits. Cap iterations and blend to authored reach for unreachable marks.
MediaPipe 5/10 for consenting adult animation reference. Kalidokit requires calibration. PantoMatrix, EMAGE, BEAT2, GestureDiffuCLIP, GestureMaster and Audio2Gestures are useful for annotations, masking and diversity studies (38–45). Treat as research, 4/10 for direct use given data and retargeting work. No unverified checkpoint is cleared. The label TISCH remains unresolved.

## Rig key and performance direction

### Gesture prerequisites
one = free shoulder, elbow and wrist FK chain. pair = both chains with clavicles. digits = one plus independent thumb opposition and finger curls. target = hand IK and board anchor. path = target sampled along a curve. contact = paired IK with contact sockets. guard = hand IK with head and torso exclusion volumes. pointer = grip socket, tool tip target and board safety plane. feet = hip, knees, ankles and planted foot constraints. rest = neutral upper body release.
Retarget through rest-pose offsets in local space. Scale reaches by arm length. Set elbow pole, limit wrist twist and reserve occupied hands. A scroll stays gripped. Replace unavailable pointing with gaze and a stationary underline. Keep Danda Sir’s stick below the face, away from the camera. Check swept wrist and prop capsules against face, glasses, torso and captions. If unreachable, shorten, redirect or cancel.
### Speech rhythm
Use iconic shape for size, deictic point for location, metaphorical palms for alternatives and a beat only for meaningful stress. Try 25% preparation, 20% stroke, 20% hold and 35% release. Align stroke apex with the accented item. Move the wrist through arcs and allow fingers to trail. Filter candidate clips by hand availability, avoid the last two takes and vary amplitude within ±8%. Do not mirror letters, handed props or numbers.
### Twelve principles applied
Squash and stretch through soft cheek and torso change with preserved volume. Anticipate a reach with gaze. Stage the fingertip against empty board. Block extremes pose-to-pose and animate loose tips straight ahead. Follow through after a stop with overlapping sleeve and wrist motion. Ease in and out on cubic Bézier curves. Respect curved elbow paths. Use a small brow lift as secondary action.
Time a pause around the idea. Exaggerate one readable feature. Check solid construction in three-quarter view. Preserve appeal with relaxed hands and a clear silhouette (19). Critically damp the head, allow slight overshoot on cloth only. Use quaternion interpolation and velocity-preserving [transition methods](https://dev.epicgames.com/documentation/en-us/unreal-engine/animation-blueprint-blend-nodes-in-unreal-engine). Cap physics substeps after a suspended tab.

## Twenty essential skills and ten motion priorities

### 1–5 • readability first
1. Pair speech timing with a firm silent mouth. 2. Coordinate blink and lid follow. 3. Combine eye contact and joint attention. 4. Link cheek smile to brow emotion. 5. Coordinate head nod and disagreement shake. These ten skills should remain identifiable together in a close-up.
### 6–10 • interaction
6. Couple breathing with posture balance. 7. Route listening and thinking through distinct holds. 8. Combine semantic hand selection and finger articulation. 9. Link interruption to neutral recovery. 10. Connect personality and non-repeating idle selection. These ten additional controls complete the core.
### Idle score
Use a low continuous layer with one occasional event. Maintain a stable center of support. Inhale into chest, let shoulders trail and soften at exhale. Relax curled fingers. Allow a minor hip shift only after a long hold, counter-rotate spine, keep feet planted. Sample a slow bounded drift with rest periods. No independent random wiggle on each axis. Pause extra motion when text appears.
For listening keep hands quiet, nod once at a meaningful pause. Thinking may raise one brow and glance away. Waiting should reduce movement and allow exit. Before speaking, return gaze, take a short preparatory breath, then release jaw at audio onset. Let sleeve and hair settle after the head. Reset integrators after tab restore.
### Personality and future skills
Scientist may lean toward an experiment, Aryabhata trace a calm grouping arc and Danda Sir glance from his board to the learner. Tune profiles by gesture frequency, smile reach and settling time. Avoid tying appearance or skin tone to emotion. Future modules include storytelling props, teaching strokes, celebration, subtle asymmetric transitions, hair and cloth springs, visual effects, sign-safe caption zones, prop continuity, attention arbitration and accessible still alternatives.
### Ownership of work
Engineering can implement clocks, masks, cancellation, look scheduling, spring states, procedural lighting and budgets. A character artist should sculpt lids, teeth, lips and hands, paint weights, build correctives and author contact poses. Animator and engineer review retargeted clips together.

## Proposed animation controller

### From turn event to frame
Dialogue ID + cue times + board anchors → BehaviourEngine → validated intent
Intent + personality + accessibility → priority queue → AnimationController
CharacterCore clock → clip sample → skill layers → rig limits → final pose
Models + Rigging + Configuration → bone aliases, morph map and safe ranges
Materials + Shaders + Lighting → one canvas → Testing and frame traces
### Command example
{"turn":17,"startMs":300,"emotion":"excited","intensity":0.72,"facialExpression":"Delighted","gesture":"Celebrate","headMovement":"small_nod","eyeBehaviour":"result_then_learner","bodyPosture":"forward_lean","visualEffect":"Stars","durationMs":1800,"transition":"smooth"}
Bind the gesture stroke to “right”. Widen lids first, lift cheeks, let elbows rise, add stars beside the answer and recover. In a counting question wait for the demonstration before extending fingers. On retry use the low open palm and a slow nod without effects.
### Validation and arbitration
Prefer authored dialogue tags. Resolve unknown meaning to attentive neutral. Accept only known IDs and finite numbers, clamp intensity 0–1, reject stale turns, duplicate events, outside anchors and durations outside 120–6000 ms. No arbitrary URLs or bone paths. AnimationLibrary stores optional alternatives and channel masks. Skip expired beats on seek.
Stop and safety outrank speech, contact, semantic gesture, mood and idle. On child onset invalidate turn, cancel audio, release visemes, remove FX, blend from current pose to listening over 200–450 ms. Preserve balance. Never wait for an uninterruptible wave.
[Sample clips](https://threejs.org/docs/pages/AnimationMixer.html) before [masked additive changes](https://threejs.org/docs/pages/AnimationUtils.html). Speech owns jaw and lip seal, mood owns cheek and brow with residual corners, blink owns lids over squint, gaze owns eye rotation, nod owns neck residual, gesture owns arm, breathing owns bounded chest offset. Solve contact last. One writer per channel normalizes competing weights, applies correctives and writes once. Crossfade from captured pose via [actions](https://threejs.org/docs/pages/AnimationAction.html).

## Costed roadmap

### A • local open toolchain
Three, Blender, glTF Transform, authored curves and existing audio. Target 4-core laptop 8 GB integrated graphics or midrange 4 GB phone. 30–55k triangles, vertex colors or 1K. Aim 30 fps mobile and 60 laptop. Simple painted finish. 4–7 person weeks. Incremental monthly hosting ₹0 with local delivery or spare capacity. Confirm original asset rights independently.
### B • recommended production candidate
Same runtime plus commissioned facial shell, corrective poses, wrist rig, KTX2 where useful and device QA. 8–16 GB laptop, 6 GB phone with LOD. 45–70k hero, 25k fallback, 1–2K. Aim 30–60 fps. More expressive close-ups, limited simulated cloth. 10–16 person weeks. At 50,000 cold selections × 4 MB × assumed ₹6/GB = ₹1,200/month in decimal transfer.
### C • cinematic hero
Blender high sculpt, professional capture cleanup, separate high tier, baked lighting and optional desktop shader detail. 16–32 GB workstation with discrete GPU for art. 100–150k hero and 2–4K maps on desktop, B fallback for mobile. Aim 30–60 desktop. 20–36 person weeks. 50,000 × 12 MB × ₹6/GB = ₹3,600/month. Additional cloud GPU only if choosing hosted neural inference or remote rendering. No recommended core feature requires it.
### Planning assumptions
At illustrative ₹1,000/hour × 40 hours/week, development ranges are ₹1.6–2.8 lakh, ₹4–6.4 lakh and ₹8–14.4 lakh respectively. Excludes tax, service subscriptions, baseline audio, hardware and rights clearance. No supplier quotes. Performance ranges are goals.
### Stage gates
1 verify compatibility, 2 artist finish, 3 bilingual timing, 4 eyelids and emotions, 5 breathing, 6 arms and hands, 7 emotion profiles, 8 event binding, 9 controller conflict tests, 10 optimize and soak. Establish the clock contract at step 1. Keep each asset revision reversible. Block release on clipping, stale speech after interruption, loss of identity or unresolved rights.

## Directory key and reference scenes

### How to read each project
The linked project is the official source location used here. First 15 = investigation priority. Fit scores out of ten weigh current stack reuse, learning impact, device cost and rights. 8–10 shortlist, 5–7 selective prototype, 1–4 reference only. Difficulty 1 direct, 2 adapter, 3 significant work. These are readiness estimates for this project. Dates are GitHub push signals or starred page dates, which can reflect releases or unrelated changes. Recheck exact revisions before adoption.
W = interactive WebGL browser with integrated GPU. B = browser CPU real-time candidate, no dedicated GPU assumed. T = offline CPU tool, data or standard, no live runtime assumed. D = desktop authoring on CPU with graphics viewport. N = native real-time CPU, needs web bridge. G = workstation GPU research or SDK, browser real-time unverified. S = browser service client, connectivity and vendor costs. Languages describe integration surface. The NVIDIA SDK is a native GPU streaming candidate.
### Commercial review
MIT, ISC, BSD, Zlib and Apache generally permit commercial code use subject to their notice, attribution, modification and applicable patent terms. GPL and AGPL permit commercial use subject to copyleft obligations including applicable network conditions. Keep authoring tools separate. Mixed, review, research-only and unidentified licenses stay blocked pending clearance.
For every row, code terms cover no assumed rights to media, training data, weights, faces, recorded performance or examples. Pure tools require no pretrained model in the proposed use. Hold all ML weights including HeadAudio, NVIDIA, facial reconstruction, landmark and gesture systems pending separate versioned terms. Record provenance, redistribution, field limits and consent per asset. No external models shipped.
### Reference scenes
[Additive blending](https://threejs.org/examples/webgl_animation_skinning_additive_blending.html) • [IK](https://threejs.org/examples/webgl_animation_skinning_ik.html) • [Morph face](https://threejs.org/examples/webgl_morphtargets_face.html) • [Mix clips](https://threejs.org/examples/webgl_animation_skinning_blending.html) • [Skin and morph](https://threejs.org/examples/webgl_animation_skinning_morph.html) • [Spring bones](https://vrm.dev/en/vrm1/springbone/) • [WebGPU](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API). Linked demos are discovery references. Page access is weaker than interactive validation. No remote demo performance or availability guarantee. Unlisted demos remain unverified.

## Expression poses   /   1–7

|Pose / %|Brow, lids, focus|Lips, cheeks|Head, body|In/hold/out ms|Use and AU|
|---|---|---|---|---|---|
|Happy 55|gentle arch, lower lids rise, learner|corners up, lift both|nod, open chest|200/800/350|shared success • 6 12|
|Excited 72|high brow, widen then soften, result to learner|wide smile, lift high|quick rise, elbows spread|140/600/400|discovery • 1 2 5 6 12|
|Curious 48|one arch, wider, object then learner|part slightly, one cheek up|tilt, lean in|260/1050/380|ask why • 2R 5 25 6R|
|Surprised 55|both high, brief wide, event|small oval, cheeks loose|recoil, small inhale|110/330/450|unexpected answer • 1 2 5 25 26|
|Amazed 66|inner then outer up, wide, follow reveal|round to smile, late lift|ease up, chest opens|240/950/500|big reveal • 1 2 5 18 12 6|
|Confused 38|one knits, narrow one, compare clues|purse, uneven tension|tilt, one shoulder up|300/850/420|teacher puzzled • 4L 2R 7L 18|
|Thinking 35|inner pinch, soft narrow, side then return|press, neutral cheeks|tuck chin, supported elbow|320/1200/400|reasoning pause • 4 7 24|
Proposed poses. See the face control key for muscle actions. Intensity is a ceiling. Release to the next intended pose and suppress lip actions during closure.

## Expression poses   /   8–14

|Pose / %|Brow, lids, focus|Lips, cheeks|Head, body|In/hold/out ms|Use and AU|
|---|---|---|---|---|---|
|Proud 50|outer lift, smile crease, work|closed smile, high cheeks|chin up, shoulders back|280/1000/450|strategy explained • 2 6 12|
|Encouraging 48|inner rise, open, learner then task|small smile, slight lift|nod, palms available|220/850/360|hint • 1 6 12|
|Playful 52|one arch, side squint, prop|offset grin, one high|side bob, shift weight|170/700/380|harmless joke • 2L 7R 12R 6R|
|Laughing 68|soft rise, narrow briefly, funny object|open grin, high cheeks|two bobs, ribs pulse|150/800/450|story humor • 6 12 25 26|
|Giggling 45|small rise, lids bounce, down then learner|parted smile, two lifts|chin tucked, shoulder bounce|170/580/360|silly prop • 1 6 12 25|
|Friendly 30|level, easy open, learner|rest smile, soft rise|level, balanced|350/1300/500|enter lesson • 2 12 6|
|Caring 33|inner rise, soft lift, learner|corners up, round cheeks|slow tilt, slight lean|370/1300/550|offer break • 1 6 12|
Proposed poses. See the face control key for muscle actions. Intensity is a ceiling. Release to the next intended pose and suppress lip actions during closure.

## Expression poses   /   15–21

|Pose / %|Brow, lids, focus|Lips, cheeks|Head, body|In/hold/out ms|Use and AU|
|---|---|---|---|---|---|
|Concerned 30|inner draw, mild tension, obstacle|soft part, still cheeks|tilt, pause hands|270/750/500|story only • 1 4 7 25|
|Sympathetic 34|inner rise, lids soften, learner then work|relaxed seal, slight lift|dip, open hands|320/1000/520|difficulty • 1 6|
|Disappointed 22|slight rise, lower, own prop|brief downturn, relax|dip, exhale|250/400/500|own mishap only • 1 15|
|Calm 20|level, rest aperture, horizon|closed, cheeks relax|center, even weight|480/1600/600|reset • REST|
|Shy 30|inner rise, lower, side then back|side smile, slight rise|angle down, hands near center|400/850/480|story role • 1 12L 6L|
|Embarrassed 35|uneven lift, blink, own error|crooked smile, one lifts|tiny recoil, shoulders drop|200/650/430|self-correct • 1R 12R 6R BL|
|Attentive 28|slight rise, natural, learner with breaks|soft seal, neutral|forward tilt, open stance|180/1200/400|child speaks • 1 24|
Proposed poses. See the face control key for muscle actions. Intensity is a ceiling. Release to the next intended pose and suppress lip actions during closure.

## Expression poses   /   22–28

|Pose / %|Brow, lids, focus|Lips, cheeks|Head, body|In/hold/out ms|Use and AU|
|---|---|---|---|---|---|
|Concentrating 33|slight draw, narrow, board|light press, neutral|pitch down, brace torso|280/1100/400|trace • 4 7 24|
|Celebrating 70|quick lift, crease, work to learner|broad grin, both up|up arc, elbows rise|150/850/550|milestone • 1 2 6 12 25|
|Wondering 42|one up, soft wide, top of board|small round, neutral|tilt, weight back|350/1050/450|prediction • 2L 5 18|
|Mischievous 37|outer arch, soft squint, trick prop|one corner up, offset|turn, hide prop|240/600/400|guessing game • 2R 7L 12L 6L|
|Sleepy 32|low, partial close, down|soft oval, relaxed|slow dip, shoulders settle|450/800/650|story only • BL 25 26|
|Relieved 42|lift then settle, close, result|loose smile, slow lift|upright, exhale|260/900/520|puzzle solved • 1 BL 12 6|
|Grateful 46|inner lift, crease, learner|warm smile, even lift|bow, hand near heart|280/900/450|thank for idea • 1 6 12|
Proposed poses. See the face control key for muscle actions. Intensity is a ceiling. Release to the next intended pose and suppress lip actions during closure.

## Expression poses   /   29–34

|Pose / %|Brow, lids, focus|Lips, cheeks|Head, body|In/hold/out ms|Use and AU|
|---|---|---|---|---|---|
|Reassuring 40|inner arc, soften, learner then clue|small smile, gentle lift|slow nod, low palm|300/1100/470|retry • 1 6 12|
|Delighted 68|high arc, widen to crease, shared target|open grin, quick rise|forward arc, arms open|160/800/480|right explanation • 1 2 5 6 12 25|
|Recognizing 45|one quick rise, widen, solution|part then smile, lift late|nod, uncurl torso|140/500/330|connection • 2L 5 25 12|
|Inviting 40|outer lift, steady open, choice then learner|small smile, slight rise|tilt, make space|240/950/460|offer activity • 2 12 6|
|Respectful pause 15|release, rest blink, side|quiet seal, relaxed|level, hands low|350/1400/500|child needs time • REST BL|
|Determined 34|light draw, focused, next step|firm seal, stable|level chin, planted|240/800/420|persevere • 4 7 24|
Proposed poses. See the face control key for muscle actions. Intensity is a ceiling. Release to the next intended pose and suppress lip actions during closure.

## Gesture and dialogue   /   1–8

|Gesture|Action and rig|Scenario|Stroke cue|Face and aim|FX / ms|
|---|---|---|---|---|---|
|Welcome|free palm opens near shoulder • one|Hello, welcome!|Hello|Friendly • learner, nod|0 / 1200|
|Wave|two wrist arcs, release • one|Hi again!|Hi|Happy • learner, lean|0 / 1400|
|Farewell|outward sweep to rest • one|That’s it for today. Bye!|Bye|Grateful • learner, bow|0 / 1700|
|Thumbs up|curl fingers and lift thumb • digits|That method worked.|worked|Encouraging • work, nod|0 / 1050|
|Clap|two soft contacts below chin • contact|You finished the puzzle!|finished|Celebrating • learner, tall|2 / 1650|
|Celebrate|raise elbows in soft V • pair|Wow! You got it right!|right|Delighted • learner, forward nod|4 / 1800|
|High five|offer palm beside face then release • one|High five, if you like.|five|Playful • learner, still|1 / 1900|
|Count up|extend a digit per numeral • digits|Can you count from one to five?|each number on demonstration|Curious • palm, tilt|6 / 4000|
One row is one directed take. See rig key for prerequisites. Numbers link to effects, 0 means none. Durations include preparation and return. Prioritize the child’s turn over completing any take.

## Gesture and dialogue   /   9–16

|Gesture|Action and rig|Scenario|Stroke cue|Face and aim|FX / ms|
|---|---|---|---|---|---|
|Count back|fold a digit per number • digits|Five, four, three, two, one.|each number|Concentrating • palm, steady|0 / 3500|
|Show pair|index and middle up, palm out • digits|A pair of socks.|pair|Happy • prop, tilt|5 / 1200|
|Zero|touch thumb to index beside zero • digits|There are zero left.|zero|Recognizing • board, nod|6 / 1300|
|Board point|reach toward one mark • target|Look at this dot.|dot|Attentive • board, turn|12 / 1300|
|Trace line|tip follows baseline • path|Read this line with me.|line|Concentrating • board, follow|12 / 2000|
|Explain|palm advances one beat • one|Here is how we know.|how|Friendly • learner, tall|0 / 1100|
|Retry|low palm opens toward clue • one|That’s okay. Let’s try again.|again|Reassuring • learner, slow nod|0 / 1600|
|Ask|both palms up below chest • pair|Which one fits?|which|Curious • learner, tilt|10 / 1500|
One row is one directed take. See rig key for prerequisites. Numbers link to effects, 0 means none. Durations include preparation and return. Prioritize the child’s turn over completing any take.

## Gesture and dialogue   /   17–24

|Gesture|Action and rig|Scenario|Stroke cue|Face and aim|FX / ms|
|---|---|---|---|---|---|
|Shrug|shoulders lift and drop • pair|I don’t know yet.|know|Confused • prop, tilt|0 / 1200|
|Chin rest|knuckles hover by chin • guard|Let me think.|think|Thinking • side, chin down|9 / 1600|
|Think shelf|support opposite elbow • contact|What if we group them?|group|Wondering • board, tilt|0 / 1800|
|Waist ready|hands on waist, low elbows • guard|Ready for a stretch?|ready|Inviting • learner, balanced|0 / 1300|
|Invite|sweep from chest outward • one|Try it your way.|your|Encouraging • work, nod|0 / 1450|
|Tiny|small thumb-index gap • digits|A tiny seed.|tiny|Curious • palm, lean|5 / 1200|
|Wide|separate parallel palms • pair|The river is this wide.|wide|Amazed • hands, tall|0 / 1750|
|Tall|one hand rises over other • pair|How tall is that tree?|tall|Wondering • hands, look up|5 / 1800|
One row is one directed take. See rig key for prerequisites. Numbers link to effects, 0 means none. Durations include preparation and return. Prioritize the child’s turn over completing any take.

## Gesture and dialogue   /   25–32

|Gesture|Action and rig|Scenario|Stroke cue|Face and aim|FX / ms|
|---|---|---|---|---|---|
|Short|lower flat palm • one|This plant is shorter.|shorter|Calm • prop, pitch down|0 / 1300|
|Left sweep|open hand to viewer left • target|Start on your left.|left|Attentive • left, turn|12 / 1200|
|Right sweep|other hand to viewer right • target|Now move right.|right|Attentive • right, turn|12 / 1200|
|Up|lift palm with prop • target|The balloon rises.|rises|Happy • prop, look up|5 / 1600|
|Down|soft descending arc • target|The leaf falls down.|down|Calm • prop, pitch down|11 / 1850|
|Surprise fan|hands open beside ribs • pair|A hidden shape!|hidden|Surprised • prop, ease back|3 / 1100|
|Eager bounce|small fist lifts below chest • one|Another pattern!|another|Excited • work, rise|0 / 1000|
|Listen|hands park low, open fingers • rest|Child interrupts a sentence.|speech onset|Attentive • learner, settle|0 / 450|
One row is one directed take. See rig key for prerequisites. Numbers link to effects, 0 means none. Durations include preparation and return. Prioritize the child’s turn over completing any take.

## Gesture and dialogue   /   33–40

|Gesture|Action and rig|Scenario|Stroke cue|Face and aim|FX / ms|
|---|---|---|---|---|---|
|Acknowledge|release fingers with one nod • rest|Child pauses within an explanation.|phrase end|Attentive • learner, nod|0 / 650|
|Storybook|palms like open pages • pair|Once upon a time…|once|Playful • hands, lean|11 / 1750|
|Turn page|curl fingers, arc across palm • pair|On the next page…|next|Curious • hands, turn|14 / 1450|
|Bird flight|wrists ripple apart • pair|The sparrow flew home.|flew|Happy • prop, follow|13 / 1800|
|Pour|rotate grip above cupped hand • pair|Pour water into the glass.|pour|Concentrating • hands, dip|13 / 2000|
|Stir|wrist circles above pot • path|Stir gently.|stir|Calm • prop, follow|0 / 1900|
|Roll|alternate forearms forward • pair|Roll the dough.|roll|Friendly • hands, steady|0 / 1700|
|Cheer|alternating elbow lifts • pair|You kept trying!|trying|Encouraging • learner, rise|1 / 1300|
One row is one directed take. See rig key for prerequisites. Numbers link to effects, 0 means none. Durations include preparation and return. Prioritize the child’s turn over completing any take.

## Gesture and dialogue   /   41–48

|Gesture|Action and rig|Scenario|Stroke cue|Face and aim|FX / ms|
|---|---|---|---|---|---|
|Dance|one lateral step and return • feet|Move to the rhythm?|opt-in beat|Playful • learner, sway|0 / 2200|
|Sway|hip transfer, low arms • feet|Sway like a tree.|sway|Calm • learner, sway|0 / 2400|
|Victory arc|relaxed fist draws upward arc • one|We solved it together.|solved|Proud • work, chin up|4 / 1250|
|Separate|divide group in two • pair|Sort by color.|sort|Concentrating • work, turn|16 / 1800|
|Join|bring groups to center • pair|Two plus one makes three.|plus|Recognizing • work, nod|6 / 1950|
|Balance|palms settle level • pair|Both sides are equal.|equal|Happy • hands, level|0 / 1750|
|Compare|alternate palm below examples • pair|Which has more?|more|Curious • work, tilt|0 / 1750|
|Circle|finger traces closed path • path|Round like a circle.|circle|Friendly • board, follow|12 / 2200|
One row is one directed take. See rig key for prerequisites. Numbers link to effects, 0 means none. Durations include preparation and return. Prioritize the child’s turn over completing any take.

## Gesture and dialogue   /   49–56

|Gesture|Action and rig|Scenario|Stroke cue|Face and aim|FX / ms|
|---|---|---|---|---|---|
|Triangle|three strokes, corner holds • path|Three sides make a triangle.|sides|Concentrating • board, follow|12 / 2700|
|Write letter|trace taught stroke order • path|Draw the letter A.|A|Attentive • board, follow|7 / 2450|
|Syllables|vertical pulse per syllable • one|Listen to mango.|man-go|Playful • learner, nod|0 / 1450|
|Sequence|three shelf placements • path|Wash, dry, put away.|three verbs|Concentrating • board, follow|11 / 2800|
|Reveal|uncover prop with flourish • target|Behind the card is…|reveal|Mischievous • prop, tilt|14 / 1500|
|Own mistake|touch chest then palm out • guard|Oops, I mixed those up.|oops|Embarrassed • work, dip|0 / 1200|
|Settle|palms lower slowly • pair|Take your time.|time|Caring • learner, exhale|0 / 1850|
|Thank|hand near heart • guard|Thanks for explaining.|thanks|Grateful • learner, bow|0 / 1450|
One row is one directed take. See rig key for prerequisites. Numbers link to effects, 0 means none. Durations include preparation and return. Prioritize the child’s turn over completing any take.

## Gesture and dialogue   /   57–64

|Gesture|Action and rig|Scenario|Stroke cue|Face and aim|FX / ms|
|---|---|---|---|---|---|
|Pass turn|clear center with palm • one|Your turn if you like.|turn|Inviting • learner, lean back|0 / 1300|
|Repeat|one loop by replay icon • path|Want that again?|again|Friendly • control, tilt|0 / 1350|
|Hint frame|bracket clue without covering • pair|Notice the last digit.|last|Encouraging • board, turn|12 / 1650|
|Pattern|two low beats, one high • path|Short, short, long.|accents|Playful • board, follow|6 / 2300|
|Tally|pointer stops at each stroke • pointer|Count these marks.|tallies|Concentrating • board, follow|0 / 2600|
|Park stick|stick to board-side anchor • pointer|I’m listening.|turn end|Attentive • learner, relax|0 / 950|
|Rest offer|hand toward visible exit • target|We can stop here.|stop|Reassuring • control, lean back|0 / 1350|
|Quiet wait|relax fingers and elbows • rest|No answer yet.|wait threshold|Respectful pause • work, breathe|0 / 1600|
One row is one directed take. See rig key for prerequisites. Numbers link to effects, 0 means none. Durations include preparation and return. Prioritize the child’s turn over completing any take.

## Effects   /   1–9

|Effect|Use|Level / ms|Technique|Attention and still mode|
|---|---|---|---|---|
|1 Celebration dots|chosen milestone|low 600|8 pooled sprites near result|Still check, no center burst|
|2 Confetti|lesson end|mid 950|16 canvas-confetti scraps, medium cost|One burst outside text. Off in still mode|
|3 Sparkle|discovery|low 380|two alpha sprites|Fade once, static outline|
|4 Stars|strategy success|low 780|three instanced quads|By work, static star, no currency|
|5 Floating object|illustrate noun|low 1400|cached GLB arc, medium cost|Settle before prompt. Still prop|
|6 Numbers|count items|low 320 each|DOM glyph at anchor|Hold total, no distractor animation|
|7 Letter stroke|letter formation|low 1800|SVG path|Respect baseline. Still letter|
|8 Reaction icon|story humor|low 550|billboard atlas|Away from face. Omit during tests|
|9 Thought bubble|reasoning|low 900|vector opacity ramp|One concept. Use caption instead|
Expected marginal cost is low unless marked medium. Pool resources, avoid flashes and allow one effect at a time. Measure on the target GPU.

## Effects   /   10–18

|Effect|Use|Level / ms|Technique|Attention and still mode|
|---|---|---|---|---|
|10 Question mark|prediction|low 600|SVG by prompt|No countdown. Keep prompt|
|11 Illustration|story|mid 1600|layer planes, medium cost|Change one layer. Use still panel|
|12 Trace halo|pointing|low 800|SVG ring|Leave glyph visible. Static underline|
|13 Story prop|action|mid 2100|socket GLB, medium cost|Hide after phrase. Static image|
|14 Magic reveal|solution|low 480|masked fade|No flash. Instant swap|
|15 Hand dust|contact|low 300|four pooled sprites|Only visible hand. Disable trails|
|16 Sort objects|child tap|low 240|raycast and snap, medium cost|Keyboard option. Place instantly|
|17 Backdrop|chapter change|low 1100|lerp tint|Between tasks only. Fixed palette|
|18 Object exit|clear example|low 250|fade and unmount|After narration. Instant remove|
Expected marginal cost is low unless marked medium. Pool resources, avoid flashes and allow one effect at a time. Measure on the target GPU.

## Project shortlist   /   1–8

|Official GitHub|Stack / fit|Signal / code|Application and tradeoff|/10|
|---|---|---|---|---|
|1 [mrdoob/three.js](https://github.com/mrdoob/three.js) [demo](https://threejs.org/examples/webgl_morphtargets_face.html)|JS/WebGL W1|2026-12-24 MIT|Skin and morph mixer already here. Profile draw calls.|10|
|2 [pmndrs/react-three-fiber](https://github.com/pmndrs/react-three-fiber)|TS/React W1|2026-12-08 MIT|Own frame order. Avoid React state per tick.|10|
|3 [pmndrs/drei](https://github.com/pmndrs/drei)|TS/R3F W1|2026-12-08 MIT|GLB cache simplifies loading. Clone mutable rigs.|9|
|4 [KhronosGroup/glTF-Blender-IO](https://github.com/KhronosGroup/glTF-Blender-IO)|Python/Blender D2|2026-12-15* Apache-2.0|Inspect export of shape keys. Bake constraints.|9|
|5 [KhronosGroup/glTF-Validator](https://github.com/KhronosGroup/glTF-Validator) [demo](https://github.khronos.org/glTF-Validator/)|Dart/WASM T1|2026-11-24 Apache-2.0|Schema check in CI. Cannot see intersections.|9|
|6 [donmccurdy/glTF-Transform](https://github.com/donmccurdy/glTF-Transform) [demo](https://gltf.report/)|TS/Node T2|2026-12-18 MIT|Inspect and prune. Protect named targets.|9|
|7 [blender/blender](https://github.com/blender/blender)|C++/Python D2|2026-12-25 GPL-2+|Correct eyelid weights. Needs artist.|9|
|8 [zeux/meshoptimizer](https://github.com/zeux/meshoptimizer)|C++/WASM T2|2026-12-23 MIT|Compact animated meshes. Decoder and precision tests.|8|
First 15 are the investigation order. See directory key for browser, hardware, rights and readiness. * Public page timestamp only. No confirmed latest commit for starred entries.

## Project shortlist   /   9–16

|Official GitHub|Stack / fit|Signal / code|Application and tradeoff|/10|
|---|---|---|---|---|
|9 [DanielSWolf/rhubarb-lip-sync](https://github.com/DanielSWolf/rhubarb-lip-sync)|C++/CLI T1|2026-12-12 MIT|Retain existing timed mouth cues. Hindi needs review.|8|
|10 [BabylonJS/Spector.js](https://github.com/BabylonJS/Spector.js)|TS/WebGL W1|2026-12-07* MIT|Inspect redundant render passes. Capture overhead.|8|
|11 [catdad/canvas-confetti](https://github.com/catdad/canvas-confetti) [demo](https://catdad.github.io/canvas-confetti/)|JS/Canvas B1|2025-10-25* ISC|Bound celebration size. Disable motion on request.|8|
|12 [pmndrs/math](https://github.com/pmndrs/math)|TS/Three B1|2026-12-24 MIT|Damp gaze vectors. Avoid smoothing consonants.|8|
|13 [met4citizen/HeadAudio](https://github.com/met4citizen/HeadAudio) [demo](https://met4citizen.github.io/HeadAudio/)|JS/audio B3|2026-12-22 MIT|Test audio fallback. English model needs local validation.|7|
|14 [wass08/wawa-lipsync](https://github.com/wass08/wawa-lipsync) [demo](https://wawa-lipsync.wawasensei.dev/)|TS/audio B2|2025-11-07* MIT|Low latency viseme prototype. Noise sensitivity.|7|
|15 [met4citizen/TalkingHead](https://github.com/met4citizen/TalkingHead) [demo](https://met4citizen.github.io/TalkingHead/)|JS/Three W3|2026-12-20 MIT|Study scheduling. Different facial contract.|7|
|16 [lo-th/fullik](https://github.com/lo-th/fullik) [demo](https://lo-th.github.io/fullik/)|JS/IK B3|2026-12-18* MIT|Chain reach reference. Verify joint limits.|6|
First 15 are the investigation order. See directory key for browser, hardware, rights and readiness. * Public page timestamp only. No confirmed latest commit for starred entries.

## Project shortlist   /   17–24

|Official GitHub|Stack / fit|Signal / code|Application and tradeoff|/10|
|---|---|---|---|---|
|17 [jsantell/THREE.IK](https://github.com/jsantell/THREE.IK)|JS/Three B3|2021-10-27* MIT|Study solvers. Legacy peer risk.|4|
|18 [gkjohnson/three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh)|JS/Three W2|2026-12-17* MIT|Fast prop ray tests. Refit deformed geometry.|7|
|19 [pmndrs/meshline](https://github.com/pmndrs/meshline)|TS/Three W1|2024-06-03* MIT|Trace board strokes. Control overdraw.|6|
|20 [FarazzShaikh/THREE-CustomShaderMaterial](https://github.com/FarazzShaikh/THREE-CustomShaderMaterial)|TS/GLSL W2|2025-10-12* MIT|Skin tint with PBR. Shader version coupling.|6|
|21 [pmndrs/postprocessing](https://github.com/pmndrs/postprocessing) [demo](https://pmndrs.github.io/postprocessing/public/demo/)|JS/WebGL W2|2026-12-23 Zlib|Selective grading. Extra targets.|6|
|22 [pmndrs/react-postprocessing](https://github.com/pmndrs/react-postprocessing)|TS/R3F W2|2026-10-21 MIT|Composable effects. Check peer versions.|6|
|23 [dimforge/rapier](https://github.com/dimforge/rapier)|Rust/WASM B3|2026-11-01 Apache-2.0|Prop contacts. Excess for two springs.|5|
|24 [pmndrs/react-three-rapier](https://github.com/pmndrs/react-three-rapier)|TS/R3F B3|2026-10-12 MIT|React physics bindings. Additional clock.|5|
First 15 are the investigation order. See directory key for browser, hardware, rights and readiness. * Public page timestamp only. No confirmed latest commit for starred entries.

## Project shortlist   /   25–32

|Official GitHub|Stack / fit|Signal / code|Application and tradeoff|/10|
|---|---|---|---|---|
|25 [pmndrs/react-spring](https://github.com/pmndrs/react-spring)|TS/React B2|2026-12-14* MIT|Ease UI rewards. Avoid competing pose writes.|6|
|26 [motiondivision/motion](https://github.com/motiondivision/motion)|TS/DOM B1|2026-12-15* MIT|Animate captions. Keep outside skeleton.|6|
|27 [TweenJS/tween.js](https://github.com/TweenJS/tween.js)|TS/JS B1|2026-11-17* MIT|Simple envelopes. Manual cancellation.|6|
|28 [yomotsu/camera-controls](https://github.com/yomotsu/camera-controls)|TS/Three W2|2026-02-02* MIT|Review orbit poses. Lock teaching camera.|5|
|29 [tsparticles/tsparticles](https://github.com/tsparticles/tsparticles)|TS/Canvas B2|2026-11-18* MIT|Configurable stars. Heavy presets.|5|
|30 [Alchemist0823/three.quarks](https://github.com/Alchemist0823/three.quarks) [demo](https://www.quarks.art/)|TS/Three W2|2026-11-16* MIT|Spatial particles. More batching work.|6|
|31 [KhronosGroup/glTF-Sample-Viewer](https://github.com/KhronosGroup/glTF-Sample-Viewer) [demo](https://github.khronos.org/glTF-Sample-Viewer-Release/)|JS/WebGL W1|2026-12-20* Apache-2.0|Compare materials. Different lighting.|8|
|32 [KhronosGroup/glTF-Sample-Assets](https://github.com/KhronosGroup/glTF-Sample-Assets)|glTF/assets T1|2026-12-14* mixed|Regression fixtures. Check each asset.|7|
First 15 are the investigation order. See directory key for browser, hardware, rights and readiness. * Public page timestamp only. No confirmed latest commit for starred entries.

## Project shortlist   /   33–40

|Official GitHub|Stack / fit|Signal / code|Application and tradeoff|/10|
|---|---|---|---|---|
|33 [google/model-viewer](https://github.com/google/model-viewer) [demo](https://modelviewer.dev/editor/)|TS/WebGL W1|2026-12-23* Apache-2.0|Quick mobile review. Separate viewer.|7|
|34 [CesiumGS/gltf-pipeline](https://github.com/CesiumGS/gltf-pipeline)|JS/Node T2|2026-06-23* Apache-2.0|Batch conversions. Validate extras.|6|
|35 [google/draco](https://github.com/google/draco)|C++/WASM T2|2026-12-02 Apache-2.0|Compress mesh. Decode startup.|6|
|36 [KhronosGroup/KTX-Software](https://github.com/KhronosGroup/KTX-Software)|C++/KTX T2|2026-12-23 mixed|Texture container tools. No textures here.|6|
|37 [BinomialLLC/basis_universal](https://github.com/BinomialLLC/basis_universal)|C++/WASM T2|2026-12-24 Apache-2.0|Transcode maps. Check color errors.|6|
|38 [mrdoob/stats.js](https://github.com/mrdoob/stats.js)|JS/DOM B1|2024-10-11* MIT|Frame monitor. No GPU attribution.|7|
|39 [utsuboco/r3f-perf](https://github.com/utsuboco/r3f-perf)|TS/R3F W1|2024-11-08* MIT|Inspect calls. Remove overlay before capture.|7|
|40 [google/filament](https://github.com/google/filament)|C++/PBR W3|2026-12-23* Apache-2.0|Material reference. Engine migration.|5|
First 15 are the investigation order. See directory key for browser, hardware, rights and readiness. * Public page timestamp only. No confirmed latest commit for starred entries.

## Project shortlist   /   41–48

|Official GitHub|Stack / fit|Signal / code|Application and tradeoff|/10|
|---|---|---|---|---|
|41 [BabylonJS/Babylon.js](https://github.com/BabylonJS/Babylon.js) [demo](https://playground.babylonjs.com/)|TS/WebGL W3|2026-12-26 Apache-2.0|Strong animation groups. Rewrite cost.|4|
|42 [pixiv/three-vrm](https://github.com/pixiv/three-vrm)|TS/Three W3|2026-12-22 MIT|Spring bones. Needs VRM mapping.|6|
|43 [vrm-c/vrm-specification](https://github.com/vrm-c/vrm-specification)|VRM/schema T2|2026-10-02* review|Expression masks reference. Metadata work.|5|
|44 [vrm-c/UniVRM](https://github.com/vrm-c/UniVRM)|C#/Unity D3|2026-12-09* MIT|VRM comparison. Unity dependency.|3|
|45 [makehumancommunity/makehuman](https://github.com/makehumancommunity/makehuman)|Python/Qt D3|2024-08-19 AGPL|Base mesh. Identity drift.|3|
|46 [animate1978/MB-Lab](https://github.com/animate1978/MB-Lab)|Python/Blender D3|2024-07-21 archived GPL|Archived human tool. Add-on risk.|2|
|47 [google-ai-edge/mediapipe](https://github.com/google-ai-edge/mediapipe)|C++/JS B3|2026-12-25 Apache-2.0|Adult reference capture. No child camera.|5|
|48 [yeemachine/kalidokit](https://github.com/yeemachine/kalidokit)|TS/landmarks B3|2025-08-18 MIT|Landmark rig bridge. Calibration drift.|4|
First 15 are the investigation order. See directory key for browser, hardware, rights and readiness. * Public page timestamp only. No confirmed latest commit for starred entries.

## Project shortlist   /   49–56

|Official GitHub|Stack / fit|Signal / code|Application and tradeoff|/10|
|---|---|---|---|---|
|49 [microsoft/onnxruntime](https://github.com/microsoft/onnxruntime)|C++/JS B3|2026-12-26 MIT|WASM inference fallback. Model cost.|6|
|50 [NVIDIA/Audio2Face-3D-SDK](https://github.com/NVIDIA/Audio2Face-3D-SDK)|C++/CUDA G3|2025-08-28 MIT|Rich face coefficients. NVIDIA and weights.|4|
|51 [microsoft/cognitive-services-speech-sdk-js](https://github.com/microsoft/cognitive-services-speech-sdk-js)|TS/Speech S3|2026-12-15* review|Vendor cues. Audio pipeline dependency.|3|
|52 [EvelynFan/FaceFormer](https://github.com/EvelynFan/FaceFormer)|Python/Torch G3|2022-03-23* MIT|Sequence motion. Needs vertex retarget.|4|
|53 [Doubiiu/CodeTalker](https://github.com/Doubiiu/CodeTalker)|Python/Torch G3|2023-09-20* MIT|Discrete prior. Identity calibration.|4|
|54 [TimoBolkart/voca](https://github.com/TimoBolkart/voca)|Python/TensorFlow G3|2024-08-20* review|Speaker variation. Template dependency.|3|
|55 [TimoBolkart/TF_FLAME](https://github.com/TimoBolkart/TF_FLAME)|Python/TensorFlow G3|2022-12-30* review|Parametric heads. Separate FLAME terms.|3|
|56 [YadiraF/DECA](https://github.com/YadiraF/DECA)|Python/Torch G3|2023-02-22* research-only|Detail recovery. No product clearance.|2|
First 15 are the investigation order. See directory key for browser, hardware, rights and readiness. * Public page timestamp only. No confirmed latest commit for starred entries.

## Project shortlist   /   57–60

|Official GitHub|Stack / fit|Signal / code|Application and tradeoff|/10|
|---|---|---|---|---|
|57 [haiyangliu0/character-policy](https://github.com/haiyangliu0/character-policy)|Python/Torch G3|2026-11-02 review|Gesture masks. Data rights and rig mismatch.|4|
|58 [facebookresearch/pytorch3d](https://github.com/facebookresearch/pytorch3d)|Python/Torch G3|2026-12-23* BSD|Differentiable fitting. Offline only here.|4|
|59 [facebookresearch/momentum](https://github.com/facebookresearch/momentum)|C++/Python D3|2026-12-23* MIT|Skeletal optimization. Native integration.|5|
|60 [guillaumeblanc/ozz-animation](https://github.com/guillaumeblanc/ozz-animation)|C++/native N3|2026-08-01* MIT|Efficient pose sampling. Runtime bridge.|5|
First 15 are the investigation order. See directory key for browser, hardware, rights and readiness. * Public page timestamp only. No confirmed latest commit for starred entries.

## Publications   /   1–6

|Source and year|Idea and practical use|Path / code|
|---|---|---|
|1 [2014 Baby schema in human and animal faces induces cuteness perception and gaze allocation in children](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2014.00411/full)|Static faces drew different attention. Test softer cheeks without inferring learning.|Design / ?|
|2 [2011 Categorical perception of emotional facial expressions in preschoolers](https://pubmed.ncbi.nlm.nih.gov/21601218/)|Happy and sad boundaries suggest distinct apex poses before subtle blends.|Design / ?|
|3 [2009 Influence of intensity on children’s sensitivity to happy, sad, and fearful facial expressions](https://pubmed.ncbi.nlm.nih.gov/19124135/)|Age changes threshold. Test each intensity at phone scale.|Design / ?|
|4 [2014 Children's ability to recognize emotions from partial and complete facial expressions](https://pubmed.ncbi.nlm.nih.gov/25271818/)|Check eye and mouth readability separately behind glasses and moustaches.|Design / ?|
|5 [2017 Seven- to 11-Year-Olds’ Developing Ability to Recognize Natural Facial Expressions of Basic Emotions](https://pubmed.ncbi.nlm.nih.gov/28504585/)|Natural emotions differ in difficulty. Pair subtle cues with words.|Design / ?|
|6 [2007 Differences between children and adults in the recognition of enjoyment smiles](https://pubmed.ncbi.nlm.nih.gov/17484588/)|Cue weighting changes. Move cheeks and mouth together.|Design / ?|
Design = high feasibility, no runtime hardware. Rig = adapt offline or with CPU curves on integrated graphics. GPU = research reproduction likely needs a workstation, low direct fit. ? Code unverified. References include abstracts and preprints. Related code may differ from published work.

## Publications   /   7–12

|Source and year|Idea and practical use|Path / code|
|---|---|---|
|7 [1994 Children’s emotional associations with colors](https://pubmed.ncbi.nlm.nih.gov/8021626/)|Associations vary. Add symbols to color feedback.|Design / ?|
|8 [2024 The golden ratio—dispelling the myth](https://link.springer.com/article/10.1186/s40902-024-00411-2)|No universal beauty template. Retain individual spacing.|Design / ?|
|9 [2014 Visual environment, attention allocation, and learning in young children: When too much of a good thing may be bad](https://pubmed.ncbi.nlm.nih.gov/24855019/)|Decorated classrooms distracted kindergarteners. Test quiet backgrounds on screen.|Design / ?|
|10 [2017 Hand Gesture and Mathematics Learning: Lessons From an Avatar](https://pubmed.ncbi.nlm.nih.gov/27128822/)|Animated hand cues can support math. Compare matched grouping clips.|Design / ?|
|11 [2014 From Action to Abstraction: Using the Hands to Learn Math](https://www.psychologicalscience.org/journals/psychological-science/0956797613518351/)|Learner gesture can support transfer. Invite optional imitation.|Design / ?|
|12 [2005 Children learn when their teacher's gestures and speech differ](https://pubmed.ncbi.nlm.nih.gov/15686572/)|Hands can add complementary information. Show grouping while naming totals.|Design / ?|
Design = high feasibility, no runtime hardware. Rig = adapt offline or with CPU curves on integrated graphics. GPU = research reproduction likely needs a workstation, low direct fit. ? Code unverified. References include abstracts and preprints. Related code may differ from published work.

## Publications   /   13–18

|Source and year|Idea and practical use|Path / code|
|---|---|---|
|13 [1998 Praise for intelligence can undermine children’s motivation and performance](https://pubmed.ncbi.nlm.nih.gov/9686450/)|Use specific strategy feedback. Avoid identity judgements.|Design / ?|
|14 [2014 Skype me! Socially contingent interactions help toddlers learn language](https://pubmed.ncbi.nlm.nih.gov/24112079/)|Younger sample. Test contingent turn response separately.|Design / ?|
|15 [2021 Preschoolers' choices of television characters as sources of information: Effects of character type, format, and topic domain](https://pubmed.ncbi.nlm.nih.gov/33227589/)|Source preferences depend on task. Explain the teacher’s role.|Design / ?|
|16 [2018 Social robots for education: A review](https://pubmed.ncbi.nlm.nih.gov/33141719/)|Embodiment and social behavior interact. Screen transfer uncertain.|Design / ?|
|17 [2017 Child-Robot Interactions for Second Language Tutoring to Preschool Children](https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2017.00073/full)|Coordinate pointing with shared objects. Physical tutor context.|Design / ?|
|18 [2015 To Stylize or Not to Stylize? The Effect of Shape and Material Stylization on the Perception of Computer-Generated Faces](https://ls7-gv.cs.tu-dortmund.de/publications/2015-stylize.pdf)|Shape and material both matter. Compare matched finishes.|Design / ?|
Design = high feasibility, no runtime hardware. Rig = adapt offline or with CPU curves on integrated graphics. GPU = research reproduction likely needs a workstation, low direct fit. ? Code unverified. References include abstracts and preprints. Related code may differ from published work.

## Publications   /   19–24

|Source and year|Idea and practical use|Path / code|
|---|---|---|
|19 [1987 Principles of Traditional Animation Applied to 3D Computer Animation](https://graphics.cs.cmu.edu/nsp/course/15-464/Fall05/papers/lasseter.pdf)|Stage poses around readable extremes. Ease transitions.|Design / ?|
|20 [1998 Subdivision Surfaces in Character Animation](https://graphics.pixar.com/library/Geri/paper.pdf)|Smooth a sparse control cage offline. Export evaluated geometry.|Rig / ?|
|21 [2008 Geometric Skinning with Approximate Dual Quaternion Blending](https://users.cs.utah.edu/~ladislav/dq/)|Preserve twist volume. Use author code as reference for corrective bakes.|Rig / Author page|
|22 [2012 Physically Based Shading at Disney](https://www.disneyanimation.com/publications/physically-based-shading-at-disney/)|Control broad lobes with artist parameters. Approximate with roughness.|Rig / ?|
|23 [2002 Eyes Alive](https://www.cis.upenn.edu/~badler/papers/EyesAlive.pdf)|Model gaze jumps statistically. Sample purposeful holds.|Rig / ?|
|24 [2014 A Survey of Eye and Gaze Animation for Virtual Agents and Artificial Systems](https://diglib.eg.org/server/api/core/bitstreams/e2b46f0d-fdf7-4fe1-b2f2-e52c5142e679/content)|Separate visual aim and social meaning. Combine eyes and head.|Rig / ?|
Design = high feasibility, no runtime hardware. Rig = adapt offline or with CPU curves on integrated graphics. GPU = research reproduction likely needs a workstation, low direct fit. ? Code unverified. References include abstracts and preprints. Related code may differ from published work.

## Publications   /   25–30

|Source and year|Idea and practical use|Path / code|
|---|---|---|
|25 [2014 Conversational Gaze Aversion for Humanlike Robots](https://graphics.cs.wisc.edu/Papers/2014/ATGM14/)|Timed glances communicate turn state. Compare with continuous stare.|Rig / ?|
|26 [2020 Realistic and Interactive Robot Gaze](https://la.disneyresearch.com/publication/realistic-and-interactive-robot-gaze/)|Layer attention and small movements. Drop sensors in this adaptation.|Rig / ?|
|27 [2016 The structure of Hindi stop consonants](https://pubmed.ncbi.nlm.nih.gov/27908037/)|Place and timing matter. Keep dental and retroflex lips subtle.|Design / ?|
|28 [2012 Dynamic Units of Visual Speech](https://la.disneyresearch.com/publication/dynamic-units-of-visual-speech/)|Model sequences instead of isolated poses. Author transition pairs.|Rig / ?|
|29 [2017 A Deep Learning Approach for Generalized Speech Animation](https://la.disneyresearch.com/publication/deep-learning-speech-animation/)|Neighbor phonemes inform curves. Approximate with lookahead.|GPU / ?|
|30 [2017 Audio-Driven Facial Animation by Joint End-to-End Learning of Pose and Emotion](https://research.nvidia.com/publication/2017-07_audio-driven-facial-animation-joint-end-end-learning-pose-and-emotion)|Condition motion on expressive style. Separate emotion from jaw.|GPU / ?|
Design = high feasibility, no runtime hardware. Rig = adapt offline or with CPU curves on integrated graphics. GPU = research reproduction likely needs a workstation, low direct fit. ? Code unverified. References include abstracts and preprints. Related code may differ from published work.

## Publications   /   31–36

|Source and year|Idea and practical use|Path / code|
|---|---|---|
|31 [2019 Capture, Learning, and Synthesis of 3D Speaking Styles](https://openaccess.thecvf.com/content_CVPR_2019/papers/Cudeiro_Capture_Learning_and_Synthesis_of_3D_Speaking_Styles_CVPR_2019_paper.pdf)|Speaker styles affect movement. VOCA reference for teacher profiles.|GPU / [Related code](https://github.com/TimoBolkart/voca)|
|32 [2019 Real-time Facial Surface Geometry from Monocular Video on Mobile GPUs](https://arxiv.org/abs/1907.06724)|Dense mobile tracking for adult reference. MediaPipe related.|GPU / [Related code](https://github.com/google-ai-edge/mediapipe)|
|33 [2020 Audio- and Gaze-driven Facial Animation of Codec Avatars](https://arxiv.org/abs/2008.05023)|Combine eyes with speech. Avoid identity capture.|GPU / ?|
|34 [2022 FaceFormer: Speech-Driven 3D Facial Animation With Transformers](https://openaccess.thecvf.com/content/CVPR2022/papers/Fan_FaceFormer_Speech-Driven_3D_Facial_Animation_With_Transformers_CVPR_2022_paper.pdf)|Long context drives vertices. Compare sequence stability.|GPU / [Related code](https://github.com/EvelynFan/FaceFormer)|
|35 [2023 CodeTalker: Speech-Driven 3D Facial Animation With Discrete Motion Prior](https://openaccess.thecvf.com/content/CVPR2023/papers/Xing_CodeTalker_Speech-Driven_3D_Facial_Animation_With_Discrete_Motion_Prior_CVPR_2023_paper.pdf)|Learn plausible motion units. Start with curated pose sets.|GPU / [Related code](https://github.com/Doubiiu/CodeTalker)|
|36 [2024 TalkingStyle: Personalized Speech-Driven 3D Facial Animation With Style Preservation](https://ieeexplore.ieee.org/abstract/document/10555000)|Separate style from content. Tune lip reach by teacher.|GPU / ?|
Design = high feasibility, no runtime hardware. Rig = adapt offline or with CPU curves on integrated graphics. GPU = research reproduction likely needs a workstation, low direct fit. ? Code unverified. References include abstracts and preprints. Related code may differ from published work.

## Publications   /   37–42

|Source and year|Idea and practical use|Path / code|
|---|---|---|
|37 [2025 Audio2Face-3D: Audio-driven Realistic Facial Animation For Digital Avatars](https://arxiv.org/abs/2508.16401)|Study streaming coefficients. Check SDK mapping first.|GPU / [Related code](https://github.com/NVIDIA/Audio2Face-3D-SDK)|
|38 [2021 Audio2Gestures: Generating Diverse Gestures From Speech Audio With Conditional Variational Autoencoders](https://openaccess.thecvf.com/content/ICCV2021/papers/Li_Audio2Gestures_Generating_Diverse_Gestures_From_Speech_Audio_With_Conditional_Variational_ICCV_2021_paper.pdf)|Separate shared timing and variation. Vary recovery arcs.|GPU / ?|
|39 [2022 BEAT: A Large-Scale Semantic and Emotional Multi-Modal Dataset for Conversational Gestures Synthesis](https://arxiv.org/abs/2203.05297)|Aligned annotations suggest gesture tags. Check performer rights.|GPU / [Related code](https://github.com/haiyangliu0/character-policy)|
|40 [2022 GestureMaster: Graph-based Speech-driven Gesture Generation](https://openreview.net/pdf/539a662ee7b60a49d719aa1cea6f3544e024f2f2.pdf)|Graph joins compatible gestures. Index exit poses.|Rig / ?|
|41 [2023 GestureDiffuCLIP: Gesture Diffusion Model with CLIP Latents](https://arxiv.org/abs/2303.14613)|Style guidance can change motion. Curate style tags.|GPU / ?|
|42 [2023 DiffuseStyleGesture: Stylized Audio-Driven Co-Speech Gesture Generation with Diffusion Models](https://arxiv.org/abs/2305.04919)|Condition on style and seed. Avoid repeated starts.|GPU / ?|
Design = high feasibility, no runtime hardware. Rig = adapt offline or with CPU curves on integrated graphics. GPU = research reproduction likely needs a workstation, low direct fit. ? Code unverified. References include abstracts and preprints. Related code may differ from published work.

## Publications   /   43–45

|Source and year|Idea and practical use|Path / code|
|---|---|---|
|43 [2024 EMAGE: Towards Unified Holistic Co-Speech Gesture Generation via Expressive Masked Audio Gesture Modeling](https://arxiv.org/abs/2401.00374)|Masked face and body synthesis. Study ownership boundaries with BEAT2.|GPU / [Related code](https://github.com/haiyangliu0/character-policy)|
|44 [2026 EchoAvatar: Real-time Generative Avatar Animation from Audio Streams](https://arxiv.org/abs/2605.28272)|Streaming intent conditioning. Compare cue delay before adoption.|GPU / ?|
|45 [2026 Super Star: Towards Streaming Real-time Interactive Agents for Digital Humans](https://arxiv.org/abs/2608.24909)|Causal history for continuity. Carry previous endpoint into next turn.|GPU / ?|
Design = high feasibility, no runtime hardware. Rig = adapt offline or with CPU curves on integrated graphics. GPU = research reproduction likely needs a workstation, low direct fit. ? Code unverified. References include abstracts and preprints. Related code may differ from published work.
