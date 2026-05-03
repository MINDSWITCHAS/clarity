import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pencil, X, Plus, Loader2, RotateCcw, Check } from "lucide-react";
import {
  useUpdateProject,
  getListProjectsQueryKey,
  type Project,
  type UpdateProjectBody,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  getCurrentContext,
  nowInCopenhagen,
  DANISH_TONE_RULES,
  INTERNATIONAL_TONE_RULES,
  type Market,
  type ToneOverrideMap,
  type ToneOverrideMarket,
  type CalendarOverrideMap,
  type CalendarOverrideMarket,
  type CustomCalendarEvent,
} from "@workspace/market-intelligence";
import { useI18n } from "@/i18n/use-i18n";
import { useToast } from "@/hooks/use-toast";

type Props = {
  project: Project;
  market: "dansk" | "international";
};

type CadenceKind = "normal" | "increase" | "reduce" | "pause";

function dedupeStrings(arr: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of arr) {
    const t = v.trim();
    if (!t) continue;
    const k = t.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(t);
  }
  return out;
}

export function MarketContextEditor({ project, market }: Props) {
  const { t, locale } = useI18n();
  const e = t.marketHero.editor;
  const stilPresets = t.brainpooling.stilChips;
  const undgaaPresets = t.brainpooling.undgaaChips;

  const internalMarket: Market = market === "dansk" ? "danish" : "international";
  const [editing, setEditing] = useState(false);

  // Auto-close the editor when the user switches market or project to avoid
  // accidentally saving Dansk-typed values under the International bucket
  // (or carrying state across projects).
  const lastKeyRef = useRef<string>(`${project.id}:${internalMarket}`);
  useEffect(() => {
    const key = `${project.id}:${internalMarket}`;
    if (lastKeyRef.current !== key) {
      lastKeyRef.current = key;
      setEditing(false);
    }
  }, [project.id, internalMarket]);

  // Rehydrate persisted-overrides snapshot when the project itself changes,
  // so reopening with a different project does not leak prior overrides.
  const lastProjectIdRef = useRef<number>(project.id);
  const updateMutation = useUpdateProject();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const baseTone = internalMarket === "danish" ? DANISH_TONE_RULES : INTERNATIONAL_TONE_RULES;
  const baseAvoid = useMemo(
    () => [
      ...baseTone.discourageWords,
      ...(locale === "da" ? baseTone.discoursePhrasesDa : baseTone.discoursePhrasesEn),
    ],
    [baseTone, locale],
  );
  const basePrefer = useMemo(
    () => (locale === "da" ? baseTone.preferredAnglesDa : baseTone.preferredAnglesEn),
    [baseTone, locale],
  );

  // Track latest persisted overrides locally so consecutive edits across markets
  // merge against the freshest data instead of the (possibly stale) project prop.
  const [persistedTone, setPersistedTone] = useState<ToneOverrideMap | null>(
    () => (project.toneOverride ?? null) as ToneOverrideMap | null,
  );
  const [persistedCal, setPersistedCal] = useState<CalendarOverrideMap | null>(
    () => (project.calendarOverride ?? null) as CalendarOverrideMap | null,
  );

  useEffect(() => {
    if (lastProjectIdRef.current !== project.id) {
      lastProjectIdRef.current = project.id;
      setPersistedTone((project.toneOverride ?? null) as ToneOverrideMap | null);
      setPersistedCal((project.calendarOverride ?? null) as CalendarOverrideMap | null);
      return;
    }
    // Same project id: rehydrate from props only when the user is not actively
    // editing, so background updates (e.g. one-time brainpooling migration that
    // PATCHes the project after mount) don't get clobbered on next save.
    if (!editing) {
      setPersistedTone((project.toneOverride ?? null) as ToneOverrideMap | null);
      setPersistedCal((project.calendarOverride ?? null) as CalendarOverrideMap | null);
    }
  }, [project.id, project.toneOverride, project.calendarOverride, editing]);

  const initialTone: ToneOverrideMarket = useMemo(
    () => (persistedTone?.[internalMarket] ?? {}) as ToneOverrideMarket,
    [persistedTone, internalMarket],
  );
  const initialCal: CalendarOverrideMarket = useMemo(
    () => (persistedCal?.[internalMarket] ?? {}) as CalendarOverrideMarket,
    [persistedCal, internalMarket],
  );

  // Local edit state
  const [toneSummary, setToneSummary] = useState<string>(initialTone.summary ?? "");
  const [toneAvoid, setToneAvoid] = useState<string[]>(
    initialTone.avoid && initialTone.avoid.length > 0 ? initialTone.avoid : baseAvoid,
  );
  const [tonePrefer, setTonePrefer] = useState<string[]>(
    initialTone.prefer && initialTone.prefer.length > 0 ? initialTone.prefer : basePrefer,
  );
  const [seasonLabel, setSeasonLabel] = useState<string>(initialCal.seasonLabel ?? "");
  const [cadenceNote, setCadenceNote] = useState<string>(initialCal.cadenceNote ?? "");
  const [hideEvents, setHideEvents] = useState<string[]>(initialCal.hideEvents ?? []);
  const [customEvents, setCustomEvents] = useState<CustomCalendarEvent[]>(initialCal.customEvents ?? []);

  const [avoidInput, setAvoidInput] = useState("");
  const [preferInput, setPreferInput] = useState("");
  const [customName, setCustomName] = useState("");
  const [customDate, setCustomDate] = useState("");
  const [customNote, setCustomNote] = useState("");
  const [customCadence, setCustomCadence] = useState<CadenceKind>("normal");

  const today = useMemo(() => nowInCopenhagen(), []);
  const upcoming = useMemo(() => {
    const ctx = getCurrentContext(internalMarket, today);
    return [...ctx.activeEvents, ...ctx.upcomingEvents].slice(0, 8);
  }, [internalMarket, today]);

  const enterEdit = useCallback(() => {
    setToneSummary(initialTone.summary ?? "");
    setToneAvoid(initialTone.avoid && initialTone.avoid.length > 0 ? initialTone.avoid : baseAvoid);
    setTonePrefer(initialTone.prefer && initialTone.prefer.length > 0 ? initialTone.prefer : basePrefer);
    setSeasonLabel(initialCal.seasonLabel ?? "");
    setCadenceNote(initialCal.cadenceNote ?? "");
    setHideEvents(initialCal.hideEvents ?? []);
    setCustomEvents(initialCal.customEvents ?? []);
    setAvoidInput("");
    setPreferInput("");
    setCustomName("");
    setCustomDate("");
    setCustomNote("");
    setCustomCadence("normal");
    setEditing(true);
  }, [initialTone, initialCal, baseAvoid, basePrefer]);

  const cancel = useCallback(() => setEditing(false), []);

  const reset = useCallback(() => {
    setToneSummary("");
    setToneAvoid(baseAvoid);
    setTonePrefer(basePrefer);
    setSeasonLabel("");
    setCadenceNote("");
    setHideEvents([]);
    setCustomEvents([]);
  }, [baseAvoid, basePrefer]);

  const buildPayload = useCallback(() => {
    const otherTone = persistedTone;
    const otherCal = persistedCal;

    const toneMarket: ToneOverrideMarket = {};
    const trimmedSummary = toneSummary.trim();
    if (trimmedSummary) toneMarket.summary = trimmedSummary;
    // Flush any pending text from the add-pill inputs so users don't lose work
    // if they type a phrase and click Save without pressing Enter.
    const pendingAvoid = avoidInput.trim();
    const pendingPrefer = preferInput.trim();
    const avoidWithPending = pendingAvoid ? [...toneAvoid, pendingAvoid] : toneAvoid;
    const preferWithPending = pendingPrefer ? [...tonePrefer, pendingPrefer] : tonePrefer;
    const avoidClean = dedupeStrings(avoidWithPending);
    const preferClean = dedupeStrings(preferWithPending);
    // Only persist avoid/prefer if user actually customized away from base
    const baseAvoidKey = baseAvoid.map((s) => s.toLowerCase()).sort().join("|");
    const avoidKey = avoidClean.map((s) => s.toLowerCase()).sort().join("|");
    const basePreferKey = basePrefer.map((s) => s.toLowerCase()).sort().join("|");
    const preferKey = preferClean.map((s) => s.toLowerCase()).sort().join("|");
    if (avoidClean.length > 0 && avoidKey !== baseAvoidKey) toneMarket.avoid = avoidClean;
    if (preferClean.length > 0 && preferKey !== basePreferKey) toneMarket.prefer = preferClean;

    const calMarket: CalendarOverrideMarket = {};
    const trimmedSeason = seasonLabel.trim();
    if (trimmedSeason) calMarket.seasonLabel = trimmedSeason;
    const trimmedNote = cadenceNote.trim();
    if (trimmedNote) calMarket.cadenceNote = trimmedNote;
    const hidesClean = dedupeStrings(hideEvents);
    if (hidesClean.length > 0) calMarket.hideEvents = hidesClean;
    const customsClean = customEvents
      .map((c) => ({
        name: c.name.trim(),
        date: c.date?.trim() || undefined,
        note: c.note?.trim() || undefined,
        cadence: c.cadence,
      }))
      .filter((c) => c.name.length > 0);
    if (customsClean.length > 0) calMarket.customEvents = customsClean;

    const toneOverride: ToneOverrideMap = {
      ...(otherTone ?? {}),
    };
    if (Object.keys(toneMarket).length > 0) {
      toneOverride[internalMarket] = toneMarket;
    } else {
      delete toneOverride[internalMarket];
    }

    const calendarOverride: CalendarOverrideMap = {
      ...(otherCal ?? {}),
    };
    if (Object.keys(calMarket).length > 0) {
      calendarOverride[internalMarket] = calMarket;
    } else {
      delete calendarOverride[internalMarket];
    }

    return {
      toneOverride: Object.keys(toneOverride).length > 0 ? toneOverride : null,
      calendarOverride: Object.keys(calendarOverride).length > 0 ? calendarOverride : null,
    };
  }, [
    persistedTone,
    persistedCal,
    toneSummary,
    toneAvoid,
    tonePrefer,
    avoidInput,
    preferInput,
    baseAvoid,
    basePrefer,
    seasonLabel,
    cadenceNote,
    hideEvents,
    customEvents,
    internalMarket,
  ]);

  const save = useCallback(async () => {
    try {
      const payload = buildPayload();
      await updateMutation.mutateAsync({
        id: project.id,
        data: payload satisfies Pick<UpdateProjectBody, "toneOverride" | "calendarOverride">,
      });
      // Reconcile local source-of-truth so the next edit (e.g. switching markets)
      // merges against the freshest overrides instead of the stale project prop.
      setPersistedTone(payload.toneOverride);
      setPersistedCal(payload.calendarOverride);
      // Refresh the cached projects list so reopening the dialog reflects saved overrides.
      await queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
      toast({ title: e.saved });
      setEditing(false);
    } catch {
      toast({ title: e.saveError, variant: "destructive" });
    }
  }, [buildPayload, project.id, updateMutation, queryClient, toast, e.saved, e.saveError]);

  if (!editing) {
    return (
      <button
        type="button"
        onClick={enterEdit}
        className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground hover:text-brand transition-colors"
      >
        <Pencil className="w-3 h-3" />
        {e.edit}
      </button>
    );
  }

  const removeAvoid = (w: string) =>
    setToneAvoid((prev) => prev.filter((x) => x !== w));
  const addAvoid = () => {
    const v = avoidInput.trim();
    if (!v) return;
    setToneAvoid((prev) => dedupeStrings([...prev, v]));
    setAvoidInput("");
  };
  const removePrefer = (w: string) =>
    setTonePrefer((prev) => prev.filter((x) => x !== w));
  const addPrefer = () => {
    const v = preferInput.trim();
    if (!v) return;
    setTonePrefer((prev) => dedupeStrings([...prev, v]));
    setPreferInput("");
  };
  const toggleHide = (key: string, name: string) => {
    const k = key.toLowerCase();
    const n = name.toLowerCase();
    setHideEvents((prev) => {
      const isHidden = prev.some((h) => {
        const hl = h.toLowerCase();
        return hl === k || hl === n;
      });
      if (isHidden) {
        // Remove BOTH id-based and legacy name-based entries to avoid stuck-hidden bug.
        return prev.filter((h) => {
          const hl = h.toLowerCase();
          return hl !== k && hl !== n;
        });
      }
      return [...prev, key];
    });
  };
  const addCustom = () => {
    const name = customName.trim();
    if (!name) return;
    setCustomEvents((prev) => [
      ...prev,
      {
        name,
        date: customDate.trim() || undefined,
        note: customNote.trim() || undefined,
        cadence: customCadence,
      },
    ]);
    setCustomName("");
    setCustomDate("");
    setCustomNote("");
    setCustomCadence("normal");
  };
  const removeCustom = (i: number) =>
    setCustomEvents((prev) => prev.filter((_, idx) => idx !== i));

  return (
    <div className="mt-2 rounded-lg border border-brand/30 bg-background px-3.5 py-3 space-y-4">
      {/* TONE SECTION */}
      <div className="space-y-2">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {e.toneSection}
        </div>

        <div className="space-y-1">
          <label className="text-[10px] uppercase tracking-wider text-muted-foreground">
            {e.toneSummary}
          </label>
          <textarea
            value={toneSummary}
            onChange={(ev) => setToneSummary(ev.target.value)}
            placeholder={e.toneSummaryPh}
            rows={2}
            className="w-full text-xs px-2.5 py-1.5 rounded-md border border-border bg-background text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-brand/30 focus:border-brand/60"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[10px] uppercase tracking-wider text-muted-foreground">
            {e.toneAvoid}
          </label>
          <div className="flex flex-wrap gap-1">
            {toneAvoid.map((w) => (
              <span
                key={w}
                className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-700 dark:bg-rose-950/30 dark:border-rose-900 dark:text-rose-300"
              >
                {w}
                <button type="button" onClick={() => removeAvoid(w)} className="hover:text-destructive">
                  <X className="w-2.5 h-2.5" />
                </button>
              </span>
            ))}
          </div>
          {undgaaPresets.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1">
              {undgaaPresets
                .filter((p) => !toneAvoid.some((w) => w.toLowerCase() === p.toLowerCase()))
                .map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setToneAvoid((prev) => dedupeStrings([...prev, p]))}
                    className="text-[10px] px-1.5 py-0.5 rounded border border-dashed border-rose-300/70 text-rose-700/80 hover:bg-rose-50 dark:text-rose-300/80 dark:border-rose-900/60 dark:hover:bg-rose-950/30 inline-flex items-center gap-0.5"
                  >
                    <Plus className="w-2.5 h-2.5" />
                    {p}
                  </button>
                ))}
            </div>
          )}
          <div className="flex gap-1.5">
            <input
              type="text"
              value={avoidInput}
              onChange={(ev) => setAvoidInput(ev.target.value)}
              onKeyDown={(ev) => { if (ev.key === "Enter") { ev.preventDefault(); addAvoid(); } }}
              placeholder={e.toneAvoidPh}
              className="flex-1 text-xs px-2 py-1 rounded-md border border-border bg-background text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-brand/30"
            />
            <button
              type="button"
              onClick={addAvoid}
              className="text-[10px] font-semibold uppercase tracking-wider px-2 py-1 rounded-md border border-border text-muted-foreground hover:text-brand hover:border-brand/60 inline-flex items-center gap-1"
            >
              <Plus className="w-2.5 h-2.5" /> {e.addPhrase}
            </button>
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[10px] uppercase tracking-wider text-muted-foreground">
            {e.tonePrefer}
          </label>
          <div className="flex flex-wrap gap-1">
            {tonePrefer.map((w) => (
              <span
                key={w}
                className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 dark:bg-emerald-950/30 dark:border-emerald-900 dark:text-emerald-300"
              >
                {w}
                <button type="button" onClick={() => removePrefer(w)} className="hover:text-destructive">
                  <X className="w-2.5 h-2.5" />
                </button>
              </span>
            ))}
          </div>
          {stilPresets.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1">
              {stilPresets
                .filter((p) => !tonePrefer.some((w) => w.toLowerCase() === p.toLowerCase()))
                .map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setTonePrefer((prev) => dedupeStrings([...prev, p]))}
                    className="text-[10px] px-1.5 py-0.5 rounded border border-dashed border-emerald-300/70 text-emerald-700/80 hover:bg-emerald-50 dark:text-emerald-300/80 dark:border-emerald-900/60 dark:hover:bg-emerald-950/30 inline-flex items-center gap-0.5"
                  >
                    <Plus className="w-2.5 h-2.5" />
                    {p}
                  </button>
                ))}
            </div>
          )}
          <div className="flex gap-1.5">
            <input
              type="text"
              value={preferInput}
              onChange={(ev) => setPreferInput(ev.target.value)}
              onKeyDown={(ev) => { if (ev.key === "Enter") { ev.preventDefault(); addPrefer(); } }}
              placeholder={e.tonePreferPh}
              className="flex-1 text-xs px-2 py-1 rounded-md border border-border bg-background text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-brand/30"
            />
            <button
              type="button"
              onClick={addPrefer}
              className="text-[10px] font-semibold uppercase tracking-wider px-2 py-1 rounded-md border border-border text-muted-foreground hover:text-brand hover:border-brand/60 inline-flex items-center gap-1"
            >
              <Plus className="w-2.5 h-2.5" /> {e.addAngle}
            </button>
          </div>
        </div>
      </div>

      {/* CALENDAR SECTION */}
      <div className="space-y-2 pt-2 border-t border-border/50">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {e.calendarSection}
        </div>

        <div className="space-y-1">
          <label className="text-[10px] uppercase tracking-wider text-muted-foreground">
            {e.seasonLabel}
          </label>
          <input
            type="text"
            value={seasonLabel}
            onChange={(ev) => setSeasonLabel(ev.target.value)}
            placeholder={e.seasonLabelPh}
            className="w-full text-xs px-2.5 py-1.5 rounded-md border border-border bg-background text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-brand/30"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[10px] uppercase tracking-wider text-muted-foreground">
            {e.cadenceNote}
          </label>
          <textarea
            value={cadenceNote}
            onChange={(ev) => setCadenceNote(ev.target.value)}
            placeholder={e.cadenceNotePh}
            rows={2}
            className="w-full text-xs px-2.5 py-1.5 rounded-md border border-border bg-background text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-brand/30"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[10px] uppercase tracking-wider text-muted-foreground">
            {e.upcomingEvents}
          </label>
          {upcoming.length === 0 ? (
            <p className="text-[11px] text-muted-foreground italic">{e.noUpcoming}</p>
          ) : (
            <ul className="space-y-1">
              {upcoming.map((ev) => {
                const name = locale === "da" ? ev.event.nameDa : ev.event.nameEn;
                const key = ev.event.id;
                const hidden = hideEvents.includes(key) || hideEvents.map((h) => h.toLowerCase()).includes(name.toLowerCase());
                return (
                  <li key={key} className="flex items-center justify-between text-[11px] gap-2">
                    <span className={hidden ? "line-through text-muted-foreground/60" : "text-foreground"}>
                      {name}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleHide(key, name)}
                      className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded border ${
                        hidden
                          ? "border-brand/60 text-brand"
                          : "border-border text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {hidden ? e.show : e.hide}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="space-y-1">
          <label className="text-[10px] uppercase tracking-wider text-muted-foreground">
            {e.customEvents}
          </label>
          {customEvents.length > 0 && (
            <ul className="space-y-1">
              {customEvents.map((c, i) => (
                <li key={`${c.name}-${i}`} className="flex items-center justify-between text-[11px] gap-2 px-2 py-1 rounded bg-muted/40 border border-border/60">
                  <span className="truncate">
                    <span className="font-medium">{c.name}</span>
                    {c.date && <span className="text-muted-foreground"> · {c.date}</span>}
                    {c.cadence && c.cadence !== "normal" && (
                      <span className="text-muted-foreground"> · {e.cadenceKinds[c.cadence as CadenceKind]}</span>
                    )}
                    {c.note && <span className="text-muted-foreground"> — {c.note}</span>}
                  </span>
                  <button type="button" onClick={() => removeCustom(i)} className="text-muted-foreground hover:text-destructive shrink-0">
                    <X className="w-3 h-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="text"
              value={customName}
              onChange={(ev) => setCustomName(ev.target.value)}
              placeholder={e.customNamePh}
              className="text-xs px-2 py-1 rounded-md border border-border bg-background text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-brand/30"
            />
            <input
              type="text"
              value={customDate}
              onChange={(ev) => setCustomDate(ev.target.value)}
              placeholder={e.customDatePh}
              className="text-xs px-2 py-1 rounded-md border border-border bg-background text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-brand/30"
            />
            <input
              type="text"
              value={customNote}
              onChange={(ev) => setCustomNote(ev.target.value)}
              placeholder={e.customNotePh}
              className="col-span-2 text-xs px-2 py-1 rounded-md border border-border bg-background text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-brand/30"
            />
            <select
              value={customCadence}
              onChange={(ev) => setCustomCadence(ev.target.value as CadenceKind)}
              className="text-xs px-2 py-1 rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-brand/30"
            >
              {(["normal", "increase", "reduce", "pause"] as CadenceKind[]).map((k) => (
                <option key={k} value={k}>
                  {e.cadenceKinds[k]}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={addCustom}
              disabled={!customName.trim()}
              className="text-[10px] font-semibold uppercase tracking-wider px-2 py-1 rounded-md border border-brand/40 text-brand hover:bg-brand/5 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1"
            >
              <Plus className="w-2.5 h-2.5" /> {e.addCustom}
            </button>
          </div>
        </div>
      </div>

      {/* ACTIONS */}
      <div className="flex items-center justify-between pt-2 border-t border-border/50">
        <button
          type="button"
          onClick={reset}
          className="text-[11px] text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
        >
          <RotateCcw className="w-3 h-3" /> {e.reset}
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={cancel}
            disabled={updateMutation.isPending}
            className="text-[11px] px-3 py-1 rounded-md border border-border text-muted-foreground hover:text-foreground"
          >
            {e.cancel}
          </button>
          <button
            type="button"
            onClick={save}
            disabled={updateMutation.isPending}
            className="text-[11px] px-3 py-1 rounded-md bg-brand text-white hover:bg-brand/90 disabled:opacity-60 inline-flex items-center gap-1"
          >
            {updateMutation.isPending ? (
              <><Loader2 className="w-3 h-3 animate-spin" /> {e.saving}</>
            ) : (
              <><Check className="w-3 h-3" /> {e.save}</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

