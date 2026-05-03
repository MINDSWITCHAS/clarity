import { useState } from "react";
import { useLocation } from "wouter";
import { User, CreditCard, Shield, LogOut, ChevronDown, Menu, LayoutDashboard, Clock, HelpCircle, ArrowLeft } from "lucide-react";
import { ClarityLogo } from "./clarity-logo";
import { useAuth } from "@/hooks/use-auth";
import { useI18n } from "@/i18n/use-i18n";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ProfilePanel } from "./profile-panel";
import { BillingPanel } from "./billing-panel";
import { PrivacyPanel } from "./privacy-panel";
import { HelpDialog } from "./help-dialog";
import { LanguageDropdown } from "./language-dropdown";

interface AppHeaderProps {
  billingOpenExternal?: boolean;
  onBillingOpenExternalChange?: (open: boolean) => void;
  onMobileMenuToggle?: () => void;
  activeProjectName?: string;
  onShowHistory?: () => void;
  historyActive?: boolean;
  minimal?: boolean;
}

export function AppHeader({ billingOpenExternal, onBillingOpenExternalChange, onMobileMenuToggle, activeProjectName, onShowHistory, historyActive, minimal }: AppHeaderProps = {}) {
  const { user, logout, refreshUsage } = useAuth();
  const { t } = useI18n();
  const [location, navigate] = useLocation();
  const d = t.dashboard;
  const s = t.sidebar;
  const backToEditorLabel = (t.history as unknown as Record<string, string>).backToEditor;

  const [profileOpen, setProfileOpen] = useState(false);
  const [billingOpenInternal, setBillingOpenInternal] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const billingOpen = billingOpenExternal ?? billingOpenInternal;
  const setBillingOpen = onBillingOpenExternalChange ?? setBillingOpenInternal;

  const tier = user?.tier ?? "trial";
  const tierLabel =
    tier === "pro" ? s.planLabels.pro
    : tier === "promo" ? s.planLabels.promo
    : tier === "limited" ? s.planLabels.limited
    : tier === "locked" ? s.planLabels.locked
    : s.planLabels.trial;

  return (
    <>
      <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2">
            {!minimal && onMobileMenuToggle && (
              <button
                type="button"
                onClick={onMobileMenuToggle}
                className="md:hidden p-2.5 -ml-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
                aria-label="Menu"
              >
                <Menu className="w-5 h-5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => { if (location !== "/") navigate("/"); }}
              className="flex items-center gap-2 hover:opacity-80 transition-opacity cursor-pointer bg-transparent border-none p-0"
            >
              <ClarityLogo height={44} />
            </button>
            {activeProjectName && (
              <span className="md:hidden text-xs text-muted-foreground truncate max-w-[140px]">
                / {activeProjectName}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            {!minimal && onShowHistory && historyActive && (
              <button
                type="button"
                onClick={onShowHistory}
                data-testid="header-back-to-editor"
                className="flex items-center gap-1.5 rounded-lg border border-brand/50 bg-brand text-white px-2.5 sm:px-3 py-1.5 min-h-[44px] sm:min-h-0 text-xs font-semibold transition-colors hover:opacity-90"
                title={backToEditorLabel}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{backToEditorLabel}</span>
              </button>
            )}
            {!minimal && onShowHistory && (
              <button
                type="button"
                onClick={onShowHistory}
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 sm:px-3 py-1.5 min-h-[44px] sm:min-h-0 text-xs font-semibold transition-colors ${
                  historyActive
                    ? "border-brand/50 bg-brand-muted text-brand"
                    : "border-border/50 text-muted-foreground hover:bg-accent hover:text-foreground"
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{s.history}</span>
              </button>
            )}
            {!minimal && (
              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                className="flex items-center gap-1.5 rounded-lg border border-border/50 px-2.5 sm:px-3 py-1.5 min-h-[44px] sm:min-h-0 text-xs font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{s.howToUse}</span>
              </button>
            )}
            <LanguageDropdown />
            {!minimal && user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="flex items-center gap-1.5 sm:gap-2 rounded-lg border border-border/50 px-2.5 sm:px-3 py-1.5 min-h-[44px] sm:min-h-0 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground max-w-[180px] sm:max-w-none"
                  >
                    <div className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <span className="text-[9px] font-bold text-primary uppercase">
                        {user.email[0]}
                      </span>
                    </div>
                    <span className="text-xs truncate hidden sm:inline">{user.email}</span>
                    <ChevronDown className="w-3 h-3 text-muted-foreground/60 shrink-0" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuLabel className="font-normal">
                    <span className="text-[11px] text-muted-foreground capitalize">{tierLabel}</span>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {user.role === "admin" && (
                    <DropdownMenuItem onClick={() => navigate("/admin-dashboard")}>
                      <LayoutDashboard className="text-purple-600" />
                      Admin Dashboard
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onClick={() => setProfileOpen(true)}>
                    <User className="text-muted-foreground" />
                    {s.myAccount}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setBillingOpen(true)}>
                    <CreditCard className="text-muted-foreground" />
                    {s.billing}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setPrivacyOpen(true)}>
                    <Shield className="text-muted-foreground" />
                    {s.privacyAndData}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => logout()} className="text-destructive focus:text-destructive">
                    <LogOut className="text-destructive" />
                    {s.signOut}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : !minimal ? (
              <button
                onClick={() => navigate("/auth")}
                className="rounded-lg px-4 py-1.5 text-sm font-semibold text-white transition-all hover:opacity-90"
                style={{ backgroundColor: "#4C6FFF" }}
              >
                {d.signIn}
              </button>
            ) : null}
          </div>
        </div>
      </header>

      <ProfilePanel open={profileOpen} onClose={() => setProfileOpen(false)} />
      <BillingPanel
        open={billingOpen}
        onClose={() => setBillingOpen(false)}
        onPromoSuccess={async () => { await refreshUsage(); }}
      />
      <PrivacyPanel open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
      <HelpDialog open={helpOpen} onOpenChange={setHelpOpen} />
    </>
  );
}
