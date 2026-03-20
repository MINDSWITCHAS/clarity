import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useI18n } from "@/i18n/use-i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Zap, AlertCircle } from "lucide-react";

export default function AuthPage() {
  const { login, signup } = useAuth();
  const { t } = useI18n();
  const ta = t.auth;
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await signup(email, password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : ta.error);
    } finally {
      setIsLoading(false);
    }
  };

  const switchMode = () => {
    setMode((m) => (m === "login" ? "signup" : "login"));
    setError("");
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-2.5 mb-8 justify-center">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
            <Zap className="w-4 h-4 text-primary-foreground" />
          </div>
          <span className="font-bold text-lg tracking-tight">Content Engine</span>
        </div>

        <div className="bg-card border border-border/50 rounded-2xl p-7 shadow-md">
          <h1 className="text-lg font-bold mb-1">
            {mode === "login" ? ta.loginTitle : ta.signupTitle}
          </h1>
          <p className="text-sm text-muted-foreground mb-6">
            {mode === "login" ? ta.loginSubtitle : ta.signupSubtitle}
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label
                htmlFor="email"
                className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider"
              >
                {ta.emailLabel}
              </Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="h-10"
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="password"
                className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider"
              >
                {ta.passwordLabel}
              </Label>
              <Input
                id="password"
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                placeholder={mode === "signup" ? ta.passwordPlaceholder : ""}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={mode === "signup" ? 8 : undefined}
                className="h-10"
              />
            </div>

            {error && (
              <div className="flex items-start gap-2 text-sm text-destructive bg-destructive/8 rounded-lg px-3 py-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <Button
              type="submit"
              className="w-full h-10 font-semibold"
              disabled={isLoading}
            >
              {isLoading
                ? mode === "login" ? ta.signingIn : ta.creatingAccount
                : mode === "login" ? ta.signIn : ta.createAccount}
            </Button>
          </form>
        </div>

        <p className="text-center text-sm text-muted-foreground mt-5">
          {mode === "login" ? ta.noAccount : ta.haveAccount}{" "}
          <button
            type="button"
            onClick={switchMode}
            className="font-semibold text-foreground hover:text-primary transition-colors"
          >
            {mode === "login" ? ta.signUp : ta.signIn}
          </button>
        </p>
      </div>
    </div>
  );
}
