import { useState, useMemo, useCallback, useEffect } from "react";
import { Smartphone, Apple, Share, Plus, Download, Copy, Check, X, CheckCircle2 } from "lucide-react";
import { useI18n } from "@/i18n/use-i18n";
import { usePwaInstall, type DeviceKind } from "@/hooks/use-pwa-install";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

function getAppUrl(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.location.origin + window.location.pathname.replace(/\/+$/, "");
  } catch {
    return "";
  }
}

export interface MobileInstallCardProps {
  compact?: boolean;
}

export function MobileInstallCard({ compact = false }: MobileInstallCardProps = {}) {
  const { t } = useI18n();
  const { device, isStandalone, canPromptInstall, installing, promptInstall } = usePwaInstall();
  const [activeTab, setActiveTab] = useState<DeviceKind>(device);
  const [activeTabTouched, setActiveTabTouched] = useState(false);
  const [stepsOpen, setStepsOpen] = useState(false);
  const [stepsDevice, setStepsDevice] = useState<DeviceKind>(device);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!activeTabTouched) setActiveTab(device);
    setStepsDevice((prev) => (stepsOpen ? prev : device));
  }, [device, activeTabTouched, stepsOpen]);

  const copy = t.mobileInstall;
  const appUrl = useMemo(getAppUrl, []);

  const openSteps = useCallback((d: DeviceKind) => {
    setStepsDevice(d);
    setStepsOpen(true);
  }, []);

  const handlePrimary = useCallback(async () => {
    if (device === "android" && canPromptInstall) {
      const result = await promptInstall();
      if (result === "unavailable") openSteps("android");
      return;
    }
    openSteps(device);
  }, [device, canPromptInstall, promptInstall, openSteps]);

  const handleCopyLink = useCallback(async () => {
    if (!appUrl) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(appUrl);
      } else {
        const ta = document.createElement("textarea");
        ta.value = appUrl;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try {
          document.execCommand("copy");
        } finally {
          document.body.removeChild(ta);
        }
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* noop */
    }
  }, [appUrl]);

  if (isStandalone) {
    if (compact) return null;
    return (
      <div className="rounded-xl border border-brand/20 bg-brand/[0.04] p-4 flex items-center gap-3">
        <CheckCircle2 className="w-5 h-5 text-brand shrink-0" />
        <div className="text-sm">
          <div className="font-semibold text-foreground">{copy.installed}</div>
          <div className="text-muted-foreground">{copy.installedHint}</div>
        </div>
      </div>
    );
  }

  const primaryLabel =
    device === "ios" ? copy.ctaIphone : device === "android" ? copy.ctaAndroid : copy.ctaDesktop;
  const PrimaryIcon = device === "ios" ? Apple : device === "android" ? Download : Smartphone;

  const tabs: { id: DeviceKind; label: string }[] = [
    { id: "ios", label: copy.tabIphone },
    { id: "android", label: copy.tabAndroid },
    { id: "desktop", label: copy.tabDesktop },
  ];

  const stepsByDevice: Record<DeviceKind, readonly string[]> = {
    ios: copy.stepsIphone,
    android: copy.stepsAndroid,
    desktop: copy.stepsDesktop,
  };

  const titleByDevice: Record<DeviceKind, string> = {
    ios: copy.titleIphone,
    android: copy.titleAndroid,
    desktop: copy.titleDesktop,
  };

  const introByDevice: Record<DeviceKind, string> = {
    ios: copy.introIphone,
    android: copy.introAndroid,
    desktop: copy.introDesktop,
  };

  if (compact) {
    return (
      <>
        <section
          aria-labelledby="mobile-install-title-compact"
          className="rounded-xl border border-border/60 bg-card p-3 sm:p-4 flex items-center gap-3"
        >
          <div className="w-9 h-9 rounded-lg bg-brand-muted flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4 text-brand" />
          </div>
          <div className="min-w-0 flex-1">
            <h3
              id="mobile-install-title-compact"
              className="text-sm font-semibold text-foreground leading-tight"
            >
              {copy.title}
            </h3>
            <p className="text-xs text-muted-foreground leading-snug mt-0.5 line-clamp-2">
              {copy.body}
            </p>
          </div>
          <Button
            type="button"
            onClick={handlePrimary}
            disabled={installing}
            size="sm"
            className="min-h-[36px] gap-1.5 shrink-0"
          >
            <PrimaryIcon className="w-3.5 h-3.5" />
            <span className="hidden sm:inline truncate">
              {installing ? copy.installing : primaryLabel}
            </span>
            <span className="sm:hidden">{copy.tabIphone === "iPhone" ? "Install" : "Install"}</span>
          </Button>
        </section>
        <Dialog open={stepsOpen} onOpenChange={setStepsOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {stepsDevice === "ios" && <Apple className="w-4 h-4" />}
                {stepsDevice === "android" && <Download className="w-4 h-4" />}
                {stepsDevice === "desktop" && <Smartphone className="w-4 h-4" />}
                {titleByDevice[stepsDevice]}
              </DialogTitle>
              <DialogDescription>{introByDevice[stepsDevice]}</DialogDescription>
            </DialogHeader>
            <ol className="space-y-3 mt-2">
              {stepsByDevice[stepsDevice].map((step, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-brand/10 text-brand text-xs font-bold flex items-center justify-center shrink-0 mt-px">
                    {i + 1}
                  </span>
                  <span className="text-sm text-foreground/85 leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
            {stepsDevice === "desktop" && appUrl && (
              <div className="space-y-2 mt-2">
                <p className="text-xs text-muted-foreground">{copy.desktopHandoff}</p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 min-w-0 text-xs px-2 py-1.5 rounded bg-muted text-foreground/80 truncate">
                    {appUrl}
                  </code>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleCopyLink}
                    className="min-h-[36px] gap-1.5 shrink-0"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span className="text-xs">{copied ? copy.copied : copy.copyLink}</span>
                  </Button>
                </div>
              </div>
            )}
            <div className="flex justify-end mt-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setStepsOpen(false)}
                className="gap-1.5"
              >
                <X className="w-3.5 h-3.5" />
                {copy.close}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  return (
    <>
      <section
        aria-labelledby="mobile-install-title"
        className="rounded-2xl border border-border/60 bg-card overflow-hidden"
      >
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-muted flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5 text-brand" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 id="mobile-install-title" className="text-base font-bold text-foreground">
                {copy.title}
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed mt-1">{copy.body}</p>
            </div>
          </div>

          <Button
            type="button"
            onClick={handlePrimary}
            disabled={installing}
            className="w-full min-h-[44px] gap-2"
            size="lg"
          >
            <PrimaryIcon className="w-4 h-4" />
            <span className="truncate">{installing ? copy.installing : primaryLabel}</span>
          </Button>

          <div
            role="tablist"
            aria-label={copy.stepsTitle}
            className="flex items-center gap-1 p-1 rounded-lg bg-muted/60 border border-border/40"
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={isActive}
                  onClick={() => { setActiveTab(tab.id); setActiveTabTouched(true); }}
                  className={`flex-1 min-h-[36px] px-2 text-xs font-medium rounded-md transition-colors ${
                    isActive
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="rounded-lg border border-border/50 bg-background/50 p-3 sm:p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                {copy.stepsTitle}
              </p>
              <button
                type="button"
                onClick={() => openSteps(activeTab)}
                className="text-xs font-medium text-brand hover:underline"
              >
                {activeTab === "ios" ? copy.tabIphone : activeTab === "android" ? copy.tabAndroid : copy.tabDesktop} →
              </button>
            </div>
            <ol className="space-y-1.5">
              {stepsByDevice[activeTab].slice(0, 3).map((step, i) => (
                <li key={i} className="flex items-start gap-2.5 text-sm text-foreground/80">
                  <span className="w-5 h-5 rounded-full bg-muted text-muted-foreground text-[11px] font-bold flex items-center justify-center shrink-0 mt-px">
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
            {activeTab === "desktop" && appUrl && (
              <div className="pt-2 border-t border-border/40 space-y-2">
                <p className="text-xs text-muted-foreground">{copy.desktopHandoff}</p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 min-w-0 text-[11px] sm:text-xs px-2 py-1.5 rounded bg-muted text-foreground/80 truncate">
                    {appUrl}
                  </code>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleCopyLink}
                    className="min-h-[36px] gap-1.5 shrink-0"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span className="text-xs">{copied ? copy.copied : copy.copyLink}</span>
                  </Button>
                </div>
              </div>
            )}
          </div>

          <div>
            <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">
              {copy.whatYouCanDo}
            </p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5">
              {copy.features.map((f, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-foreground/75">
                  <Plus className="w-3.5 h-3.5 text-brand shrink-0 mt-0.5" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <Dialog open={stepsOpen} onOpenChange={setStepsOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {stepsDevice === "ios" && <Apple className="w-4 h-4" />}
              {stepsDevice === "android" && <Download className="w-4 h-4" />}
              {stepsDevice === "desktop" && <Smartphone className="w-4 h-4" />}
              {titleByDevice[stepsDevice]}
            </DialogTitle>
            <DialogDescription>{introByDevice[stepsDevice]}</DialogDescription>
          </DialogHeader>
          <ol className="space-y-3 mt-2">
            {stepsByDevice[stepsDevice].map((step, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-brand/10 text-brand text-xs font-bold flex items-center justify-center shrink-0 mt-px">
                  {i + 1}
                </span>
                <span className="text-sm text-foreground/85 leading-relaxed">{step}</span>
              </li>
            ))}
          </ol>
          {stepsDevice === "ios" && (
            <p className="text-xs text-muted-foreground flex items-center gap-1.5 mt-2">
              <Share className="w-3.5 h-3.5" />
              <span>Safari → Share → Add to Home Screen</span>
            </p>
          )}
          {stepsDevice === "desktop" && appUrl && (
            <div className="space-y-2 mt-2">
              <p className="text-xs text-muted-foreground">{copy.desktopHandoff}</p>
              <div className="flex items-center gap-2">
                <code className="flex-1 min-w-0 text-xs px-2 py-1.5 rounded bg-muted text-foreground/80 truncate">
                  {appUrl}
                </code>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopyLink}
                  className="min-h-[36px] gap-1.5 shrink-0"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span className="text-xs">{copied ? copy.copied : copy.copyLink}</span>
                </Button>
              </div>
            </div>
          )}
          <div className="flex justify-end mt-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setStepsOpen(false)} className="gap-1.5">
              <X className="w-3.5 h-3.5" />
              {copy.close}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
