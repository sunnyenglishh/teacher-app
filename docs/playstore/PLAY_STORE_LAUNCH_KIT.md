# Nanhe Guru (`com.nanheguru.app`) — Google Play Store Launch Kit

> **Scope:** Strictly prepared from verified inspection of `D:\teacher-app`, `D:\android-toolchain`, and `https://nanheguru.in/privacy`.  
> **Status:** Release prep READY except for **signing keystore**, **`.gitignore` hardening**, and **privacy/branding updates** listed in Section 6 (Blockers). **No `.aab` uploaded yet.**

---

## 1. Play Console → "Create app" Exact Values

| Field | Exact Value |
| --- | --- |
| **App name** | `Nanhe Guru` |
| **Package name (Application ID)** | `com.nanheguru.app` |
| **Default language** | `English (India) – en-IN` |
| **Secondary localization (add under Store Listings)** | `Hindi (India) – hi-IN` |
| **App or game** | `App` |
| **Free or paid** | `Free` |
| **Category** | `Education` |
| **Tags (optional)** | `Education`, `Kids`, `Early learning` |
| **Privacy policy URL** | `https://nanheguru.in/privacy` *(live — HTTP 200 verified)* |
| **Store listing contact email** | *VERIFY / REPLACE* — repo currently uses `sunnyenglish.live@gmail.com` in `src/app/privacy/page.tsx` |
| **Website** | `https://nanheguru.in` |

> **Note:** `android/app/build.gradle` sets `applicationId "com.nanheguru.app"` (what Google Play uses), while internal Java `namespace` is still `com.sunnyenglish.teacher3d`. Safe for launch, recommended to rename later for cleanliness.

---

## 2. Ready-to-Paste Store Listing Copy

*(Verified zero `"AI"` hype claims, zero `"Sheru Bhai"` or copyrighted names, 100% factual to repo.)*

### 2A. English (`en-IN` — Default)

- **Title** (`28 / 30` chars):
  ```
  Nanhe Guru: 3D Kids Learning
  ```
- **Short description** (`76 / 80` chars):
  ```
  7 fun 3D teachers for kids: Math, Hindi, English, Science, Colors & writing.
  ```
- **Full description** (`< 4000` chars):
  ```
  Nanhe Guru is a joyful, safe, bilingual (Hindi & English) 3D learning app built for children aged 3 to 10. Kids learn Math, English, Hindi, Science, and Colors with 7 expressive 3D animated teachers in a playful classroom experience — with zero ads and zero distractions.

  MEET 7 FRIENDLY 3D TEACHERS
  • Scientist Uncle — Fun discoveries in the Science Lab
  • Aryabhata Ji — Calm, wise guidance in the Gurukul
  • Jadu Sir — Playful magic-wand teacher
  • Sweet Madam — Gentle, patient classroom guide
  • Gappu Robot — Chatty robot learning buddy
  • Guddi Elephant — Cheerful encouragement for every try
  • Sheru Sir — High-energy cheerleader who celebrates every win

  WHAT KIDS LEARN & DO
  • 5 Core Subjects: Math, English, Hindi, Science, and Colors
  • 300 Playable Levels across 10 colorful Worlds (3 Chapters × 10 Levels each)
    – Worlds 1–3 (Easy, ages 3–4)
    – Worlds 4–6 (Medium, ages 5–6)
    – Worlds 7–10 (Hard, ages 7–10)
  • 276+ curated questions plus interactive counting & procedural Math practice
  • Writing Slate: Guided stroke tracing for Numbers, English letters, and Hindi letters with 3-stage mastery saved on your device
  • Bilingual Audio: Switch smoothly between Hindi and English narration with offline-friendly cached audio shards and 3D lip-sync
  • Spaced Review & Gentle Feedback: Encourages kids to try again instead of punishing mistakes

  BUILT FOR KIDS & PARENTS (ZERO ADS)
  • 100% Ad-Free: Zero third-party ads, zero tracking SDKs, zero social links for kids
  • Privacy-First: Progress, stars, and slate mastery stay locally on your device. No email, phone number, photo, or location is collected
  • Parent Settings: Optional display name stays strictly on-device and is never sent to any server
  • Optional Voice Answer Mode is OFF by default and gated behind parental controls (note: Android build does not request microphone permission by default)

  Give your child a warm, playful companion for daily Hindi & English learning — with Nanhe Guru!
  ```

### 2B. Hindi (`hi-IN`)

- **Title** (`28 / 30` chars):
  ```
  नन्हे गुरु: 3D बच्चों का खेल
  ```
- **Short description** (`71 / 80` chars):
  ```
  7 मज़ेदार 3D टीचर: गणित, हिंदी, अंग्रेज़ी, विज्ञान, रंग और सुलेख सीखें।
  ```
- **Full description** (`< 4000` chars):
  ```
  नन्हे गुरु 3 से 10 साल के बच्चों के लिए एक सुरक्षित, मज़ेदार और द्विभाषी (हिंदी और अंग्रेज़ी) 3D लर्निंग ऐप है। इसमें बच्चे 7 प्यारे 3D एनिमेटेड टीचर्स के साथ गणित, अंग्रेज़ी, हिंदी, विज्ञान और रंग खेल-खेल में सीखते हैं — बिना किसी विज्ञापन (Zero Ads) के।

  7 मज़ेदार 3D टीचर से मिलें
  • वैज्ञानिक अंकल — साइंस लैब में रोचक सवाल
  • आर्यभट्ट जी — गुरुकुल में शांत और समझदार मार्गदर्शन
  • जादू सर — जादुई छड़ी वाले हँसमुख टीचर
  • मीठी मैडम — प्यारी और धीरज वाली टीचर
  • गप्पू रोबोट — बातूनी रोबोट दोस्त
  • गुड्डी हाथी — हर कोशिश पर हिम्मत बढ़ाने वाली दोस्त
  • शेरू सर — हर सही जवाब पर जोश भरा प्रोत्साहन

  बच्चे क्या सीखेंगे?
  • 5 मुख्य विषय: गणित, अंग्रेज़ी, हिंदी, विज्ञान और रंग
  • 10 दुनिया × 3 अध्याय × 10 स्तर = 300 खेलने लायक लेवल
    – दुनिया 1–3 (आसान, 3–4 साल)
    – दुनिया 4–6 (मध्यम, 5–6 साल)
    – दुनिया 7–10 (कठिन, 7–10 साल)
  • 276+ चुने हुए सवाल और गिनती व गणित का रोचक अभ्यास
  • सुलेख स्लेट (Writing Slate): अंक, अंग्रेज़ी अक्षर और हिंदी अक्षर लिखने का अभ्यास (प्रगति डिवाइस में सुरक्षित रहती है)
  • हिंदी और अंग्रेज़ी ऑडियो: स्पष्ट आवाज़, 3D लिप-सिंक और ऑफ़लाइन-फ्रेंडली कैश्ड ऑडियो शार्ड्स
  • प्यार से सीखना: गलत जवाब पर डाँट नहीं, फिर से कोशिश करने की हिम्मत

  माता-पिता के लिए पूरी तरह सुरक्षित
  • बिल्कुल विज्ञापन-मुक्त: कोई थर्ड-पार्टी विज्ञापन नहीं, कोई ट्रैकिंग SDK नहीं, कोई सोशल मीडिया लिंक नहीं
  • गोपनीयता पहले: स्टार्स, प्रगति और सुलेख अभ्यास केवल आपके डिवाइस में सेव रहते हैं। कोई ईमेल, फ़ोन नंबर, फ़ोटो या लोकेशन नहीं लिया जाता
  • पेरेंट सेटिंग्स: वैकल्पिक नाम केवल डिवाइस पर रहता है, सर्वर पर नहीं भेजा जाता
  • Android ऐप में माइक्रोफ़ोन, कैमरा, कॉन्टैक्ट्स या लोकेशन की अनुमति नहीं माँगी जाती

  रोज़ाना हिंदी और अंग्रेज़ी सीखने को मज़ेदार बनाएँ — नन्हे गुरु के साथ!
  ```

---

## 3. Data Safety Form — Verified Exact Answers

> **Audit basis:** Inspected all `src/` files, `src/lib/backendClient.ts`, `src/lib/useMicAnswer.ts`, `src/components/BugReportModal.tsx`, `backend/src/routes/{progress,reports,stt}.routes.js`, and `manifest-merger-debug-report.txt`.  
> **Critical nuance:** Although the *default* production build without `NEXT_PUBLIC_BACKEND_URL` makes **zero backend sync calls** (all progress stays in `localStorage`), the codebase **does** include optional backend endpoints (`/api/progress`, `/api/reports`, `/api/stt`) that activate if `NEXT_PUBLIC_BACKEND_URL` is configured at build time! Declare truthfully based on whether that backend is enabled on `https://nanheguru.in`:

### Case A — If `NEXT_PUBLIC_BACKEND_URL` is **NOT** set on production `https://nanheguru.in` *(verified no `.env*` exists locally; confirm in Vercel Dashboard before submitting!)*:
- **Does your app collect or share any of the required user data types?** → `No`
- **No data collected** (only local on-device `localStorage`: progress, stars, streak, slate mastery, language, optional display name, queued bug reports).
- **Android permissions in merged APK:** ONLY `android.permission.INTERNET` (+ AndroidX internal `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`). Zero `RECORD_AUDIO`, `CAMERA`, `ACCESS_FINE_LOCATION`, `READ_CONTACTS`, `AD_ID`.

### Case B — If `NEXT_PUBLIC_BACKEND_URL` **IS** set on production `https://nanheguru.in`:
- **Does your app collect or share any of the required user data types?** → `Yes` (Collected only — **NOT shared** with third parties, **NOT sold**)
- **Is all data encrypted in transit?** → `Yes` (HTTPS; `cleartext: false`)
- **Can users request data deletion?** → Declare via email contact if anonymous `kid_...` IDs are stored in DB.
- **Data types to declare (strictly optional / non-PII):**
  | Category | Data Type | Collected? | Shared? | Purpose | Ephemeral? |
  | --- | --- | --- | --- | --- | --- |
  | **Device or other IDs** | Device or other IDs (`kid_<random>`) | Yes | No | App functionality | No |
  | **App activity** | App interactions (quiz category, correct/streak, sticker) | Yes | No | App functionality | No |
  | **App info and performance** | Diagnostics / Other (user-submitted bug report text + teacher/lang/Q#/screen/appVersion) | Yes *(optional — user initiated)* | No | App functionality / Bug fixes | No |
  | **Audio** | Voice or sound recordings *(only if Sarvam STT proxy `/api/stt` enabled)* | **Yes (processed ephemerally in memory; never saved/logged)** — note Android WebView currently does NOT declare `RECORD_AUDIO` | No *(Wait: Sarvam AI processes audio as a service provider — disclose in Data Safety & Privacy Policy!)* | App functionality | **Yes** |
- **Zero collected:** Name (strictly `localStorage`), Email, Phone, Address, Photos/Videos, Location, Contacts, Financial info, Web browsing, Advertising ID.

> **Action before submitting Data Safety:** Check Vercel env vars for `nanheguru.in` to confirm whether `NEXT_PUBLIC_BACKEND_URL` and `SARVAM_API_KEY` are set, then pick **Case A** or **Case B**. Also verify if you want Bug Reports sent only if backend is live.

---

## 4. Target Audience, Families Policy & Content Rating (IARC)

### Target Audience & Content
- **Target age groups:** Check **`5 and under`**, **`6–8`**, **`9–12`** *(covers **Ages 3–10**; note Play Console age buckets include 9–12 — ensure content & privacy remain suitable for all selected groups)*.
- **Designed for Families / Teacher Approved:** Eligible (zero ads, zero in-app purchases, educational, age-appropriate).
- **Could your store listing unintentionally appeal to children?** → Intentionally appeals to children (**Yes, primary audience is children**).
- **Ads declaration:** **`No, my app does not contain ads.`** *(Verified: 0 ad SDKs in `package.json` or `src/`, 0 `AD_ID` permission.)*
- **App access:** `All functionality is available without special access` *(no login wall required)*.
- **Government apps / Financial / Health / News / COVID:** `No` to all.

### Content Rating (IARC Questionnaire)
- **Category:** `Reference, News, or Educational` *(or `Utility, Productivity, Communication, or Other` if Edu routes there — IARC selects educational app tier)*.
- **Violence / Fear / Sexual content / Profanity / Controlled substances / Gambling:** **`No`** to all.
- **User interaction / Sharing user info / Digital purchases / Location sharing:** **`No`** to all.
- **Expected rating:** `Everyone` (ESRB) / `PEGI 3` / `Rated for 3+` (India/IARC).

### WebView / Minimum Functionality Check
- `capacitor.config.ts` sets `server.url: "https://nanheguru.in"` with `errorPath: "index.html"` (`cap-web/index.html` offline fallback).
- Google Play allows Capacitor/WebView apps provided they offer engaging, responsive, app-like experience (3D WebGL classroom, native status bar, splash screen, offline error fallback, smooth back button via `@capacitor/app`).
- **Minor fix recommended:** `cap-web/index.html` line 10 still has `<title>3D Teacher</title>` — update to `<title>Nanhe Guru</title>`.

---

## 5. Graphics & Store Assets Checklist

| Asset | Required Spec | Current Status / Candidate |
| --- | --- | --- |
| **App Icon (Play Store)** | `512 × 512 px`, PNG (32-bit, no transparency recommended), max 1 MB | **Two candidates ready — pick ONE:**<br>1. **3D Clay Icon:** `C:\Users\Admin\.gemini\antigravity\brain\5ecac9c6-8436-48b2-915e-4e1b15e5352a\nanhe_guru_icon_1798782112084.jpg` *(1024×1024 JPG, 467 KB — needs resize/convert to 512×512 PNG before upload)*<br>2. **Vector/SVG Export:** `C:\Users\Admin\.gemini\antigravity\brain\5ecac9c6-8436-48b2-915e-4e1b15e5352a\scratch\claude_brand\icon-play-512.png` *(512×512 PNG, 33 KB — upload-ready size)*<br>*(Also check existing `D:\teacher-app\public\icons\icon-512.png` — 512×512 PNG, 480 KB)* |
| **Launcher Icons (Android APK)** | Adaptive icon (`mipmap-*`) + `ic_launcher_round` | Currently present in `android/app/src/main/res/mipmap-*` — **regenerate with chosen final icon before building release `.aab`!** |
| **Feature Graphic** | `1024 × 500 px`, PNG or JPEG (24-bit, no alpha), max 15 MB | **MISSING — Create before launch.** Recommended composition: dark navy gradient (`#0c1220` → `#182747`), 3–4 friendly 3D teachers (e.g., Sheru Sir, Guddi, Sweet Madam, Scientist Uncle), bold text `"Nanhe Guru"`, tagline `"7 3D Teachers • Hindi & English • Zero Ads"`. Keep key text/faces inside center safe zone (`~800×350`). |
| **Phone Screenshots** | 4–8 images (`1080 × 1920` portrait or `390×844` upscaled 2–3×; min side 320 px, max 3840 px, aspect ratio ≤ 2:1) | **MISSING — Capture 6–8 crisp screenshots at `1080×1920` (9:16):**<br>1. Start screen / Teacher picker showing all 7 teachers<br>2. World Map (10 Worlds / 300 Levels)<br>3. Live 3D Science Lab lesson (Scientist Uncle + question)<br>4. Live 3D Gurukul or Math lesson (Aryabhata Ji / Counting Tray)<br>5. Writing Slate (Hindi/English/Number tracing)<br>6. Reward/celebration screen (stars & streak, e.g., Sheru Sir / Guddi)<br>7. Bilingual toggle (English + Hindi) / Parent Settings (`Zero Ads`)<br>8. Optional: Guddi Elephant or Gappu Robot classroom |
| **Tablet Screenshots (optional, recommended)** | 7-inch / 10-inch (`16:9` or `16:10`) | Optional — capture if targeting `Teacher Approved` tablet visibility |
| **Promo Video (optional)** | YouTube link (unlisted/public, landscape) | Optional — 30s screen recording with zero ads |

---

## 6. Release Readiness Audit Summary & Blockers

### What is READY ✅
- **Android Toolchain (`D:\android-toolchain`):**
  - `jdk21` — Temurin `21.0.13.1` LTS (`D:\android-toolchain\jdk21`) — matches `capacitor.build.gradle` `JavaVersion.VERSION_21`! (`keytool.exe` present)
  - `android-sdk` — `platforms\android-35` present, `build-tools\35.0.0` & `34.0.0`, `cmdline-tools\latest`, `platform-tools`, licenses accepted.
  - Gradle cache exists at `D:\android-toolchain\gradle-home`.
- **Android Config (`D:\teacher-app\android`):**
  - `applicationId = "com.nanheguru.app"`
  - `compileSdkVersion = 35`, `targetSdkVersion = 35` *(meets Google Play API 35 requirement!)*, `minSdkVersion = 23`
  - `versionCode = 1`, `versionName = "1.0"`
  - `cleartext: false`, `allowMixedContent: false`, `webContentsDebuggingEnabled: false`
  - Merged APK permissions: **ONLY `android.permission.INTERNET`** (+ AndroidX `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`). **ZERO** ad, location, camera, contacts, storage, or mic permissions!
  - Plugins: `@capacitor/app`, `@capacitor/splash-screen`, `@capacitor/status-bar` (all clean, zero ad/tracking SDKs).
  - Live privacy URL `https://nanheguru.in/privacy` returns **HTTP 200**.
  - Existing debug APK (`D:\teacher-app\3D-Teacher-debug.apk`, ~4.07 MB) proves the Capacitor Android pipeline builds cleanly.

### Blockers / Must-Fix Before Play Store Release ❌
1. **No Release Keystore or `signingConfigs` yet:**
   - Neither `*.jks`/`*.keystore` nor `key.properties` exists in `D:\teacher-app`.
   - `android/app/build.gradle` has no `signingConfigs.release` block.
2. **`.gitignore` Security Gap (MUST FIX before creating keystore!):**
   - Root `D:\teacher-app\.gitignore` does **NOT** ignore `*.keystore`, `*.jks`, or `key.properties`.
   - `D:\teacher-app\android\.gitignore` has `#*.jks` and `#*.keystore` **commented out** and does NOT list `key.properties`!
3. **Global Env Vars Point to JDK 11 / Missing `ANDROID_HOME`:**
   - Machine `JAVA_HOME` is `C:\Program Files\Eclipse Adoptium\jdk-11.0.25.9-hotspot`, and `ANDROID_HOME`/`ANDROID_SDK_ROOT` are unset.
   - `D:\teacher-app\android\local.properties` does **NOT** exist.
   - Build commands MUST explicitly set `JAVA_HOME=D:\android-toolchain\jdk21`, `ANDROID_HOME=D:\android-toolchain\android-sdk`, `GRADLE_USER_HOME=D:\android-toolchain\gradle-home` (or add `sdk.dir=D\:\\android-toolchain\\android-sdk` to gitignored `local.properties`).
4. **Privacy Policy Branding & Support Email (`src/app/privacy/page.tsx`):**
   - Currently titled **`Privacy Policy — 3D टीचर`** and body says **`3D टीचर (3D Teacher Kids Learning App)`** instead of **`Nanhe Guru`**.
   - Contact email is **`sunnyenglish.live@gmail.com`** — confirm whether you want this real inbox on Google Play, or replace with a dedicated `support@nanheguru.in` / `privacy@nanheguru.in` email (India DPDP Grievance Officer requirement: display a real monitored contact email & name).
   - Also mention **optional Bug Reports** (currently only mentions progress sync + voice mode) and **confirm `nanheguru.in` backend env (`NEXT_PUBLIC_BACKEND_URL`)** so Data Safety matches live behavior 100%.
   - Add a **Data Deletion** line explaining how parents can clear local data (Clear Storage / Uninstall) or request deletion of any anonymous backend data by email.
5. **Rebranding Leftovers:**
   - `src/app/layout.tsx` title: `"3D टीचर — बच्चों का स्मार्ट लर्निंग खेल"`
   - `src/lib/appBrandConfig.ts`: `"3D टीचर"` / `"3D Teacher"`
   - `cap-web/index.html` `<title>3D Teacher</title>`
6. **Store Graphics Missing / Unselected:**
   - Finalize 512×512 icon (pick 3D clay JPG converted to PNG, or Claude SVG PNG) & regenerate Android `mipmap-*` icons.
   - Create `1024×500` Feature Graphic.
   - Capture 4–8 phone screenshots (`1080×1920`).
7. **Play Console Account Prerequisites (Manual — User Only):**
   - Active Play Developer account (`$25` fee paid by user), Govt ID / KYC verification completed by user.
   - Personal developer accounts created after Nov 2023 require **12 testers opted in for 14 continuous days** (Closed Testing) before Production access.

---

## 7. Exact Commands to Create Signing Key & Build Signed `.aab`

> **Run ONLY after:**  
> 1. Adding `*.keystore`, `*.jks`, `key.properties` to `D:\teacher-app\.gitignore` (and uncommenting in `android\.gitignore`).  
> 2. Confirming your final icon and regenerating `mipmap-*` assets.  
> 3. Replacing `<YOUR_PASSWORD>` interactively — **never commit passwords or keystores to git! Store an encrypted backup off-machine.**

### Step A — Add `.gitignore` protection (run once)
Add to `D:\teacher-app\.gitignore`:
```gitignore
# Android release signing secrets — NEVER commit!
*.keystore
*.jks
key.properties
android/local.properties
```

### Step B — Generate Upload Keystore (PowerShell — `keytool` prompts safely for passwords)
```powershell
& 'D:\android-toolchain\jdk21\bin\keytool.exe' `
  -genkeypair -v `
  -keystore 'D:\teacher-app\android\nanheguru-upload.jks' `
  -alias 'nanheguru-upload' `
  -keyalg RSA -keysize 2048 -validity 10000
```

### Step C — Create `D:\teacher-app\android\key.properties` *(gitignored!)*
```properties
storeFile=nanheguru-upload.jks
keyAlias=nanheguru-upload
storePassword=<ENTER_YOUR_STORE_PASSWORD>
keyPassword=<ENTER_YOUR_KEY_PASSWORD>
```

### Step D — Wire `signingConfigs.release` in `D:\teacher-app\android\app\build.gradle`
```groovy
def keystoreProperties = new Properties()
def keystorePropertiesFile = rootProject.file("key.properties")
if (keystorePropertiesFile.exists()) {
    keystoreProperties.load(new FileInputStream(keystorePropertiesFile))
}

android {
    // ...existing config...
    signingConfigs {
        release {
            if (keystorePropertiesFile.exists()) {
                storeFile rootProject.file(keystoreProperties['storeFile'])
                keyAlias keystoreProperties['keyAlias']
                storePassword keystoreProperties['storePassword']
                keyPassword keystoreProperties['keyPassword']
            }
        }
    }
    buildTypes {
        release {
            if (keystorePropertiesFile.exists()) {
                signingConfig signingConfigs.release
            }
            minifyEnabled false
            proguardFiles getDefaultProguardFile('proguard-android.txt'), 'proguard-rules.pro'
        }
    }
}
```

### Step E — Build the Signed Release `.aab` (PowerShell)
```powershell
$env:JAVA_HOME = 'D:\android-toolchain\jdk21'
$env:ANDROID_HOME = 'D:\android-toolchain\android-sdk'
$env:ANDROID_SDK_ROOT = 'D:\android-toolchain\android-sdk'
$env:GRADLE_USER_HOME = 'D:\android-toolchain\gradle-home'
$env:PATH = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:PATH"

Set-Location 'D:\teacher-app'
npx cap sync android
Set-Location 'D:\teacher-app\android'
.\gradlew.bat bundleRelease
```

**Expected output artifact:**
`D:\teacher-app\android\app\build\outputs\bundle\release\app-release.aab`

*(Verify signature with `jarsigner -verify` or `bundletool` before uploading to Play Console Internal/Closed Testing.)*
