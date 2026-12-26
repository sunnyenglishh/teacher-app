import { useSyncExternalStore } from "react";

const STORAGE_KEY = "teacher_app_reduced_motion";

type Listener = () => void;
const listeners = new Set<Listener>();
let currentValue = false;
let initialized = false;

function readInitial(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "1") return true;
    if (saved === "0") return false;
    return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
  } catch {
    return false;
  }
}

function ensureInit(): void {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  currentValue = readInitial();

  try {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (mq?.addEventListener) {
      mq.addEventListener("change", (ev) => {
        if (window.localStorage.getItem(STORAGE_KEY) !== null) return;
        currentValue = ev.matches;
        listeners.forEach((fn) => fn());
      });
    }
  } catch {
    // Ignore restricted matchMedia environments
  }
}

function subscribe(listener: Listener): () => void {
  ensureInit();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): boolean {
  ensureInit();
  return currentValue;
}

function getServerSnapshot(): boolean {
  return false;
}

export function getReducedMotion(): boolean {
  return getSnapshot();
}

export function setReducedMotion(next: boolean): void {
  ensureInit();
  currentValue = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
  } catch {
    // Ignore storage quota errors
  }
  listeners.forEach((fn) => fn());
}

export function toggleReducedMotion(): void {
  setReducedMotion(!getReducedMotion());
}

export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
