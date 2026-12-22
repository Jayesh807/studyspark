"use client";

import { useMemo, useSyncExternalStore } from "react";
import { useAppStore } from "@/lib/store";

type DraftKey = "notes" | "pdf-studio" | "question" | "resume" | "qr-text" | "qr-message";

const empty = { text: "", failed: false };

// Only string inputs cross this boundary. Personal form drafts expire with the tab.
export function createTextDraft(name: DraftKey, userId?: string | null) {
  const key = JSON.stringify(["studysparks", "draft-v1", userId ?? null, name]);
  const storage = name === "notes" || name === "pdf-studio" ? "localStorage" : "sessionStorage";
  let snapshot: typeof empty | undefined;
  const listeners = new Set<() => void>();

  function read() {
    if (!snapshot) {
      try {
        snapshot = { text: window[storage].getItem(key) ?? "", failed: false };
      } catch {
        snapshot = { text: "", failed: true };
      }
    }
    return snapshot;
  }

  // Write immediately so navigating away cannot discard the final keystroke.
  function save(text: string) {
    try {
      if (text) window[storage].setItem(key, text);
      else window[storage].removeItem(key);
      snapshot = { text, failed: false };
    } catch {
      snapshot = { text, failed: true };
    }
    listeners.forEach(notify => notify());
  }

  function subscribe(notify: () => void) {
    listeners.add(notify);
    return () => { listeners.delete(notify); };
  }

  return { read, save, subscribe };
}

export function useTextDraft(name: DraftKey) {
  const userId = useAppStore((state) => state.user?.id);
  const store = useMemo(() => createTextDraft(name, userId), [name, userId]);
  const draft = useSyncExternalStore(store.subscribe, store.read, () => empty);
  return [draft.text, store.save, draft.failed] as const;
}
