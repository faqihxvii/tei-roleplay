import { useState } from 'react';

/**
 * Half-finished answers (quiz, guesses, survey), kept for this tab. A phone that reloads, or a
 * facilitator who moves the class on and back, never costs a player what they already filled in.
 */
export function useDraft<T>(key: string, empty: T): [T, (next: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = sessionStorage.getItem(`tei:draf:${key}`);
      return saved === null ? empty : (JSON.parse(saved) as T);
    } catch {
      return empty;
    }
  });
  return [value, next => {
    setValue(next);
    try { sessionStorage.setItem(`tei:draf:${key}`, JSON.stringify(next)); } catch { /* private mode: this screen's state is enough */ }
  }];
}
