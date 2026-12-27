# Credits & Licenses

## Offline Bilingual Voices (Synthetic TTS)
- **Primary Model (Target Single-Voice Packs)**: [Maya 2 Native](https://huggingface.co/maya-research/maya2-native) (`maya-research/maya2-native`, **Apache 2.0 License**). Commercial app, Play Store, and YouTube use permitted.
- **Audio Codec Attribution**: Uses Kyutai **Mimi** codec (**CC-BY-4.0 License**). Attribution preserved in accordance with license terms.
- **Disclosure**: All teacher voices in this app are **AI-generated synthetic voices** (pre-rendered offline; zero runtime AI or live voice cloning is performed inside the app).
- **Legacy Interim Clips (being replaced)**: Earlier development builds included offline clips from Piper TTS (`hi_IN-rohan-medium`, MIT License) and Edge-TTS development previews; all shipped teacher packs are migrating to verified single-voice `maya2-native` packs.
- **Audio Processing**: Loudness-normalized offline (`-14 LUFS` target via `ffmpeg`) into static MP3 files in `public/audio/`. Zero browser `speechSynthesis` is used.

## 3D Models
- `public/models/{scientist,aryabhata,danda_sir,meethi_madam,gappu_robot,lab}.glb`: Procedurally generated original 3D models created via Blender Python API (`bpy`) with zero external assets.
