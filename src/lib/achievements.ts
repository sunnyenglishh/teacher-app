import type { LevelDef, WorldLevelProgress } from "@/lib/levelProgress";

export interface AchievementDef {
  id: string;
  titleHi: string;
  titleEn: string;
  descHi: string;
  descEn: string;
  icon: "star" | "trophy" | "award" | "sparkles" | "crown" | "flask" | "palette" | "book";
  isUnlocked: (ctx: AchievementContext) => boolean;
  /** Optional progress tracker so locked badges show "7/10" gently. */
  getProgress?: (ctx: AchievementContext) => { current: number; target: number };
}

export interface AchievementContext {
  totalStars: number;
  completedCount: number;
  threeStarCount: number;
  braveTryCount: number;
  completedWorlds: number;
  completedBySubject: Record<LevelDef["category"], number>;
  melaCompleted: number;
}

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  {
    id: "first_step",
    titleHi: "पहला कदम",
    titleEn: "First Step",
    descHi: "1 लेवल पूरा करो",
    descEn: "Finish 1 level",
    icon: "star",
    isUnlocked: (c) => c.completedCount >= 1,
    getProgress: (c) => ({ current: Math.min(1, c.completedCount), target: 1 }),
  },
  {
    id: "good_kid",
    titleHi: "मेहनती सितारा",
    titleEn: "Hard Worker",
    descHi: "किसी लेवल में 3 स्टार पाओ",
    descEn: "Earn 3 stars on a level",
    icon: "award",
    isUnlocked: (c) => c.threeStarCount >= 1,
    getProgress: (c) => ({ current: Math.min(1, c.threeStarCount), target: 1 }),
  },
  {
    id: "brave_try",
    titleHi: "हिम्मत वाला",
    titleEn: "Brave Try",
    descHi: "<3 स्टार वाला लेवल फिर खेलो",
    descEn: "Replay any <3 star level",
    icon: "sparkles",
    isUnlocked: (c) => c.braveTryCount >= 1,
    getProgress: (c) => ({ current: Math.min(1, c.braveTryCount), target: 1 }),
  },
  {
    id: "star_10",
    titleHi: "तारा दोस्त",
    titleEn: "Star Starter",
    descHi: "10 स्टार जमा करो",
    descEn: "Collect 10 stars",
    icon: "star",
    isUnlocked: (c) => c.totalStars >= 10,
    getProgress: (c) => ({ current: Math.min(10, c.totalStars), target: 10 }),
  },
  {
    id: "math_whiz",
    titleHi: "गणित का जादूगर",
    titleEn: "Math Whiz",
    descHi: "3 गणित लेवल पूरे करो",
    descEn: "Finish 3 Math levels",
    icon: "sparkles",
    isUnlocked: (c) => c.completedBySubject.math >= 3,
    getProgress: (c) => ({ current: Math.min(3, c.completedBySubject.math), target: 3 }),
  },
  {
    id: "lang_buddy",
    titleHi: "भाषा दोस्त",
    titleEn: "Language Buddy",
    descHi: "3 हिंदी या अंग्रेज़ी लेवल",
    descEn: "Finish 3 Hindi/English levels",
    icon: "book",
    isUnlocked: (c) => c.completedBySubject.hindi + c.completedBySubject.english >= 3,
    getProgress: (c) => ({
      current: Math.min(3, c.completedBySubject.hindi + c.completedBySubject.english),
      target: 3,
    }),
  },
  {
    id: "little_scientist",
    titleHi: "नन्हा वैज्ञानिक",
    titleEn: "Little Scientist",
    descHi: "3 विज्ञान लेवल पूरे करो",
    descEn: "Finish 3 Science levels",
    icon: "flask",
    isUnlocked: (c) => c.completedBySubject.science >= 3,
    getProgress: (c) => ({ current: Math.min(3, c.completedBySubject.science), target: 3 }),
  },
  {
    id: "color_artist",
    titleHi: "रंग कलाकार",
    titleEn: "Color Artist",
    descHi: "3 रंग लेवल पूरे करो",
    descEn: "Finish 3 Color levels",
    icon: "palette",
    isUnlocked: (c) => c.completedBySubject.colors >= 3,
    getProgress: (c) => ({ current: Math.min(3, c.completedBySubject.colors), target: 3 }),
  },
  {
    id: "mela_hero",
    titleHi: "मेला हीरो",
    titleEn: "Mela Hero",
    descHi: "1 मेला रिव्यू (L10) पूरा करो",
    descEn: "Finish 1 Mela Review (L10)",
    icon: "trophy",
    isUnlocked: (c) => c.melaCompleted >= 1,
    getProgress: (c) => ({ current: Math.min(1, c.melaCompleted), target: 1 }),
  },
  {
    id: "world_explorer",
    titleHi: "दुनिया खोजकर्ता",
    titleEn: "World Explorer",
    descHi: "10 लेवल पूरे करो",
    descEn: "Finish 10 levels",
    icon: "trophy",
    isUnlocked: (c) => c.completedCount >= 10,
    getProgress: (c) => ({ current: Math.min(10, c.completedCount), target: 10 }),
  },
  {
    id: "world_finisher",
    titleHi: "दुनिया स्टीकर",
    titleEn: "World Sticker",
    descHi: "1 पूरी दुनिया (30 लेवल) पूरी करो",
    descEn: "Finish 1 full World (30 levels)",
    icon: "trophy",
    isUnlocked: (c) => c.completedWorlds >= 1,
    getProgress: (c) => ({ current: Math.min(1, c.completedWorlds), target: 1 }),
  },
  {
    id: "super_star",
    titleHi: "चमकता तारा",
    titleEn: "Bright Star",
    descHi: "50 स्टार जमा करो",
    descEn: "Collect 50 stars",
    icon: "crown",
    isUnlocked: (c) => c.totalStars >= 50,
    getProgress: (c) => ({ current: Math.min(50, c.totalStars), target: 50 }),
  },
  {
    id: "champion",
    titleHi: "शतक वीर",
    titleEn: "Century Hero",
    descHi: "100 स्टार जमा करो",
    descEn: "Collect 100 stars",
    icon: "crown",
    isUnlocked: (c) => c.totalStars >= 100,
    getProgress: (c) => ({ current: Math.min(100, c.totalStars), target: 100 }),
  },
  {
    id: "grand_master",
    titleHi: "सफ़र पूरा",
    titleEn: "Journey Finisher",
    descHi: "300 स्टार जमा करो (मैक्स 900)",
    descEn: "Collect 300 stars (max 900)",
    icon: "crown",
    isUnlocked: (c) => c.totalStars >= 300,
    getProgress: (c) => ({ current: Math.min(300, c.totalStars), target: 300 }),
  },
];

const ROTATION: readonly LevelDef["category"][] = ["math", "english", "hindi", "science", "colors"];

export function buildAchievementContext(progress: WorldLevelProgress): AchievementContext {
  const completedBySubject: Record<LevelDef["category"], number> = {
    math: 0,
    english: 0,
    hindi: 0,
    science: 0,
    colors: 0,
  };
  let totalStars = 0;
  let threeStarCount = 0;
  let melaCompleted = 0;
  const worldCounts: Record<number, number> = {};
  const completedKeys = Object.keys(progress.completedIds);

  for (const [id, stars] of Object.entries(progress.bestStarsById)) {
    totalStars += stars;
    if (stars >= 3) threeStarCount++;
    const match = /^w(\d+)-c\d+-l(\d+)$/.exec(id);
    if (match) {
      const wNum = Number(match[1]);
      const lNum = Number(match[2]);
      worldCounts[wNum] = (worldCounts[wNum] ?? 0) + 1;
      if (lNum >= 1 && lNum <= 10) {
        completedBySubject[ROTATION[(lNum - 1) % ROTATION.length]]++;
        if (lNum === 10) melaCompleted++;
      }
    }
  }
  const completedWorlds = Object.values(worldCounts).filter((cnt) => cnt >= 30).length;

  return {
    totalStars,
    completedCount: completedKeys.length,
    threeStarCount,
    braveTryCount: progress.braveTryCount ?? 0,
    completedWorlds,
    completedBySubject,
    melaCompleted,
  };
}

export function getKidTitle(totalStars: number, lang: "hi" | "en"): string {
  if (totalStars >= 300) return lang === "hi" ? "सुपर लीजेंड" : "Super Legend";
  if (totalStars >= 100) return lang === "hi" ? "चैम्पियन" : "Champion";
  if (totalStars >= 50) return lang === "hi" ? "सुपर स्टार" : "Super Star";
  if (totalStars >= 10) return lang === "hi" ? "तारा दोस्त" : "Star Friend";
  return lang === "hi" ? "नन्हा दोस्त" : "Little Explorer";
}
