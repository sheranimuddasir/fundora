import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { readSession } from "./api";

const PREFIX = "fundora:saved";
const EVENT = "fundora:saved-change";

function storageKey() {
  const userId = readSession()?.user?.id;
  return userId ? `${PREFIX}:${userId}` : null;
}

export function getSavedIds() {
  const key = storageKey();
  if (!key) return [];
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function broadcast() {
  window.dispatchEvent(new Event(EVENT));
}

export function toggleSavedId(id) {
  const key = storageKey();
  if (!key) return false;
  const current = getSavedIds();
  const next = current.includes(id) ? current.filter((item) => item !== id) : [id, ...current];
  localStorage.setItem(key, JSON.stringify(next));
  broadcast();
  return next.includes(id);
}

export function clearSavedIds() {
  const key = storageKey();
  if (!key) return;
  localStorage.setItem(key, JSON.stringify([]));
  broadcast();
}

export function useSaved(id) {
  const { isAuthed, openAuthPrompt } = useAuth();
  const [saved, setSaved] = useState(() => (id && isAuthed ? getSavedIds().includes(id) : false));

  useEffect(() => {
    if (!id) return undefined;
    const sync = () => setSaved(isAuthed ? getSavedIds().includes(id) : false);
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [id, isAuthed]);

  function toggle() {
    if (!isAuthed) {
      openAuthPrompt();
      return;
    }
    setSaved(toggleSavedId(id));
  }

  return [saved, toggle];
}

export { EVENT as SAVED_EVENT };
