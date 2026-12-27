import fs from "node:fs";
import path from "node:path";

const qPath = path.resolve("data/questions.json");
const questions = JSON.parse(fs.readFileSync(qPath, "utf-8"));

const EN_MAP = {
  // English category Hindi prompts
  16: ["What comes after A, B, C?", ["D", "F", "Z", "M"]],
  19: ["What comes after E, F, G?", ["K", "H", "P", "T"]],
  26: ["What comes after I, J, K?", ["L", "N", "Q", "R"]],
  30: ["What is the last letter after X, Y?", ["Z", "W", "V", "U"]],

  // Hindi category (31..45)
  31: ["Which vowel comes after अ, आ, इ?", ["ई (Ee)", "उ (U)", "क (Ka)", "म (Ma)"]],
  32: ["What word starts with 'क' (Ka)?", ["Kamal / Lotus 🌸", "Aam / Mango 🥭", "Machhli / Fish 🐟", "Nal / Tap 🚰"]],
  33: ["What color is a ripe mango?", ["Yellow 💛", "Blue 💙", "Black 🖤", "White 🤍"]],
  34: ["Which letter comes after क, ख?", ["ग (Ga)", "च (Cha)", "प (Pa)", "र (Ra)"]],
  35: ["What word starts with 'म' (Ma)?", ["Machhli / Fish 🐟", "Kamal / Lotus 🌸", "Ghar / House 🏠", "Phal / Fruit 🍎"]],
  36: ["What word starts with 'अ' (A)?", ["Anaar / Pomegranate 🍎", "Aam / Mango 🥭", "Imli / Tamarind 🌿", "Oont / Camel 🐪"]],
  37: ["What word starts with 'आ' (Aa)?", ["Aam / Mango 🥭", "Kamal / Lotus 🌸", "Chammach / Spoon 🥄", "Ghar / House 🏠"]],
  38: ["What word starts with 'ग' (Ga)?", ["Gamla / Pot 🌿", "Ghadi / Clock ⏰", "Chashma / Glasses 👓", "Chhata / Umbrella ☂️"]],
  39: ["What word starts with 'घ' (Gha)?", ["Ghar / House 🏠", "Phal / Fruit 🍎", "Bakri / Goat 🐐", "Rath / Chariot 🛞"]],
  40: ["What word starts with 'च' (Cha)?", ["Chammach / Spoon 🥄", "Jahaaz / Ship 🚢", "Tamatar / Tomato 🍅", "Titli / Butterfly 🦋"]],
  41: ["What word starts with 'छ' (Chha)?", ["Chhata / Umbrella ☂️", "Jhanda / Flag 🚩", "Damru / Drum 🥁", "Patang / Kite 🪁"]],
  42: ["What word starts with 'ज' (Ja)?", ["Jahaaz / Ship 🚢", "Laddu 🟡", "Haathi / Elephant 🐘", "Sher / Lion 🦁"]],
  43: ["What word starts with 'ट' (Ta)?", ["Tamatar / Tomato 🍅", "Kela / Banana 🍌", "Santra / Orange 🍊", "Angoor / Grapes 🍇"]],
  44: ["What word starts with 'प' (Pa)?", ["Patang / Kite 🪁", "Naav / Boat ⛵", "Gulaab / Rose 🌹", "Taala / Lock 🔒"]],
  45: ["What word starts with 'फ' (Pha)?", ["Phal / Fruit 🍎", "Jungle / Forest 🌳", "Chanda / Moon 🌙", "Sooraj / Sun ☀️"]],

  // Science (46..60)
  46: ["What color is the sky during the day?", ["Blue ☁️", "Black 🌑", "Green 🌿", "Red ❤️"]],
  47: ["How many fingers are on one hand?", ["3", "4", "5", "6"]],
  48: ["Who gives us light during the day?", ["Sun ☀️", "Moon 🌙", "Clouds ☁️", "Trees 🌳"]],
  49: ["What do plants give us to breathe?", ["Oxygen 🌿", "Smoke 💨", "Sand 🏜️", "Snow ❄️"]],
  50: ["How many colors are in a Rainbow?", ["3", "5", "7", "9"]],
  51: ["What shines in the sky at night?", ["Moon & Stars 🌙", "Sun ☀️", "Rainbow 🌈", "Snow ❄️"]],
  52: ["Where does a fish live?", ["In water 🐟", "On a tree 🌳", "In the sky ☁️", "In sand 🏜️"]],
  53: ["What color are most tree leaves?", ["Green 🌿", "Blue 💙", "Pink 🩷", "Purple 💜"]],
  54: ["Which animal gives us milk?", ["Cow 🐄", "Lion 🦁", "Crow 🐦", "Fish 🐟"]],
  55: ["How does ice feel when you touch it?", ["Cold ❄️", "Hot 🔥", "Sweet 🍬", "Spicy 🌶️"]],
  56: ["Where does rain come from?", ["From clouds 🌧️", "From mountains ⛰️", "From trees 🌳", "From roads 🛣️"]],
  57: ["Which body part do we use to see?", ["Eyes 👀", "Ears 👂", "Hands 🖐️", "Feet 🦶"]],
  58: ["Which body part do we use to hear?", ["Ears 👂", "Nose 👃", "Eyes 👀", "Hands 🖐️"]],
  59: ["Which animal is called the King of the Jungle?", ["Lion 🦁", "Cat 🐱", "Rabbit 🐰", "Goat 🐐"]],
  60: ["How does fire feel if you touch it?", ["Hot 🔥", "Cold ❄️", "Wet 💧", "Sweet 🍯"]],

  // Hindi (131..165)
  131: ["What word starts with 'उ' (U)?", ["Ullu / Owl", "Aam / Mango", "Kamal / Lotus", "Patang / Kite"]],
  132: ["What word starts with 'ऊ' (Oo)?", ["Oon / Wool", "Anaar / Pomegranate", "Ghar / House", "Bus"]],
  133: ["What word starts with 'ए' (E)?", ["Edi / Heel", "Aag / Fire", "Nal / Tap", "Phal / Fruit"]],
  134: ["What word starts with 'ऐ' (Ai)?", ["Ainak / Glasses", "Kamal / Lotus", "Jahaaz / Ship", "Aam / Mango"]],
  135: ["What word starts with 'ओ' (O)?", ["Okhli / Mortar", "Patang / Kite", "Seb / Apple", "Gaay / Cow"]],
  136: ["What word starts with 'अं' (An)?", ["Angoor / Grapes", "Aam / Mango", "Kela / Banana", "Seb / Apple"]],
  137: ["What word starts with 'ख' (Kha)?", ["Khargosh / Rabbit", "Sher / Lion", "Haathi / Elephant", "Gaay / Cow"]],
  138: ["Which letter comes after च, छ?", ["ज (Ja)", "क (Ka)", "प (Pa)", "म (Ma)"]],
  139: ["What word starts with 'त' (Ta)?", ["Tarbooz / Watermelon", "Tamatar / Tomato", "Aam / Mango", "Kela / Banana"]],
  140: ["What word starts with 'थ' (Tha)?", ["Thermos", "Chammach / Spoon", "Gamla / Pot", "Chhata / Umbrella"]],
  141: ["What word starts with 'द' (Da)?", ["Dawaat / Inkpot", "Kitaab / Book", "Pen", "Ball"]],
  142: ["What word starts with 'ध' (Dha)?", ["Dhanush / Bow", "Talwaar / Sword", "Gend / Ball", "Patang / Kite"]],
  143: ["What word starts with 'न' (Na)?", ["Nal / Tap", "Ghar / House", "Ped / Tree", "Chaand / Moon"]],
  144: ["What word starts with 'ब' (Ba)?", ["Batakh / Duck", "Sher / Lion", "Gaay / Cow", "Haathi / Elephant"]],
  145: ["What word starts with 'भ' (Bha)?", ["Bhaalu / Bear", "Billi / Cat", "Chooha / Mouse", "Machhli / Fish"]],
  146: ["What word starts with 'र' (Ra)?", ["Rath / Chariot", "Jahaaz / Ship", "Naav / Boat", "Bus"]],
  147: ["What word starts with 'ल' (La)?", ["Lattu / Spinning Top", "Gend / Ball", "Patang / Kite", "Car"]],
  148: ["What word starts with 'व' (Va)?", ["Van / Forest", "Ghar / House", "Kamra / Room", "Sadak / Road"]],
  149: ["What word starts with 'स' (Sa)?", ["Sapera / Snake Charmer", "Doctor", "Kisaan / Farmer", "Teacher"]],
  150: ["What word starts with 'ह' (Ha)?", ["Haathi / Elephant", "Bandar / Monkey", "Hiran / Deer", "Sher / Lion"]],
  151: ["What is the opposite of Day (दिन)?", ["Night (रात)", "Morning (सुबह)", "Evening (शाम)", "Sunlight (धूप)"]],
  152: ["What is the opposite of Big (बड़ा)?", ["Small (छोटा)", "Tall (लंबा)", "Fat (मोटा)", "Fast (तेज़)"]],
  153: ["What is the opposite of Up (ऊपर)?", ["Down (नीचे)", "Inside (अंदर)", "Outside (बाहर)", "Near (पास)"]],
  154: ["What is the opposite of Inside (अंदर)?", ["Outside (बाहर)", "Down (नीचे)", "Front (आगे)", "Back (पीछे)"]],
  155: ["What is the opposite of Hot (गर्म)?", ["Cold (ठंडा)", "Sweet (मीठा)", "Sour (खट्टा)", "Bitter (कड़वा)"]],
  156: ["What is the opposite of Sweet (मीठा)?", ["Bitter (कड़वा)", "Salty (नमकीन)", "Cold (ठंडा)", "Green (हरा)"]],
  157: ["What is the opposite of Black (काला)?", ["White (सफ़ेद)", "Red (लाल)", "Blue (नीला)", "Yellow (पीला)"]],
  158: ["What is the opposite of Laugh (हँसना)?", ["Cry (रोना)", "Sleep (सोना)", "Eat (खाना)", "Play (खेलना)"]],
  159: ["What is the name of our country?", ["India (भारत)", "Moon", "Sun", "Himalayas"]],
  160: ["Which is our National Bird?", ["Peacock (मोर)", "Crow", "Parrot", "Pigeon"]],
  161: ["Which is our National Flower?", ["Lotus (कमल)", "Rose", "Marigold", "Jasmine"]],
  162: ["Which is our National Animal?", ["Tiger (बाघ)", "Cow", "Elephant", "Horse"]],
  163: ["What is the first day of the week?", ["Monday (सोमवार)", "Sunday (रविवार)", "Friday (शुक्रवार)", "Saturday (शनिवार)"]],
  164: ["How many colors are in the Indian Tricolor?", ["3", "2", "4", "5"]],
  165: ["Which letter comes after प, फ, ब?", ["भ (Bha)", "क (Ka)", "च (Cha)", "ट (Ta)"]],

  // Science (166..200)
  166: ["Which body part do we use to smell?", ["Nose", "Ears", "Eyes", "Hands"]],
  167: ["Which body part helps us taste food?", ["Tongue", "Nose", "Ears", "Feet"]],
  168: ["What do we use to walk?", ["Legs / Feet", "Ears", "Nose", "Eyes"]],
  169: ["What color are healthy teeth?", ["White", "Black", "Blue", "Green"]],
  170: ["How many wheels does a car have?", ["4", "2", "3", "6"]],
  171: ["How many wheels does a bicycle have?", ["2", "4", "3", "1"]],
  172: ["What does a plant need to grow?", ["Water & Sunlight", "Toys", "TV", "Ice"]],
  173: ["Who makes honey?", ["Honeybee", "Cat", "Fish", "Cow"]],
  174: ["Who lays eggs?", ["Hen", "Cow", "Dog", "Goat"]],
  175: ["Which animal gives us wool?", ["Sheep", "Lion", "Fish", "Crow"]],
  176: ["Which is the fastest running land animal?", ["Cheetah", "Turtle", "Elephant", "Cow"]],
  177: ["Which is the tallest animal?", ["Giraffe", "Mouse", "Cat", "Frog"]],
  178: ["Which animal is called the Ship of the Desert?", ["Camel", "Elephant", "Horse", "Lion"]],
  179: ["What do trees give us?", ["Fruits & Shade", "Plastic", "Mobile Phones", "Iron"]],
  180: ["What color is pure water?", ["Colorless", "Red", "Black", "Yellow"]],
  181: ["In which direction does the Sun rise?", ["East", "West", "North", "South"]],
  182: ["In which direction does the Sun set?", ["West", "East", "North", "South"]],
  183: ["Which planet do we live on?", ["Earth", "Moon", "Sun", "Stars"]],
  184: ["Where does an airplane fly?", ["In the sky", "In water", "Underground", "On the road"]],
  185: ["Where does a boat sail?", ["In water", "On the road", "In the sky", "On a tree"]],
  186: ["Which traffic light color means STOP?", ["Red", "Green", "Yellow", "Blue"]],
  187: ["Which traffic light color means GO?", ["Green", "Red", "Black", "White"]],
  188: ["What kind of clothes do we wear in summer?", ["Light cotton clothes", "Woolen sweaters", "Raincoats", "Blankets"]],
  189: ["What do we wear in winter to stay warm?", ["Sweater", "Raincoat", "Umbrella", "Sunglasses"]],
  190: ["What protects us from getting wet in the rain?", ["Umbrella", "Sweater", "Fan", "Ball"]],
  191: ["What color is a carrot?", ["Red-Orange", "Blue", "Black", "White"]],
  192: ["Where do potatoes grow?", ["Underground", "On top of trees", "In the sky", "In water"]],
  193: ["What do birds use to fly?", ["Wings", "Feet", "Teeth", "Tail"]],
  194: ["Which fruit does a monkey love the most?", ["Banana", "Chili", "Lemon", "Onion"]],
  195: ["Where does a frog live?", ["Both water & land", "Only in fire", "Only in the sky", "Only in trees"]],
  196: ["What should we do before eating food?", ["Wash our hands", "Watch TV", "Jump", "Go to sleep"]],
  197: ["How many times a day should we brush our teeth?", ["2 times", "0 times", "10 times", "5 times"]],
  198: ["Where should we throw trash?", ["In a dustbin", "On the road", "On the bed", "In a river"]],
  199: ["What is good for healthy eyesight?", ["Green vegetables", "Too much mobile", "Dirt", "Candy"]],
  200: ["How many main seasons are in a year in India?", ["3", "1", "8", "10"]],

  // Colors (201..220)
  201: ["Which color is this?", ["Red", "Blue", "Green", "Yellow"]],
  202: ["Which color is this?", ["Blue", "Red", "Yellow", "Black"]],
  203: ["Which color is this?", ["Green", "Pink", "Black", "Orange"]],
  204: ["Which color is this?", ["Yellow", "Blue", "Brown", "White"]],
  205: ["Which color is this?", ["Orange", "Green", "Black", "Blue"]],
  206: ["Which color is this?", ["Pink", "Green", "Black", "Brown"]],
  207: ["Which color is this?", ["Purple", "Yellow", "White", "Red"]],
  208: ["Which color is this?", ["White", "Black", "Red", "Green"]],
  209: ["Which color is this?", ["Black", "White", "Yellow", "Pink"]],
  210: ["Which color is this?", ["Brown", "Blue", "Green", "Pink"]],
  211: ["Pick the color of a red tomato!", ["Red", "Green", "Blue", "Purple"]],
  212: ["Pick the color of a ripe banana!", ["Yellow", "Black", "Blue", "Red"]],
  213: ["Pick the color of green grass!", ["Green", "Red", "Pink", "White"]],
  214: ["Pick the color of ocean water!", ["Blue", "Orange", "Brown", "Black"]],
  215: ["Pick the color of a white rabbit!", ["White", "Red", "Green", "Purple"]],
  216: ["Pick the color of an orange!", ["Orange", "Blue", "Black", "Pink"]],
  217: ["Pick the color of a lotus flower!", ["Pink", "Black", "Brown", "Yellow"]],
  218: ["Pick the color of an eggplant (brinjal)!", ["Purple", "Green", "White", "Red"]],
  219: ["Pick the color of chocolate!", ["Brown", "Yellow", "Blue", "White"]],
  220: ["Pick the color of a crow!", ["Black", "White", "Green", "Pink"]],
};

let updated = 0;
for (const q of questions) {
  if (EN_MAP[q.id]) {
    q.promptEn = EN_MAP[q.id][0];
    q.optionsEn = EN_MAP[q.id][1];
    updated++;
  } else {
    // Already universal English or Math ("2 + 2 = ?", "A for ... ?", etc.)
    q.promptEn = q.prompt;
    q.optionsEn = q.options;
  }
}

fs.writeFileSync(qPath, JSON.stringify(questions, null, 2) + "\n", "utf-8");
console.log(`Updated ${updated} translated questions; total bilingual questions: ${questions.length}`);
