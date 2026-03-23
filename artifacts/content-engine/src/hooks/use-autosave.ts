import { useState, useRef, useCallback, useEffect } from "react";

export type AutosaveStatus = "idle" | "typing" | "saving" | "saved" | "error";

/**
 * useAutosave — debounced autosave hook.
 *
 * Usage:
 *   const autosave = useAutosave(async (data) => { await saveToApi(data); }, 1000);
 *   autosave.trigger(formValues); // call on every field change
 *   autosave.markSaved();         // call after dialog opens with existing data
 *   autosave.reset();             // call when dialog closes / unmounts
 *
 * Status flow:
 *   idle → typing (on trigger) → saving (after debounce) → saved | error
 *   typing/saved/error → typing (on next trigger)
 */
export function useAutosave<T>(
  saveFn: (data: T) => Promise<void>,
  delay = 1000,
) {
  const [status, setStatus] = useState<AutosaveStatus>("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Stable ref to saveFn so the timeout callback never captures a stale closure
  const saveFnRef = useRef(saveFn);
  useEffect(() => { saveFnRef.current = saveFn; });

  const trigger = useCallback((data: T) => {
    setStatus("typing");

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(async () => {
      setStatus("saving");
      try {
        await saveFnRef.current(data);
        setStatus("saved");
      } catch {
        setStatus("error");
      }
    }, delay);
  }, [delay]);

  const markSaved = useCallback(() => {
    setStatus("saved");
  }, []);

  const reset = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setStatus("idle");
  }, []);

  // Clear timer on unmount
  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  return { status, trigger, markSaved, reset };
}
