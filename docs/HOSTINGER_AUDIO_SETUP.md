# Hostinger Business Plan — ऑडियो होस्टिंग सेटअप गाइड

**Date:** 29 December 2026  
**Verified Hostinger Business Specs:** **50 GB NVMe SSD** • **600,000 inodes (files)** • **Unlimited bandwidth (fair-use)** • **Native hPanel Git deployment** • **Mumbai data center**  
**Our Audio Size:** **81.91 MB (`4,337` MP3s)** today; even at 300 levels + Guddi (`~240–320 MB`, `~12K` files) → **< 1% storage** & **~2% inodes**!

> **पहले से कोड तैयार है:** [src/lib/audioEngine.ts](../src/lib/audioEngine.ts) में `NEXT_PUBLIC_AUDIO_BASE_URL` पहले से लगा है। Hostinger सेटअप होते ही सिर्फ़ 1 env variable डालने पर सारा ऑडियो Hostinger से चलने लगेगा — और **ऐप डोमेन नहीं बदलेगा**, इसलिए किसी भी बच्चे का `localStorage` सेव नहीं खोएगा!

---

## Step 1: Hostinger hPanel में Subdomain बनाएँ
1. Hostinger hPanel → **Domains → Subdomains** में `audio.<yourdomain.com>` बनाएँ।
2. Folder/document root नोट करें (जैसे `public_html/audio`).
3. **SSL** (HTTPS) चालू रखें — बहुत ज़रूरी है, वरना iPhone/Android Chrome `mixed content` ब्लॉक कर देगा।

## Step 2: Git से Connect करें (Auto Sync)
1. hPanel → **Advanced → Git**।
2. Repository URL: `https://github.com/sunnyenglishh/teacher-app.git`
3. Branch: `main`
4. **Best simple तरीका (सिर्फ़ audio folder सर्व करने के लिए):**
   - या तो एक छोटा अलग branch/repo रखें जिसमें सिर्फ़ `audio/` + `.htaccess` हों,
   - **या** पूरे repo को एक private folder (जैसे `~/teacher-app-repo`) में pull करके Hostinger cron/deploy से `public/audio/*` को `public_html/audio/` में copy (`rsync -a --delete`) करें।
   - ध्यान दें: पूरे Next.js `public_html` में `.git` या सोर्स कोड कभी पब्लिक मत छोड़ें!

## Step 3: `.htaccess` (CORS + Safe Caching)
`public/audio/.htaccess` इस repo में पहले ही डाल दिया गया है। इससे:
- **`Access-Control-Allow-Origin: *`** चालू रहेगा (Vercel / Android WebView से ऑडियो लोड होगा)।
- **`audio/mpeg`** सही MIME टाइप मिलेगा।
- **`immutable` सिर्फ़ hashed फ़ाइलों (`/v/*`)** पर लगेगा — पुरानी फ़ाइलों को नया बनाने पर कैश अटकने का डर नहीं रहेगा।
- `.json` shards ताज़े रहेंगे (`max-age=300`)।

## Step 4: Frontend से जोड़ें (1-Line Switch)
Vercel (या अपनी frontend hosting) की Environment Variables में जोड़ें:
```env
NEXT_PUBLIC_AUDIO_BASE_URL=https://audio.<yourdomain.com>
```
*(फ़्रंटएंड को redeploy करें। तब तक पुरानों PWAs के लिए Vercel वाला `/audio/*` भी कुछ हफ़्ते चालू रखें!)*

## Step 5: Mobile Data पर चेक करें
1. **Jio और Airtel** मोबाइल नेटवर्क पर 1 MP3 URL सीधे ब्राउज़र में खोलकर देखें (HTTP `200`, `content-type: audio/mpeg`, HTTPS)।
2. ऐप में हिंदी + इंग्लिश और सभी 5 टीचर्स चलाकर देखें।
