/**
 * Authors 50 brand-new spoiler-free Hard questions (IDs 8057..8106, ages 7-10)
 * for Stage 2 of the 300-level roadmap — evenly split across all 5 subjects:
 *   10 Science + 10 Math + 10 English + 10 Hindi + 10 Colors = 50 questions.
 *
 * Outputs:
 *   - tools/batch2_hard_50_draft.json  (staged question bank — NOT live until audio merges!)
 *   - tools/batch2_satvik_hi.json      (q + exp + unique options, HI words, zero raw digits)
 *   - tools/batch2_satvik_en.json      (q + exp + unique options, EN words, zero raw digits)
 *   - tools/batch2_meethi_hi.json      (mq + mexp + unique options, HI words, zero raw digits)
 *   - tools/batch2_meethi_en.json      (en_mq + en_mexp + unique options, EN words, zero raw digits)
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Each tuple: [category, promptHi, ttsHi, expHi, promptEn, ttsEn, expEn, optionsHi, optionsEn, answerIdx, ttsOptsHi, ttsOptsEn]
const RAW = [
  // === 10 SCIENCE (8057..8066) ===
  ["science", "पौधे अपना भोजन किस प्रक्रिया से बनाते हैं?", "पौधे अपना भोजन किस प्रक्रिया से बनाते हैं?", "पौधे सूर्य के प्रकाश में प्रकाश संश्लेषण से अपना भोजन बनाते हैं।",
    "By what process do green plants make their own food?", "By what process do green plants make their own food?", "Plants make food using sunlight through photosynthesis.",
    ["प्रकाश संश्लेषण", "श्वसन", "वाष्पीकरण", "पाचन"], ["Photosynthesis", "Respiration", "Evaporation", "Digestion"], 0,
    ["प्रकाश संश्लेषण", "श्वसन", "वाष्पीकरण", "पाचन"], ["Photosynthesis", "Respiration", "Evaporation", "Digestion"]],
  ["science", "हमारी पृथ्वी किस तारे के चारों ओर घूमती है?", "हमारी पृथ्वी किस तारे के चारों ओर घूमती है?", "पृथ्वी सूर्य के चारों ओर घूमती है, जिससे एक वर्ष पूरा होता है।",
    "Which star does Earth travel around every year?", "Which star does Earth travel around every year?", "Earth orbits around the Sun, taking one full year.",
    ["सूर्य (Sun)", "चंद्रमा (Moon)", "ध्रुव तारा", "मंगल (Mars)"], ["Sun", "Moon", "Polaris", "Mars"], 0,
    ["सूर्य", "चंद्रमा", "ध्रुव तारा", "मंगल"], ["Sun", "Moon", "Polaris", "Mars"]],
  ["science", "पानी के भाप बनकर उड़ने की प्रक्रिया क्या कहलाती है?", "पानी के भाप बनकर उड़ने की प्रक्रिया क्या कहलाती है?", "गर्मी से पानी का भाप बन जाना वाष्पीकरण कहलाता है।",
    "What is it called when liquid water turns into vapor?", "What is it called when liquid water turns into vapor?", "When warm water turns into vapor, it is called evaporation.",
    ["वाष्पीकरण", "हिमीकरण", "संघनन", "गलन"], ["Evaporation", "Freezing", "Condensation", "Melting"], 0,
    ["वाष्पीकरण", "हिमीकरण", "संघनन", "गलन"], ["Evaporation", "Freezing", "Condensation", "Melting"]],
  ["science", "मनुष्य के दिल में कुल कितने कक्ष होते हैं?", "मनुष्य के दिल में कुल कितने कक्ष होते हैं?", "मानव हृदय में कुल चार कक्ष होते हैं।",
    "How many chambers does a human heart have?", "How many chambers does a human heart have?", "A healthy human heart has four chambers.",
    ["चार (4)", "दो (2)", "तीन (3)", "पाँच (5)"], ["Four", "Two", "Three", "Five"], 0,
    ["चार", "दो", "तीन", "पाँच"], ["Four", "Two", "Three", "Five"]],
  ["science", "सौरमंडल का सबसे छोटा ग्रह कौन सा है?", "सौरमंडल का सबसे छोटा ग्रह कौन सा है?", "बुध सौरमंडल का सबसे छोटा और सूर्य के सबसे पास का ग्रह है।",
    "Which is the smallest planet in our Solar System?", "Which is the smallest planet in our Solar System?", "Mercury is the smallest planet and closest to the Sun.",
    ["बुध (Mercury)", "शुक्र (Venus)", "मंगल (Mars)", "शनि (Saturn)"], ["Mercury", "Venus", "Mars", "Saturn"], 0,
    ["बुध", "शुक्र", "मंगल", "शनि"], ["Mercury", "Venus", "Mars", "Saturn"]],
  ["science", "कौन सा अंग शरीर में खून को साफ़ करता है?", "कौन सा अंग शरीर में खून को साफ़ करता है?", "किडनी यानि गुर्दा खून से गंदगी को छानकर साफ़ करता है।",
    "Which organ filters waste out of our blood?", "Which organ filters waste out of our blood?", "Our kidneys filter waste to keep our blood clean.",
    ["गुर्दा (Kidney)", "फेफड़ा (Lung)", "त्वचा (Skin)", "हड्डी (Bone)"], ["Kidney", "Lung", "Skin", "Bone"], 0,
    ["गुर्दा", "फेफड़ा", "त्वचा", "हड्डी"], ["Kidney", "Lung", "Skin", "Bone"]],
  ["science", "ध्वनि किस चीज़ में यात्रा नहीं कर सकती?", "ध्वनि किस चीज़ में यात्रा नहीं कर सकती?", "ध्वनि को चलने के लिए माध्यम चाहिए, इसलिए वह निर्वात में नहीं चल सकती।",
    "Where can sound NOT travel at all?", "Where can sound not travel at all?", "Sound needs air, water, or a solid, so it cannot travel in a vacuum.",
    ["निर्वात (Vacuum)", "पानी (Water)", "हवा (Air)", "लोहा (Iron)"], ["Vacuum", "Water", "Air", "Iron"], 0,
    ["निर्वात", "पानी", "हवा", "लोहा"], ["Vacuum", "Water", "Air", "Iron"]],
  ["science", "पौधे हवा से कौन सी गैस अंदर लेते हैं?", "पौधे हवा से कौन सी गैस अंदर लेते हैं?", "पौधे भोजन बनाने के लिए कार्बन डाइऑक्साइड गैस लेते हैं।",
    "Which gas do plants absorb from the air to make food?", "Which gas do plants absorb from the air to make food?", "Plants absorb carbon dioxide during photosynthesis.",
    ["कार्बन डाइऑक्साइड", "हीलियम", "नाइट्रोजन", "नियॉन"], ["Carbon dioxide", "Helium", "Nitrogen", "Neon"], 0,
    ["कार्बन डाइऑक्साइड", "हीलियम", "नाइट्रोजन", "नियॉन"], ["Carbon dioxide", "Helium", "Nitrogen", "Neon"]],
  ["science", "सूर्य की रोशनी से हमें कौन सा विटामिन मिलता है?", "सूर्य की रोशनी से हमें कौन सा विटामिन मिलता है?", "धूप से हमारी त्वचा विटामिन डी बनाती है, जो हड्डियों को मज़बूत करता है।",
    "Which vitamin does our body make from sunlight?", "Which vitamin does our body make from sunlight?", "Sunlight helps our skin make Vitamin D for strong bones.",
    ["विटामिन डी", "विटामिन ए", "विटामिन बी", "विटामिन सी"], ["Vitamin D", "Vitamin A", "Vitamin B", "Vitamin C"], 0,
    ["विटामिन डी", "विटामिन ए", "विटामिन बी", "विटामिन सी"], ["Vitamin D", "Vitamin A", "Vitamin B", "Vitamin C"]],
  ["science", "किस ग्रह के चारों ओर सबसे बड़े और चमकदार छल्ले हैं?", "किस ग्रह के चारों ओर सबसे बड़े और चमकदार छल्ले हैं?", "शनि ग्रह के चारों ओर बर्फ़ और चट्टानों के सुंदर छल्ले होते हैं।",
    "Which planet is famous for its wide, bright rings?", "Which planet is famous for its wide, bright rings?", "Saturn is famous for its wide rings of ice and rock.",
    ["शनि (Saturn)", "बुध (Mercury)", "शुक्र (Venus)", "पृथ्वी (Earth)"], ["Saturn", "Mercury", "Venus", "Earth"], 0,
    ["शनि", "बुध", "शुक्र", "पृथ्वी"], ["Saturn", "Mercury", "Venus", "Earth"]],

  // === 10 MATH (8067..8076) ===
  ["math", "12 × 6 = ?", "बारह गुणा छह कितना होता है?", "बारह गुणा छह बहत्तर होता है।",
    "What is 12 times 6?", "What is twelve times six?", "Twelve times six equals seventy two.",
    ["72", "62", "68", "84"], ["72", "62", "68", "84"], 0,
    ["बहत्तर", "बासठ", "अड़सठ", "चौरासी"], ["seventy two", "sixty two", "sixty eight", "eighty four"]],
  ["math", "9 × 8 = ?", "नौ गुणा आठ कितना होता है?", "नौ गुणा आठ बहत्तर होता है।",
    "What is 9 times 8?", "What is nine times eight?", "Nine times eight equals seventy two.",
    ["72", "64", "81", "63"], ["72", "64", "81", "63"], 0,
    ["बहत्तर", "चौंसठ", "इक्यासी", "तिरसठ"], ["seventy two", "sixty four", "eighty one", "sixty three"]],
  ["math", "100 − 37 = ?", "सौ में से सैंतीस घटाने पर क्या बचेगा?", "सौ घटा सैंतीस तिरसठ होता है।",
    "What is 100 minus 37?", "What is one hundred minus thirty seven?", "One hundred minus thirty seven equals sixty three.",
    ["63", "73", "67", "53"], ["63", "73", "67", "53"], 0,
    ["तिरसठ", "तिहत्तर", "सड़सठ", "तिरपन"], ["sixty three", "seventy three", "sixty seven", "fifty three"]],
  ["math", "48 ÷ 6 = ?", "अड़तालीस को छह से भाग देने पर क्या आएगा?", "अड़तालीस भाग छह आठ होता है।",
    "What is 48 divided by 6?", "What is forty eight divided by six?", "Forty eight divided by six equals eight.",
    ["8", "6", "7", "9"], ["8", "6", "7", "9"], 0,
    ["आठ", "छह", "सात", "नौ"], ["eight", "six", "seven", "nine"]],
  ["math", "15 + 29 = ?", "पंद्रह जोड़ उनतीस कितना होता है?", "पंद्रह और उनतीस मिलकर चवालीस होते हैं।",
    "What is 15 plus 29?", "What is fifteen plus twenty nine?", "Fifteen plus twenty nine equals forty four.",
    ["44", "34", "43", "45"], ["44", "34", "43", "45"], 0,
    ["चवालीस", "चौंतीस", "तैंतालीस", "पैंतालीस"], ["forty four", "thirty four", "forty three", "forty five"]],
  ["math", "7 × 9 = ?", "सात गुणा नौ कितना होता है?", "सात गुणा नौ तिरसठ होता है।",
    "What is 7 times 9?", "What is seven times nine?", "Seven times nine equals sixty three.",
    ["63", "54", "56", "72"], ["63", "54", "56", "72"], 0,
    ["तिरसठ", "चौवन", "छप्पन", "बहत्तर"], ["sixty three", "fifty four", "fifty six", "seventy two"]],
  ["math", "81 ÷ 9 = ?", "इक्यासी को नौ से भाग देने पर क्या मिलेगा?", "इक्यासी भाग नौ नौ होता है।",
    "What is 81 divided by 9?", "What is eighty one divided by nine?", "Eighty one divided by nine equals nine.",
    ["9", "7", "8", "10"], ["9", "7", "8", "10"], 0,
    ["नौ", "सात", "आठ", "दस"], ["nine", "seven", "eight", "ten"]],
  ["math", "25 × 3 = ?", "पच्चीस गुणा तीन कितना होता है?", "पच्चीस गुणा तीन पचहत्तर होता है।",
    "What is 25 times 3?", "What is twenty five times three?", "Twenty five times three equals seventy five.",
    ["75", "65", "70", "85"], ["75", "65", "70", "85"], 0,
    ["पचहत्तर", "पैंसठ", "सत्तर", "पचासी"], ["seventy five", "sixty five", "seventy", "eighty five"]],
  ["math", "64 − 28 = ?", "चौंसठ में से अट्ठाईस घटाएँ तो क्या बचेगा?", "चौंसठ घटा अट्ठाईस छत्तीस होता है।",
    "What is 64 minus 28?", "What is sixty four minus twenty eight?", "Sixty four minus twenty eight equals thirty six.",
    ["36", "46", "34", "38"], ["36", "46", "34", "38"], 0,
    ["छत्तीस", "छियालीस", "चौंतीस", "अड़तीस"], ["thirty six", "forty six", "thirty four", "thirty eight"]],
  ["math", "एक त्रिभुज के सभी कोणों का जोड़ कितना होता है?", "एक त्रिभुज के सभी कोणों का जोड़ कितना होता है?", "किसी भी त्रिभुज के तीनों कोणों का जोड़ एक सौ अस्सी अंश होता है।",
    "What do the angles inside a triangle add up to?", "What do the angles inside a triangle add up to?", "The angles inside every triangle add up to one hundred eighty degrees.",
    ["180°", "90°", "360°", "120°"], ["180°", "90°", "360°", "120°"], 0,
    ["एक सौ अस्सी अंश", "नब्बे अंश", "तीन सौ साठ अंश", "एक सौ बीस अंश"], ["one hundred eighty degrees", "ninety degrees", "three hundred sixty degrees", "one hundred twenty degrees"]],

  // === 10 ENGLISH (8077..8086) ===
  ["english", "'Ancient' का विलोम (Opposite) शब्द कौन सा है?", "एन्शियेंट का विलोम शब्द कौन सा है?", "एन्शियेंट मतलब बहुत पुराना, इसका उल्टा मॉडर्न यानि आधुनिक होता है।",
    "What is the opposite of 'Ancient'?", "What is the opposite of ancient?", "Ancient means very old, so its opposite is modern.",
    ["Modern", "Old", "Heavy", "Slow"], ["Modern", "Old", "Heavy", "Slow"], 0,
    ["मॉडर्न", "ओल्ड", "हेवी", "स्लो"], ["Modern", "Old", "Heavy", "Slow"]],
  ["english", "'Child' का बहुवचन (Plural) क्या होता है?", "चाइल्ड का बहुवचन क्या होता है?", "एक बच्चे को चाइल्ड और कई बच्चों को चिल्ड्रेन कहते हैं।",
    "What is the plural form of 'Child'?", "What is the plural form of child?", "More than one child is called children.",
    ["Children", "Childs", "Childes", "Childrens"], ["Children", "Childs", "Childes", "Childrens"], 0,
    ["चिल्ड्रेन", "चाइल्ड्स", "चाइल्डेस", "चिल्ड्रेन्स"], ["Children", "Childs", "Childes", "Childrens"]],
  ["english", "'Brave' का समानार्थी (Synonym) शब्द कौन सा है?", "ब्रेव का समानार्थी शब्द कौन सा है?", "ब्रेव मतलब बहादुर, इसका समान अर्थ करेजियस यानि साहसी होता है।",
    "Which word means the same as 'Brave'?", "Which word means the same as brave?", "Brave means showing courage, so courageous means the same.",
    ["Courageous", "Timid", "Sleepy", "Tiny"], ["Courageous", "Timid", "Sleepy", "Tiny"], 0,
    ["करेजियस", "टिमिड", "स्लीपी", "टाइनी"], ["Courageous", "Timid", "Sleepy", "Tiny"]],
  ["english", "इनमें से सही वर्तनी (Spelling) चुनिए!", "इनमें से सही स्पेलिंग चुनिए!", "ब्यूटीफुल की सही स्पेलिंग बी ई ए यू टी आई एफ यू एल होती है।",
    "Which spelling is correct for a pretty thing?", "Which spelling is correct for a pretty thing?", "The correct spelling is beautiful.",
    ["Beautiful", "Beutiful", "Bautiful", "Beautifull"], ["Beautiful", "Beutiful", "Bautiful", "Beautifull"], 0,
    ["ब्यूटीफुल सही", "ब्यूटीफुल गलत एक", "ब्यूटीफुल गलत दो", "ब्यूटीफुल गलत तीन"], ["Beautiful, option one", "Beutiful, option two", "Bautiful, option three", "Beautifull, option four"]],
  ["english", "'She ___ to school every day.' में सही शब्द भरें।", "शी डैश टू स्कूल एवरी डे में सही शब्द भरें।", "शी एकवचन है, इसलिए गोज़ सही शब्द होगा।",
    "Pick the right word: 'She ___ to school every day.'", "Pick the right word: she blank to school every day.", "With she, we use the verb goes.",
    ["goes", "go", "going", "gone"], ["goes", "go", "going", "gone"], 0,
    ["गोज़", "गो", "गोइंग", "गॉन"], ["goes", "go", "going", "gone"]],
  ["english", "'Mouse' का बहुवचन (Plural) क्या होता है?", "माउस का बहुवचन क्या होता है?", "एक से ज़्यादा चूहों को अंग्रेज़ी में माइस कहते हैं।",
    "What is the plural of 'Mouse'?", "What is the plural of mouse?", "More than one mouse is called mice.",
    ["Mice", "Mouses", "Meese", "Mices"], ["Mice", "Mouses", "Meese", "Mices"], 0,
    ["माइस", "माउसेज़", "मीज़", "माइसेज़"], ["Mice", "Mouses", "Meese", "Mices"]],
  ["english", "'Generous' का विलोम (Opposite) क्या है?", "जेनेरस का विलोम क्या है?", "जेनेरस का मतलब उदार और इसका उल्टा सेल्फ़िश यानि स्वार्थी होता है।",
    "What is the opposite of 'Generous'?", "What is the opposite of generous?", "Generous means happy to share, so the opposite is selfish.",
    ["Selfish", "Kind", "Helpful", "Gentle"], ["Selfish", "Kind", "Helpful", "Gentle"], 0,
    ["सेल्फ़िश", "काइंड", "हेल्पफुल", "जेंटल"], ["Selfish", "Kind", "Helpful", "Gentle"]],
  ["english", "'Go' का भूतकाल (Past Tense) क्या होता है?", "गो का पास्ट टेंस क्या होता है?", "गो का पास्ट टेंस वेंट होता है।",
    "What is the past tense of 'Go'?", "What is the past tense of go?", "The past tense of go is went.",
    ["Went", "Goed", "Gone", "Going"], ["Went", "Goed", "Gone", "Going"], 0,
    ["वेंट", "गोड", "गॉन", "गोइंग"], ["Went", "Goed", "Gone", "Going"]],
  ["english", "'Honest' शब्द में कौन सा अक्षर मौन (Silent) है?", "ऑनेस्ट शब्द में कौन सा अक्षर साइलेंट है?", "ऑनेस्ट में पहला अक्षर एच बोला नहीं जाता, वह मौन है।",
    "Which letter is silent in the word 'Honest'?", "Which letter is silent in the word honest?", "The letter H is silent when we say honest.",
    ["H", "O", "N", "T"], ["H", "O", "N", "T"], 0,
    ["एच", "ओ", "एन", "टी"], ["H", "O", "N", "T"]],
  ["english", "'Quiet' का समानार्थी शब्द कौन सा है?", "क्वाइट का समानार्थी शब्द कौन सा है?", "क्वाइट का मतलब शांत होता है, इसलिए साइलेंट सही जवाब है।",
    "Which word means the same as 'Quiet'?", "Which word means the same as quiet?", "Quiet means making no noise, just like silent.",
    ["Silent", "Loud", "Noisy", "Wild"], ["Silent", "Loud", "Noisy", "Wild"], 0,
    ["साइलेंट", "लाउड", "नॉइज़ी", "वाइल्ड"], ["Silent", "Loud", "Noisy", "Wild"]],

  // === 10 HINDI (8087..8096) ===
  ["hindi", "'अँधेरा' का विलोम शब्द क्या है?", "अँधेरा का विलोम शब्द क्या है?", "अँधेरा का उल्टा शब्द उजाला होता है।",
    "What is the Hindi opposite of 'Andhera' (darkness)?", "What is the Hindi opposite of darkness?", "The opposite of darkness in Hindi is ujala, meaning light.",
    ["उजाला", "रात", "काला", "छाया"], ["Ujala (Light)", "Raat (Night)", "Kaala (Black)", "Chhaya (Shadow)"], 0,
    ["उजाला", "रात", "काला", "छाया"], ["Ujala", "Raat", "Kaala", "Chhaya"]],
  ["hindi", "'सूरज' का पर्यायवाची शब्द चुनिए।", "सूरज का पर्यायवाची शब्द चुनिए।", "सूरज को भानु, दिनकर और रवि भी कहते हैं।",
    "Which Hindi word means the same as 'Suraj' (Sun)?", "Which Hindi word means the same as Sun?", "Bhanu is another Hindi name for the Sun.",
    ["भानु", "शशि", "पवन", "सलिल"], ["Bhanu", "Shashi", "Pawan", "Salil"], 0,
    ["भानु", "शशि", "पवन", "सलिल"], ["Bhanu", "Shashi", "Pawan", "Salil"]],
  ["hindi", "'नौ दो ग्यारह होना' मुहावरे का अर्थ क्या है?", "नौ दो ग्यारह होना मुहावरे का अर्थ क्या है?", "इस मुहावरे का मतलब तुरंत भाग जाना होता है।",
    "What does the Hindi idiom 'nau do gyarah hona' mean?", "What does the Hindi idiom nau do gyarah hona mean?", "It means to run away quickly.",
    ["भाग जाना", "गिनती सीखना", "सो जाना", "खाना खाना"], ["Run away quickly", "Learn counting", "Go to sleep", "Eat food"], 0,
    ["भाग जाना", "गिनती सीखना", "सो जाना", "खाना खाना"], ["Run away quickly", "Learn counting", "Go to sleep", "Eat food"]],
  ["hindi", "'नदी' शब्द का बहुवचन क्या है?", "नदी शब्द का बहुवचन क्या है?", "एक से अधिक नदी के लिए नदियाँ लिखा जाता है।",
    "What is the plural of the Hindi word 'Nadi' (river)?", "What is the plural of the Hindi word for river?", "The plural of nadi is nadiyan.",
    ["नदियाँ", "नदीयाँ", "नदिया", "नदे"], ["Nadiyan", "Nadeyan", "Nadiya", "Nade"], 0,
    ["नदियाँ", "नदीयाँ", "नदिया", "नदे"], ["Nadiyan", "Nadeyan", "Nadiya", "Nade"]],
  ["hindi", "'वीर' का विलोम शब्द कौन सा है?", "वीर का विलोम शब्द कौन सा है?", "वीर यानि बहादुर का विलोम कायर होता है।",
    "What is the Hindi opposite of 'Veer' (brave)?", "What is the Hindi opposite of brave?", "The opposite of veer in Hindi is kayar, meaning timid.",
    ["कायर", "साहसी", "महान", "बलवान"], ["Kayar (Timid)", "Sahasi (Bold)", "Mahan (Great)", "Balwan (Strong)"], 0,
    ["कायर", "साहसी", "महान", "बलवान"], ["Kayar", "Sahasi", "Mahan", "Balwan"]],
  ["hindi", "'हवा' का पर्यायवाची शब्द क्या है?", "हवा का पर्यायवाची शब्द क्या है?", "हवा को पवन, वायु और समीर भी कहते हैं।",
    "Which Hindi word means the same as 'Hawa' (wind)?", "Which Hindi word means the same as wind?", "Pawan is another Hindi word for wind.",
    ["पवन", "अग्नि", "जल", "धरा"], ["Pawan", "Agni", "Jal", "Dhara"], 0,
    ["पवन", "अग्नि", "जल", "धरा"], ["Pawan", "Agni", "Jal", "Dhara"]],
  ["hindi", "जो चित्र बनाता हो उसे क्या कहते हैं?", "जो चित्र बनाता हो उसे क्या कहते हैं?", "चित्र बनाने वाले को चित्रकार कहा जाता है।",
    "What do we call a person who paints pictures in Hindi?", "What do we call a person who paints pictures in Hindi?", "A painter is called chitrakar in Hindi.",
    ["चित्रकार", "गायक", "लेखक", "किसान"], ["Chitrakar", "Gayak", "Lekhak", "Kisan"], 0,
    ["चित्रकार", "गायक", "लेखक", "किसान"], ["Chitrakar", "Gayak", "Lekhak", "Kisan"]],
  ["hindi", "'किताब' का सही बहुवचन चुनिए।", "किताब का सही बहुवचन चुनिए।", "एक से ज़्यादा किताब के लिए किताबें कहा जाता है।",
    "What is the plural of 'Kitab' (book) in Hindi?", "What is the plural of book in Hindi?", "The plural of kitab is kitaben.",
    ["किताबें", "किताबों", "किताबा", "किताबिया"], ["Kitaben", "Kitabon", "Kitaba", "Kitabiya"], 0,
    ["किताबें", "किताबों", "किताबा", "किताबिया"], ["Kitaben", "Kitabon", "Kitaba", "Kitabiya"]],
  ["hindi", "'प्राचीन' शब्द का विलोम क्या है?", "प्राचीन शब्द का विलोम क्या है?", "प्राचीन यानि पुराना का विलोम नवीन यानि नया होता है।",
    "What is the Hindi opposite of 'Pracheen' (ancient)?", "What is the Hindi opposite of ancient?", "The opposite of pracheen is naveen, meaning new.",
    ["नवीन", "पुराना", "गहरा", "ऊँचा"], ["Naveen (New)", "Purana (Old)", "Gahra (Deep)", "Ooncha (High)"], 0,
    ["नवीन", "पुराना", "गहरा", "ऊँचा"], ["Naveen", "Purana", "Gahra", "Ooncha"]],
  ["hindi", "'आँख' का पर्यायवाची शब्द चुनिए।", "आँख का पर्यायवाची शब्द चुनिए।", "आँख को नयन, नेत्र और लोचन भी कहते हैं।",
    "Which Hindi word means the same as 'Aankh' (eye)?", "Which Hindi word means the same as eye?", "Nayan is another Hindi word for eye.",
    ["नयन", "कान", "नाक", "हाथ"], ["Nayan", "Kaan", "Naak", "Haath"], 0,
    ["नयन", "कान", "नाक", "हाथ"], ["Nayan", "Kaan", "Naak", "Haath"]],

  // === 10 COLORS (8097..8106) ===
  ["colors", "लाल और नीला रंग मिलाने से कौन सा रंग बनता है?", "लाल और नीला रंग मिलाने से कौन सा रंग बनता है?", "लाल और नीले को मिलाने पर बैंगनी यानि पर्पल रंग बनता है।",
    "What color do you get when you mix red and blue?", "What color do you get when you mix red and blue?", "Mixing red and blue makes purple.",
    ["बैंगनी (Purple)", "हरा (Green)", "नारंगी (Orange)", "पीला (Yellow)"], ["Purple", "Green", "Orange", "Yellow"], 0,
    ["बैंगनी", "हरा", "नारंगी", "पीला"], ["Purple", "Green", "Orange", "Yellow"]],
  ["colors", "पीला और नीला रंग मिलाएँ तो क्या बनेगा?", "पीला और नीला रंग मिलाएँ तो क्या बनेगा?", "पीले और नीले रंग को मिलाने से हरा रंग बनता है।",
    "What color is made by mixing yellow and blue?", "What color is made by mixing yellow and blue?", "Mixing yellow and blue creates green.",
    ["हरा (Green)", "बैंगनी (Purple)", "नारंगी (Orange)", "गुलाबी (Pink)"], ["Green", "Purple", "Orange", "Pink"], 0,
    ["हरा", "बैंगनी", "नारंगी", "गुलाबी"], ["Green", "Purple", "Orange", "Pink"]],
  ["colors", "लाल और पीला रंग मिलाने पर कौन सा रंग बनता है?", "लाल और पीला रंग मिलाने पर कौन सा रंग बनता है?", "लाल और पीले से सुंदर नारंगी रंग बनता है।",
    "Which color comes from mixing red and yellow?", "Which color comes from mixing red and yellow?", "Red and yellow mix together to make orange.",
    ["नारंगी (Orange)", "हरा (Green)", "नीला (Blue)", "काला (Black)"], ["Orange", "Green", "Blue", "Black"], 0,
    ["नारंगी", "हरा", "नीला", "काला"], ["Orange", "Green", "Blue", "Black"]],
  ["colors", "लाल और सफ़ेद रंग मिलाने पर कौन सा रंग बनता है?", "लाल और सफ़ेद रंग मिलाने पर कौन सा रंग बनता है?", "लाल और सफ़ेद रंग मिलाकर गुलाबी यानि पिंक बनाते हैं।",
    "What soft color do you get by mixing red and white?", "What soft color do you get by mixing red and white?", "Red mixed with white makes pink.",
    ["गुलाबी (Pink)", "हरा (Green)", "भूरा (Brown)", "काला (Black)"], ["Pink", "Green", "Brown", "Black"], 0,
    ["गुलाबी", "हरा", "भूरा", "काला"], ["Pink", "Green", "Brown", "Black"]],
  ["colors", "काला और सफ़ेद रंग मिलाने से कौन सा रंग बनता है?", "काला और सफ़ेद रंग मिलाने से कौन सा रंग बनता है?", "काले और सफ़ेद रंग से स्लेटी यानि ग्रे रंग बनता है।",
    "Which color forms when black and white mix?", "Which color forms when black and white mix?", "Black and white mix together to form gray.",
    ["स्लेटी (Gray)", "लाल (Red)", "नीला (Blue)", "पीला (Yellow)"], ["Gray", "Red", "Blue", "Yellow"], 0,
    ["स्लेटी", "लाल", "नीला", "पीला"], ["Gray", "Red", "Blue", "Yellow"]],
  ["colors", "इंद्रधनुष की सबसे ऊपर वाली पट्टी किस रंग की होती है?", "इंद्रधनुष की सबसे ऊपर वाली पट्टी किस रंग की होती है?", "इंद्रधनुष की सबसे ऊपरी पट्टी लाल रंग की होती है।",
    "Which color is on the very top arch of a rainbow?", "Which color is on the very top arch of a rainbow?", "Red sits at the very top of a rainbow.",
    ["लाल (Red)", "बैंगनी (Violet)", "नीला (Blue)", "हरा (Green)"], ["Red", "Violet", "Blue", "Green"], 0,
    ["लाल", "बैंगनी", "नीला", "हरा"], ["Red", "Violet", "Blue", "Green"]],
  ["colors", "इंद्रधनुष की सबसे नीचे वाली पट्टी किस रंग की होती है?", "इंद्रधनुष की सबसे नीचे वाली पट्टी किस रंग की होती है?", "इंद्रधनुष की सबसे निचली पट्टी बैंगनी रंग की होती है।",
    "Which color is on the bottom edge of a rainbow?", "Which color is on the bottom edge of a rainbow?", "Violet is at the bottom of a rainbow.",
    ["बैंगनी (Violet)", "लाल (Red)", "पीला (Yellow)", "नारंगी (Orange)"], ["Violet", "Red", "Yellow", "Orange"], 0,
    ["बैंगनी", "लाल", "पीला", "नारंगी"], ["Violet", "Red", "Yellow", "Orange"]],
  ["colors", "इनमें से कौन सा प्राथमिक (Primary) रंग नहीं है?", "इनमें से कौन सा प्राथमिक रंग नहीं है?", "लाल, नीला और पीला प्राथमिक रंग हैं; हरा इन्हें मिलाकर बनता है।",
    "Which of these is NOT a primary paint color?", "Which of these is not a primary paint color?", "Red, yellow, and blue are primary, while green is secondary.",
    ["हरा (Green)", "लाल (Red)", "नीला (Blue)", "पीला (Yellow)"], ["Green", "Red", "Blue", "Yellow"], 0,
    ["हरा", "लाल", "नीला", "पीला"], ["Green", "Red", "Blue", "Yellow"]],
  ["colors", "ट्रैफ़िक सिग्नल की कौन सी लाइट 'रुकने' के लिए होती है?", "ट्रैफ़िक सिग्नल की कौन सी लाइट रुकने के लिए होती है?", "लाल लाइट रुकने का संकेत देती है।",
    "Which traffic light color tells cars to stop?", "Which traffic light color tells cars to stop?", "The red traffic light means stop.",
    ["लाल (Red)", "हरा (Green)", "नीला (Blue)", "पीला (Yellow)"], ["Red", "Green", "Blue", "Yellow"], 0,
    ["लाल", "हरा", "नीला", "पीला"], ["Red", "Green", "Blue", "Yellow"]],
  ["colors", "पृथ्वी को अंतरिक्ष से 'नीला ग्रह' क्यों कहते हैं?", "पृथ्वी को अंतरिक्ष से नीला ग्रह क्यों कहते हैं?", "हमारी पृथ्वी पर बहुत ज़्यादा पानी होने से यह अंतरिक्ष से नीली दिखती है।",
    "What covers most of Earth to make it look blue from space?", "What covers most of Earth to make it look blue from space?", "Huge oceans of water make Earth look blue from space.",
    ["पानी (Water)", "रेत (Sand)", "पत्थर (Rocks)", "पेड़ (Trees)"], ["Water", "Sand", "Rocks", "Trees"], 0,
    ["पानी", "रेत", "पत्थर", "पेड़"], ["Water", "Sand", "Rocks", "Trees"]],
];

if (RAW.length !== 50) throw new Error(`Expected 50 questions, got ${RAW.length}`);

function optHash(text) {
  return crypto.createHash("md5").update(text).digest("hex").slice(0, 10);
}

const draftQs = [];
const satvikHi = [];
const satvikEn = [];
const meethiHi = [];
const meethiEn = [];
const seenHiOpt = new Set();
const seenEnOpt = new Set();

RAW.forEach((row, i) => {
  const id = 8057 + i;
  const [category, prompt, ttsHi, expHi, promptEn, ttsEn, expEn, options, optionsEn, ansIdx, ttsOptsHi, ttsOptsEn] = row;
  if (new Set(options).size !== 4) throw new Error(`Dup HI options in Q${id}`);
  if (new Set(optionsEn).size !== 4) throw new Error(`Dup EN options in Q${id}`);

  draftQs.push({
    id,
    category,
    difficulty: "hard",
    prompt,
    promptEn,
    options,
    optionsEn,
    answer: options[ansIdx],
  });

  satvikHi.push({ key: `q_${id}`, lang: "hi", text: ttsHi, useCarrier: false, replace: false });
  satvikHi.push({ key: `exp_${id}`, lang: "hi", text: expHi, useCarrier: false, replace: false });
  meethiHi.push({ key: `mq_${id}`, lang: "hi", text: ttsHi, useCarrier: false, replace: false });
  meethiHi.push({ key: `mexp_${id}`, lang: "hi", text: expHi, useCarrier: false, replace: false });

  satvikEn.push({ key: `en_q_${id}`, lang: "en", text: ttsEn, useCarrier: false, replace: false });
  satvikEn.push({ key: `en_exp_${id}`, lang: "en", text: expEn, useCarrier: false, replace: false });
  meethiEn.push({ key: `en_mq_${id}`, lang: "en", text: ttsEn, useCarrier: false, replace: false });
  meethiEn.push({ key: `en_mexp_${id}`, lang: "en", text: expEn, useCarrier: false, replace: false });

  ttsOptsHi.forEach((txt) => {
    if (!seenHiOpt.has(txt)) {
      seenHiOpt.add(txt);
      const h = optHash(txt);
      satvikHi.push({ key: `opt_${h}`, lang: "hi", text: txt, useCarrier: true, replace: false });
      meethiHi.push({ key: `opt_f_${h}`, lang: "hi", text: txt, useCarrier: true, replace: false });
    }
  });
  ttsOptsEn.forEach((txt) => {
    if (!seenEnOpt.has(txt)) {
      seenEnOpt.add(txt);
      const h = optHash(txt);
      satvikEn.push({ key: `en_opt_m_${h}`, lang: "en", text: txt, useCarrier: true, replace: false });
      meethiEn.push({ key: `en_opt_${h}`, lang: "en", text: txt, useCarrier: true, replace: false });
    }
  });
});

// Strict zero-digit check across all TTS strings
const packs = [
  { file: "batch2_satvik_hi.json", name: "2027-01-batch2-hard50-satvik-hi", speaker: "satvik", voice: "Satvik", lang: "hi", clips: satvikHi },
  { file: "batch2_satvik_en.json", name: "2027-01-batch2-hard50-satvik-en", speaker: "satvik", voice: "Satvik", lang: "en", clips: satvikEn },
  { file: "batch2_meethi_hi.json", name: "2027-01-batch2-hard50-meethi-hi", speaker: "meethi", voice: "Ahana", lang: "hi", clips: meethiHi },
  { file: "batch2_meethi_en.json", name: "2027-01-batch2-hard50-meethi-en", speaker: "meethi", voice: "Ahana", lang: "en", clips: meethiEn },
];

fs.writeFileSync(path.join(__dirname, "batch2_hard_50_draft.json"), JSON.stringify(draftQs, null, 2) + "\n", "utf8");
console.log(`WROTE batch2_hard_50_draft.json: ${draftQs.length} unique Hard Qs (IDs 8057..8106)`);

let total = 0;
for (const p of packs) {
  const bad = p.clips.filter((c) => /\d/.test(c.text));
  if (bad.length) throw new Error(`Raw digits in ${p.file}: ${JSON.stringify(bad.slice(0, 3))}`);
  fs.writeFileSync(path.join(__dirname, p.file), JSON.stringify(p, null, 2) + "\n", "utf8");
  total += p.clips.length;
  console.log(`WROTE ${p.file}: ${p.clips.length} clips (${p.speaker}/${p.voice}/${p.lang})`);
}
console.log(`GRAND TOTAL BATCH 2 (50 Hard Qs across 4 specs): ${total} clips`);
