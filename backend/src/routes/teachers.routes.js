import { dataLoader } from "../services/dataLoader.js";

const CHARACTER_BIBLE_DEFAULTS = {
  meethi_madam: {
    name: "मीठी मैडम",
    nameEn: "Meethi Madam",
    pointer: "फूल वाली डंडी",
    catchphrase: "अरे वाह, मेरे लड्डू!",
    mayaVoice: "Ahana",
  },
  scientist: {
    name: "वैज्ञानिक अंकल",
    nameEn: "Scientist Uncle",
    pointer: "रोशनी वाला एंटीना",
    catchphrase: "धमाका! दिमाग चल गया!",
    mayaVoice: "Satvik",
  },
  aryabhata: {
    name: "आर्यभट्ट जी",
    nameEn: "Aryabhata Ji",
    pointer: "लकड़ी की कलम",
    catchphrase: "शून्य गलती, पूरे अंक!",
    mayaVoice: "Satvik",
  },
  danda_sir: {
    name: "जादू सर",
    nameEn: "Jadu Sir",
    pointer: "तारे वाली जादुई छड़ी",
    catchphrase: "छू-मंतर, जवाब अंदर!",
    mayaVoice: "Satvik",
  },
  gappu_robot: {
    name: "गप्पू रोबोट",
    nameEn: "Gappu Robot",
    pointer: "लंबी होने वाली उँगली",
    catchphrase: "बीप-बूप! सुपर चार्ज!",
    mayaVoice: "Satvik",
  },
  guddi: {
    name: "गुड्डी हाथी",
    nameEn: "Guddi Elephant",
    pointer: "प्यारी सूँड़",
    catchphrase: "सूँड़ उठाओ, फिर से लगाओ!",
    mayaVoice: "Ahana",
  },
  sheru: {
    name: "शेरू सर",
    nameEn: "Sheru Sir",
    pointer: "जादुई चश्मा व छड़ी",
    catchphrase: "धड़ाम-धूम, दिमाग़ बूम!",
    mayaVoice: "Satvik",
  },
};

export function handleTeachersRoute() {
  const voiceTeachers = dataLoader.voiceProfiles?.teachers ?? {};
  const ids = Array.from(
    new Set([...Object.keys(CHARACTER_BIBLE_DEFAULTS), ...Object.keys(voiceTeachers), ...Object.keys(dataLoader.teachers)])
  );

  const list = ids.map((id) => {
    const def = CHARACTER_BIBLE_DEFAULTS[id] ?? {};
    const t = dataLoader.teachers[id] ?? {};
    const v = voiceTeachers[id] ?? {};
    const name = def.name ?? t.name ?? v.name ?? id;
    const catchphrase = t.catchphrase ?? def.catchphrase ?? null;
    return {
      id,
      name,
      nameHi: name,
      nameEn: def.nameEn ?? t.nameEn ?? v.nameEn ?? id,
      subtitle: t.subtitle ?? v.tone ?? "",
      pointer: t.pointer ?? def.pointer ?? null,
      catchphrase,
      catchphraseHi: catchphrase,
      mayaVoice: v.mayaVoice ?? t.voice?.mayaVoice ?? def.mayaVoice ?? null,
      alternateVoice: v.alternateVoice ?? t.voice?.alternateVoice ?? null,
      has3DModel: true,
    };
  });

  return {
    status: 200,
    body: {
      ok: true,
      stage: "teachers_ready",
      count: list.length,
      teachers: list,
    },
  };
}
