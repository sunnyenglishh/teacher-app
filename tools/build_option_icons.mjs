import fs from "node:fs";
import path from "node:path";

const ROOT = "D:\\teacher-app";
const FLUENT_PATH = path.join(ROOT, "node_modules", "@iconify-json", "fluent-emoji-flat", "icons.json");
const OUT_ICONS_PATH = path.join(ROOT, "src", "data", "optionIcons.json");
const OUT_MAP_PATH = path.join(ROOT, "src", "data", "optionIconMap.json");

const fluent = JSON.parse(fs.readFileSync(FLUENT_PATH, "utf8"));
const icons = fluent.icons;
const defaultW = fluent.width ?? 32;
const defaultH = fluent.height ?? 32;

const qs = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "questions.json"), "utf8"));
const hq = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "hard_questions.json"), "utf8"));

const stripEmoji = (t) =>
  String(t || "")
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0E}\u{FE0F}\u{200D}]/gu, "")
    .replace(/\s{2,}/g, " ")
    .trim();

const COLOR_ONLY_RE =
  /^(लाल|नीला|हरा|पीला|नारंगी|गुलाबी|बैंगनी|सफ़ेद|सफेद|काला|भूरा)(\s*\([A-Za-z]+\))?$/i;

// Ordered curated keyword -> Fluent Emoji Flat icon ID (verified MIT license)
// More specific phrases come BEFORE generic words.
const RULES = [
  // Multi-word science / habitat / phrases first
  [/चाँद और तारे|moon & stars/i, "night-with-stars"],
  [/पानी और धूप|water & sunlight/i, "sun-behind-rain-cloud"],
  [/पानी और ज़मीन दोनों|both water & land/i, "globe-showing-asia-australia"],
  [/धूप का चश्मा|sunglasses/i, "sunglasses"],
  [/बादलों से|from clouds/i, "cloud-with-rain"],
  [/पहाड़ों से|from mountains/i, "mountain"],
  [/पेड़ों से|from trees/i, "deciduous-tree"],
  [/सड़क से|सड़क पर|from roads|on the road|सड़क\b|\broad\b/i, "motorway"],
  [/पेड़ के ऊपर|पेड़ पर|on top of trees|on a tree/i, "deciduous-tree"],
  [/ज़मीन के अंदर|underground/i, "seedling"],
  [/आसमान में|सिर्फ़ आसमान में|in the sky|only in the sky|आसमान|नभ|गगन/i, "cloud"],
  [/सिर्फ़ आग में|only in fire|\bआग\b|अग्नि|अनल|\bfire\b/i, "fire"],
  [/सिर्फ़ पेड़ में|only in trees/i, "evergreen-tree"],
  [/पानी में|in water/i, "water-wave"],
  [/नदी में|in a river/i, "water-wave"],
  [/रेत में|in sand|\bरेत\b|\bsand\b/i, "desert"],
  [/हरी सब्ज़ियाँ|green vegetables/i, "leafy-green"],
  [/बहुत ज़्यादा मोबाइल|too much mobile|मोबाइल|mobile phone/i, "mobile-phone"],
  [/कूड़ेदान में|in a dustbin/i, "wastebasket"],
  [/बिस्तर पर|on the bed/i, "bed"],
  [/हाथ धोएँ|wash our hands/i, "soap"],
  [/टीवी देखें|watch tv|\bटीवी\b|\btv\b/i, "television"],
  [/कूदें|\bjump\b/i, "person-running"],
  [/सो जाएँ|सो जाना|सोना|sleep/i, "sleeping-face"],
  [/सूती हल्के|light cotton/i, "t-shirt"],
  [/ऊनी स्वेटर|स्वेटर|woolen sweater|sweater/i, "coat"],
  [/रेनकोट|raincoat/i, "coat"],
  [/कंबल|blanket/i, "bed"],
  [/फल और छाया|fruits & shade/i, "deciduous-tree"],
  [/प्रकाश संश्लेषण|photosynthesis/i, "seedling"],
  [/वाष्पीकरण|evaporation/i, "sun-behind-cloud"],
  [/पाचन|digestion/i, "bento-box"],
  [/श्वसन|respiration/i, "lungs"],
  [/कार्बन डाइऑक्साइड|co₂/i, "cloud"],
  [/ऑक्सीजन|oxygen|o₂/i, "herb"],
  [/हीलियम|helium/i, "balloon"],
  [/नाइट्रोजन|nitrogen/i, "wind-face"],
  [/गुरुत्वाकर्षण|gravity/i, "red-apple"],
  [/घर्षण|friction/i, "gear"],
  [/चुंबकत्व|magnetism/i, "magnet"],
  [/विद्युत|electricity/i, "high-voltage"],
  [/ध्रुव तारा|pole star/i, "glowing-star"],
  [/माउंट एवरेस्ट|mount everest|हिमालय|himalayas|अरावली|विंध्याचल|नीलगिरि|पर्वत|parvat/i, "snow-capped-mountain"],
  [/आइसक्रीम|ice cream/i, "ice-cream"],
  [/विटामिन|vitamin/i, "pill"],
  [/रंगहीन|colorless/i, "droplet"],
  [/बार\b|times\b/i, "repeat-button"],
  [/°c/i, "thermometer"],
  [/लाल-नारंगी|red-orange/i, "orange-circle"],
  [/नीली/i, "blue-circle"],
  [/काली/i, "black-circle"],
  [/गीली|wet/i, "droplet"],
  [/सूख|dry/i, "sun"],

  // Animals & Birds
  [/हाथी|elephant/i, "elephant"],
  [/शेर|lion/i, "lion"],
  [/बाघ|tiger/i, "tiger"],
  [/चीता|cheetah/i, "leopard"],
  [/बिल्ली|kitten|cat/i, "cat-face"],
  [/कुत्ता|puppy|dog/i, "dog-face"],
  [/गाय|calf|cow/i, "cow-face"],
  [/बकरी|goat/i, "goat"],
  [/भेड़|sheep/i, "ewe"],
  [/घोड़ा|horse/i, "horse-face"],
  [/ऊँट|camel/i, "camel"],
  [/जिराफ़|giraffe/i, "giraffe"],
  [/ज़ेबरा|zebra/i, "zebra"],
  [/भालू|bear/i, "bear"],
  [/बंदर|monkey/i, "monkey-face"],
  [/हिरण|deer/i, "deer"],
  [/खरगोश|rabbit/i, "rabbit-face"],
  [/चूहा|mice|mouse|mouses|mices|mousies/i, "mouse-face"],
  [/मेंढक|frog/i, "frog"],
  [/कछुआ|turtle/i, "turtle"],
  [/बतख|duckling|duck/i, "duck"],
  [/मछली|fish/i, "fish"],
  [/मुर्गी|hen/i, "chicken"],
  [/मोर|peacock/i, "peacock"],
  [/तोता|parrot/i, "parrot"],
  [/उल्लू|owl/i, "owl"],
  [/कौआ|crow/i, "bird"],
  [/कबूतर|pigeon/i, "dove"],
  [/तितली|butterfly/i, "butterfly"],
  [/मधुमक्खी|honeybee/i, "honeybee"],
  [/चींटी|\bant\b/i, "ant"],
  [/सपेरा|snake charmer/i, "snake"],
  [/पक्षी|\bbird\b|पंखों से|wings/i, "bird"],
  [/\bcub\b/i, "lion"],
  [/पूंछ से|tail/i, "fox"],

  // People & Professions & Notable Indians
  [/टीचर|teacher/i, "woman-teacher"],
  [/डॉक्टर|doctor/i, "health-worker"],
  [/किसान|farmer/i, "farmer"],
  [/राजा|king/i, "crown"],
  [/रानी|queen/i, "princess"],
  [/लड़का|\bboy\b/i, "boy"],
  [/children|childs|childes|childrens/i, "child"],
  [/रबींद्रनाथ टैगोर|मुंशी प्रेमचंद|सूरदास/i, "open-book"],
  [/महात्मा गांधी|जवाहरलाल नेहरू|डॉ\. राजेंद्र प्रसाद|सरदार पटेल|भारत\b|india/i, "globe-showing-asia-australia"],
  [/अब्दुल कलाम/i, "rocket"],

  // Fruits, Vegetables, Food & Drink
  [/सेब|apple/i, "red-apple"],
  [/केला|banana/i, "banana"],
  [/आम|mango/i, "mango"],
  [/अंगूर|grapes/i, "grapes"],
  [/संतरा|orange/i, "tangerine"],
  [/तरबूज़|watermelon/i, "watermelon"],
  [/टमाटर|tomato/i, "tomato"],
  [/अनार|pomegranate/i, "cherries"],
  [/इमली|tamarind/i, "herb"],
  [/नींबू|lemon/i, "lemon"],
  [/प्याज़|onion/i, "onion"],
  [/मिर्च|chili|तीखी|spicy/i, "hot-pepper"],
  [/लड्डू|laddu/i, "dango"],
  [/कैंडी|candy|मीठी|मीठा|sweet/i, "candy"],
  [/फल\b|fruit/i, "red-apple"],
  [/अंडा|\begg\b/i, "egg"],
  [/भोजन|\bfood\b|खाना|\beat\b/i, "bento-box"],
  [/कप|\bcup\b/i, "teacup-without-handle"],
  [/जग|\bjug\b/i, "teapot"],
  [/खट्टा|sour/i, "lemon"],
  [/कड़वा|bitter/i, "hot-pepper"],
  [/नमकीन|salty/i, "pretzel"],

  // Flowers, Nature & Space
  [/कमल|lotus|पंकज|pankaj/i, "lotus"],
  [/गुलाब|rose/i, "rose"],
  [/गेंदा|marigold/i, "sunflower"],
  [/चमेली|jasmine/i, "white-flower"],
  [/सूर्य|सूरज|\bsun\b|दिनकर|dinkar|धूप|sunlight/i, "sun"],
  [/चाँद|चंदा|\bmoon\b|शशि|shashi/i, "crescent-moon"],
  [/तारे|star/i, "star"],
  [/इंद्रधनुष|rainbow/i, "rainbow"],
  [/बादल|cloud/i, "cloud"],
  [/बारिश|rain/i, "cloud-with-rain"],
  [/बर्फ़|snow|\bice\b|ठंडी|ठंडा|cold/i, "snowflake"],
  [/धुआँ|smoke/i, "dashing-away"],
  [/पेड़|tree|जंगल|forest|\bवन\b/i, "deciduous-tree"],
  [/मंगल|mars/i, "red-circle"],
  [/बृहस्पति|jupiter/i, "orange-circle"],
  [/शनि|saturn/i, "ringed-planet"],
  [/शुक्र|venus/i, "yellow-circle"],
  [/बुध|mercury/i, "brown-circle"],
  [/पृथ्वी|earth|धरा|dhara/i, "globe-showing-asia-australia"],
  [/पानी|नीर|\bwater\b/i, "droplet"],
  [/हवा|पवन|\bair\b|pawan/i, "wind-face"],
  [/मिट्टी|dirt/i, "rock"],
  [/पत्थर|\bstone\b/i, "rock"],
  [/लोहा|iron/i, "nut-and-bolt"],
  [/प्लास्टिक|plastic/i, "package"],

  // Body Parts & Health
  [/आँख|eyes/i, "eyes"],
  [/कान|ears/i, "ear"],
  [/नाक|nose/i, "nose"],
  [/हाथ|hands/i, "hand-with-fingers-splayed"],
  [/पैर|एड़ी|पैरों से|feet|heel|legs/i, "foot"],
  [/जीभ|tongue/i, "tongue"],
  [/दाँतों से|teeth/i, "tooth"],
  [/हृदय|heart/i, "anatomical-heart"],
  [/मस्तिष्क|brain/i, "brain"],
  [/फेफड़े|lungs/i, "lungs"],
  [/त्वचा|skin/i, "raised-hand"],
  [/खून|blood/i, "drop-of-blood"],

  // Everyday Objects, School, Clothes & Home
  [/गमला|\bpot\b/i, "potted-plant"],
  [/चम्मच|spoon/i, "spoon"],
  [/थर्मस|thermos/i, "beverage-box"],
  [/घड़ी|clock|watch/i, "alarm-clock"],
  [/चश्मा|ऐनक|glasses/i, "glasses"],
  [/छाता|छतरी|umbrella/i, "umbrella"],
  [/पतंग|kite/i, "kite"],
  [/डमरू|drum/i, "drum"],
  [/लट्टू|spinning top/i, "yo-yo"],
  [/गेंद|बॉल|\bball\b/i, "soccer-ball"],
  [/ताला|lock/i, "locked"],
  [/झंडा|flag/i, "triangular-flag"],
  [/किताब|book|स्कूल|school/i, "books"],
  [/पेन|dawaat|दवात|\bpen\b/i, "pen"],
  [/कागज़|paper/i, "page-facing-up"],
  [/बैग|\bbag\b/i, "backpack"],
  [/जूता|shoe/i, "running-shoe"],
  [/टोपी|\bhat\b/i, "top-hat"],
  [/कुर्सी|chair/i, "chair"],
  [/कमरा|room|घर|house/i, "house"],
  [/नल|\btap\b/i, "droplet"],
  [/घोंसला|nest/i, "nest-with-eggs"],
  [/धनुष|bow/i, "bow-and-arrow"],
  [/तलवार|sword/i, "crossed-swords"],
  [/ओखली|mortar/i, "bowl-with-spoon"],
  [/ऊन|wool/i, "yarn"],
  [/खिलौने|toys/i, "teddy-bear"],
  [/पंखा|\bfan\b/i, "cyclone"],

  // Vehicles
  [/कार|\bcar\b/i, "automobile"],
  [/बस|\bbus\b/i, "bus"],
  [/वैन|\bvan\b/i, "minibus"],
  [/जहाज़|ship/i, "ship"],
  [/नाव|boat/i, "sailboat"],
  [/रथ|chariot/i, "wheel"],

  // Time / Days / Directions
  [/रात|night/i, "night-with-stars"],
  [/सुबह|morning/i, "sunrise"],
  [/दोपहर|noon/i, "sun"],
  [/शाम|evening/i, "cityscape-at-dusk"],
  [/सोमवार|रविवार|शुक्रवार|शनिवार|monday|sunday|friday|saturday/i, "calendar"],
  [/पूर्व|east/i, "right-arrow"],
  [/पश्चिम|west/i, "left-arrow"],
  [/उत्तर|north/i, "up-arrow"],
  [/दक्षिण|south/i, "down-arrow"],
  [/नीचे|down/i, "down-arrow"],
  [/अंदर|inside|\bin\b/i, "inbox-tray"],
  [/बाहर|outside|\bout\b/i, "outbox-tray"],
  [/आगे|front/i, "fast-forward-button"],
  [/पीछे|back/i, "reverse-button"],
  [/पास|near/i, "round-pushpin"],
  [/बाएँ|\bleft\b/i, "left-arrow"],

  // Emotions / Adjectives / Verbs / Grammar / Idioms
  [/गरम|\bhot\b|warm/i, "fire"],
  [/रोना|cry|\bsad\b/i, "crying-face"],
  [/गुस्सा|angry/i, "angry-face"],
  [/नींद आना|sleepy/i, "sleeping-face"],
  [/खेलना|play/i, "soccer-ball"],
  [/भाग जाना|तेज़|fast|run/i, "person-running"],
  [/बड़ा|\bbig\b|लंबा|tall|मोटा|fat/i, "up-arrow"],
  [/छोटा|small/i, "pinching-hand"],
  [/अच्छा|good|better|best|gooder|more good/i, "thumbs-up"],
  [/बहुत प्यारा|very dear/i, "sparkling-heart"],
  [/बहुत दूर|very far/i, "world-map"],
  [/जीत जाना|win/i, "trophy"],
  [/जोड़ करना|add/i, "plus"],
  [/courageous|brave/i, "flexed-biceps"],
  [/scared/i, "fearful-face"],
  [/lazy/i, "yawning-face"],
  [/weak/i, "wilted-flower"],
  [/modern/i, "rocket"],
  [/\bold\b|past|historic/i, "hourglass-done"],
  [/went|goed|going|goes|gone|\bgo\b/i, "person-running"],
  [/pride/i, "lion"],
  [/flock/i, "bird"],
  [/herd/i, "cow-face"],
  [/a, e, i, o, u/i, "input-latin-letters"],

  // Color names that appear in non-color contexts (e.g. Hindi/English adjective questions)
  [/लाल|\bred\b/i, "red-circle"],
  [/नीला|\bblue\b/i, "blue-circle"],
  [/हरा|\bgreen\b/i, "green-circle"],
  [/पीला|\byellow\b/i, "yellow-circle"],
  [/काला|\bblack\b/i, "black-circle"],
  [/सफ़ेद|सफेद|\bwhite\b/i, "white-circle"],
  [/गुलाबी|\bpink\b/i, "pink-heart"],
  [/बैंगनी|\bpurple\b/i, "purple-circle"],
];

const invalidRuleIds = [...new Set(RULES.map(([, id]) => id))].filter((id) => !icons[id]);
if (invalidRuleIds.length > 0) {
  console.error("Invalid Fluent icon IDs in RULES:", invalidRuleIds);
  process.exit(1);
}

function resolveIconId(raw, en) {
  const hay = `${stripEmoji(raw)} ${stripEmoji(en)}`;
  for (const [re, id] of RULES) {
    if (re.test(hay)) return id;
  }
  return null;
}

const usedIconIds = new Set();
const optionIconMap = {};
const unmapped = [];

for (const q of [...qs, ...hq]) {
  for (let i = 0; i < (q.options || []).length; i++) {
    const raw = q.options[i];
    const en = (q.optionsEn && q.optionsEn[i]) || "";
    const cleanHi = stripEmoji(raw);
    const cleanEn = stripEmoji(en);

    // Deliberate badges: numbers, single alphabet letters, pure color swatches
    if (/^\d+$/.test(cleanHi)) continue;
    if (Array.from(cleanHi).length === 1) continue;
    if (COLOR_ONLY_RE.test(cleanHi)) continue;

    const iconId = resolveIconId(raw, en);
    if (!iconId) {
      unmapped.push({ qid: q.id, cat: q.category, raw, en });
      continue;
    }
    usedIconIds.add(iconId);
    if (cleanHi) optionIconMap[cleanHi.toLowerCase()] = iconId;
    if (cleanEn) optionIconMap[cleanEn.toLowerCase()] = iconId;
  }
}

const packedIcons = {};
for (const id of [...usedIconIds].sort()) {
  const entry = icons[id];
  const w = entry.width ?? defaultW;
  const h = entry.height ?? defaultH;
  packedIcons[id] = { w, h, b: entry.body };
}

fs.mkdirSync(path.dirname(OUT_ICONS_PATH), { recursive: true });
fs.writeFileSync(OUT_ICONS_PATH, JSON.stringify(packedIcons), "utf8");
fs.writeFileSync(OUT_MAP_PATH, JSON.stringify(optionIconMap, null, 2), "utf8");

const kb = (fs.statSync(OUT_ICONS_PATH).size / 1024).toFixed(1);
console.log(`Built optionIcons.json: ${usedIconIds.size} unique Fluent Emoji Flat SVGs (${kb} KB)`);
console.log(`Built optionIconMap.json: ${Object.keys(optionIconMap).length} lookup keys`);
if (unmapped.length > 0) {
  console.log(`\nUNMAPPED (${unmapped.length}):`);
  for (const u of unmapped) console.log(`  [q${u.qid} ${u.cat}] "${u.raw}" | "${u.en}"`);
  process.exit(1);
} else {
  console.log("ZERO UNMAPPED! 100% of picture/word options across all 276 questions have crisp MIT SVG icons.");
}
