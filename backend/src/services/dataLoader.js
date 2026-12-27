import fs from "node:fs";
import path from "node:path";
import { ENV } from "../config/env.js";

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, "utf-8"));
  } catch (err) {
    console.error(`[dataLoader] Failed reading ${filePath}:`, err.message);
    return fallback;
  }
}

class AppDataLoader {
  constructor() {
    this.questions = [];
    this.hardQuestions = [];
    this.manifest = {};
    this.voiceProfiles = {};
    this.teachers = {};
    this.existingLipsync = new Set();
    this.loadedAt = null;
  }

  load() {
    this.questions = readJsonSafe(path.join(ENV.DATA_DIR, "questions.json"), []);
    this.hardQuestions = readJsonSafe(path.join(ENV.DATA_DIR, "hard_questions.json"), []);
    this.manifest = readJsonSafe(path.join(ENV.PUBLIC_DIR, "audio", "manifest.json"), {});
    this.voiceProfiles = readJsonSafe(path.join(ENV.DATA_DIR, "voice_profiles.json"), {});

    // Index teacher JSONs from data/teachers/
    this.teachers = {};
    const teachersDir = path.join(ENV.DATA_DIR, "teachers");
    if (fs.existsSync(teachersDir)) {
      for (const file of fs.readdirSync(teachersDir)) {
        if (!file.endsWith(".json")) continue;
        const data = readJsonSafe(path.join(teachersDir, file), null);
        if (data?.id) this.teachers[data.id] = data;
      }
    }

    // Index ONLY existing lipsync JSONs on disk so the client NEVER fires 404 requests!
    this.existingLipsync = new Set();
    const lsDir = path.join(ENV.PUBLIC_DIR, "audio", "lipsync");
    if (fs.existsSync(lsDir)) {
      for (const file of fs.readdirSync(lsDir)) {
        if (file.endsWith(".json")) {
          this.existingLipsync.add(file.slice(0, -5));
        }
      }
    }

    this.loadedAt = new Date().toISOString();
    return this;
  }

  getAllQuestions() {
    return [...this.questions, ...this.hardQuestions];
  }

  getStats() {
    return {
      loadedAt: this.loadedAt,
      baseQuestions: this.questions.length,
      hardQuestions: this.hardQuestions.length,
      audioClips: Object.keys(this.manifest).length,
      lipsyncFiles: this.existingLipsync.size,
      teachersLoaded: Object.keys(this.teachers),
    };
  }
}

export const dataLoader = new AppDataLoader().load();
