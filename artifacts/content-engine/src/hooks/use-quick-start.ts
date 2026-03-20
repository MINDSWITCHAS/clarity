import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getListProjectsQueryKey } from "@workspace/api-client-react";
import type { Locale } from "@/i18n/translations";

const QS_DONE_KEY = "ce-quick-start-done";
const HINT_KEY = "ce-quick-start-hint-dismissed";

// Consultant template pre-fills (locale-aware)
function buildBrainpooling(isDa: boolean) {
  return {
    hvad_vil_du_kommunikere: isDa
      ? "Jeg vil dele indsigter fra mit arbejde, mine perspektiver og konkrete erfaringer fra cases."
      : "I want to share insights from my work, my perspectives, and concrete experiences from cases.",
    hvem_er_din_maalgruppe: isDa
      ? "Ledere, beslutningstagere og virksomheder."
      : "Leaders, decision-makers, and businesses.",
    problemer_du_loeser: isDa
      ? "Uklar retning, ineffektiv struktur og manglende overblik."
      : "Unclear direction, inefficient structure, and lack of overview.",
    stil_chips: isDa
      ? ["Klar", "Struktureret", "Rolig", "Analytisk"]
      : ["Clear", "Structured", "Calm", "Analytical"],
    stil_custom: "",
    undgaa_dette_chips: isDa ? ["For generisk", "Klichéer"] : ["Too generic", "Clichés"],
    undgaa_dette_custom: "",
    skabelon_key: "konsulent",
  };
}

function buildDemoText(isDa: boolean): string {
  if (isDa) {
    return (
      "Jeg holdt et møde med en leder i en mellemstor virksomhed i tirsdags.\n\n" +
      "Hun havde brugt 6 måneder på at forsøge at skabe klarhed i organisationen. " +
      "Nye strategier, workshops, ekstern konsulent. Intet hjalp.\n\n" +
      "Da jeg spurgte, hvad der stod i vejen, svarede hun: " +
      "\"Vi ved ikke, hvem der beslutter hvad — og ingen tør spørge.\"\n\n" +
      "Det er ikke et strukturproblem. Det er et tillidsproblem.\n\n" +
      "Den slags møder minder mig om, hvorfor jeg laver det, jeg laver."
    );
  }
  return (
    "I had a meeting with a leader at a mid-sized company last Tuesday.\n\n" +
    "She had spent 6 months trying to create clarity in her organization. " +
    "New strategies, workshops, external consultants. Nothing worked.\n\n" +
    "When I asked what was blocking progress, she said: " +
    "\"We don't know who decides what — and nobody dares ask.\"\n\n" +
    "That's not a structural problem. That's a trust problem.\n\n" +
    "Meetings like this remind me why I do what I do."
  );
}

export function isQuickStartDone(): boolean {
  try { return localStorage.getItem(QS_DONE_KEY) === "1"; } catch { return false; }
}

export function isHintDismissed(): boolean {
  try { return localStorage.getItem(HINT_KEY) === "1"; } catch { return false; }
}

export function dismissHint(): void {
  try { localStorage.setItem(HINT_KEY, "1"); } catch {}
}

export function useQuickStart({
  projects,
  setActiveProjectId,
  locale,
}: {
  projects: { id: number }[] | undefined;
  setActiveProjectId: (id: number) => void;
  locale: Locale;
}) {
  const queryClient = useQueryClient();
  const [isInitializing, setIsInitializing] = useState(false);
  const [justInitialized, setJustInitialized] = useState(false);

  useEffect(() => {
    if (projects === undefined) return;
    if (projects.length > 0) return;
    if (isQuickStartDone()) return;

    setIsInitializing(true);
    const isDa = locale === "da";

    (async () => {
      try {
        const base = import.meta.env.BASE_URL ?? "/";
        const res = await fetch(`${base}api/projects`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: isDa ? "Mit brand" : "My brand",
            purpose: isDa
              ? "Thought leadership og faglige indsigter"
              : "Thought leadership and professional insights",
            toneOfVoice: isDa
              ? "Klar, struktureret og troværdig"
              : "Clear, structured and credible",
            audience: isDa
              ? "Ledere og beslutningstagere"
              : "Leaders and decision-makers",
            brandGuidelines: "",
            ctaStyle: "",
          }),
        });

        if (!res.ok) return;
        const project = (await res.json()) as { id: number };
        const pid = project.id;

        // Pre-fill brainpooling (Consultant template)
        try {
          localStorage.setItem(
            `ce-brainpooling2-${pid}`,
            JSON.stringify(buildBrainpooling(isDa))
          );
        } catch {}

        // Pre-fill example input text
        try {
          localStorage.setItem(
            `ce-form-${pid}`,
            JSON.stringify({ inputText: buildDemoText(isDa) })
          );
        } catch {}

        // Skip role chooser — mark as chosen with consultant role
        try {
          localStorage.setItem("ce-role-chosen", "1");
          localStorage.setItem("ce-user-role", "konsulent");
        } catch {}

        // Mark quick-start done
        try { localStorage.setItem(QS_DONE_KEY, "1"); } catch {}

        // Refresh projects list then set active
        await queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
        setActiveProjectId(pid);
        setJustInitialized(true);
      } catch (err) {
        console.error("[quick-start] Failed:", err);
      } finally {
        setIsInitializing(false);
      }
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects?.length, locale]);

  return { isInitializing, justInitialized };
}
