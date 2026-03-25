import { useAuth } from "@/hooks/use-auth";
import { useI18n } from "@/i18n/use-i18n";
import { useLocation } from "wouter";
import { Sparkles, BarChart2, Globe, Zap } from "lucide-react";

export default function Dashboard() {
  const { user, logout } = useAuth();
  const { t, locale, setLocale } = useI18n();
  const [, navigate] = useLocation();
  const d = t.dashboard;

  const toggleLanguage = () => setLocale(locale === "da" ? "en" : "da");

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* ── Header ── */}
      <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between px-6">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-foreground/55 shrink-0" />
            <span className="font-semibold text-sm tracking-[0.12em] uppercase text-foreground">CLARITY</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={toggleLanguage}
              className="rounded-lg border border-border/50 px-3 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              {locale === "da" ? "EN" : "DA"}
            </button>
            {user ? (
              <div className="flex items-center gap-3">
                <span className="text-sm text-muted-foreground">{user.email}</span>
                <button
                  onClick={() => logout()}
                  className="rounded-lg border border-border/50 px-3 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  {d.signOut}
                </button>
              </div>
            ) : (
              <button
                onClick={() => navigate("/auth")}
                className="rounded-lg px-4 py-1.5 text-sm font-semibold text-white transition-all hover:opacity-90"
                style={{ backgroundColor: "#4C6FFF" }}
              >
                {d.signIn}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ── Hero ── */}
      <section className="flex flex-col items-center justify-center px-6 py-20 text-center">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          {d.heroHeading}
        </h1>
        <p className="mt-4 max-w-xl text-lg text-muted-foreground">
          {d.heroSubheading}
        </p>
        <button
          onClick={() => navigate(user ? "/app" : "/auth")}
          className="mt-8 rounded-xl px-8 py-3 text-base font-semibold text-white shadow-lg transition-all hover:scale-[1.02] hover:shadow-xl active:scale-[0.98]"
          style={{ backgroundColor: "#4C6FFF" }}
        >
          {user ? d.ctaLoggedIn : d.ctaGuest}
        </button>
      </section>

      {/* ── Feature cards ── */}
      <section className="mx-auto w-full max-w-[1440px] px-6 pb-16">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { icon: <Globe className="h-6 w-6" />, title: d.feature1Title, desc: d.feature1Desc },
            { icon: <Sparkles className="h-6 w-6" />, title: d.feature2Title, desc: d.feature2Desc },
            { icon: <BarChart2 className="h-6 w-6" />, title: d.feature3Title, desc: d.feature3Desc },
          ].map((card) => (
            <div
              key={card.title}
              className="group rounded-xl border border-border/50 bg-card p-6 shadow-sm transition-all hover:border-[#4C6FFF]/50 hover:shadow-md"
            >
              <div
                className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg"
                style={{ backgroundColor: "#4C6FFF20", color: "#4C6FFF" }}
              >
                {card.icon}
              </div>
              <h3 className="text-base font-semibold text-foreground">{card.title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{card.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="border-t border-border/40 bg-muted/30 py-16">
        <div className="mx-auto max-w-[1440px] px-6">
          <h2 className="mb-10 text-center text-2xl font-bold">{d.howTitle}</h2>
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { step: 1, title: d.step1Title, desc: d.step1Desc },
              { step: 2, title: d.step2Title, desc: d.step2Desc },
              { step: 3, title: d.step3Title, desc: d.step3Desc },
            ].map((s) => (
              <div key={s.step} className="flex gap-4">
                <div
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                  style={{ backgroundColor: "#4C6FFF" }}
                >
                  {s.step}
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">{s.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="mt-auto border-t border-border/40 py-6">
        <p className="text-center text-xs text-muted-foreground">{d.footer}</p>
      </footer>
    </div>
  );
}
