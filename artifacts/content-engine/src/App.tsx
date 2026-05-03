import { useEffect, useRef, lazy, Suspense } from "react";
import { Switch, Route, Router as WouterRouter, useLocation, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { I18nProvider } from "@/i18n/context";
import { useI18n } from "@/i18n/use-i18n";
import { AuthProvider, useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { FeaturePriorityProvider } from "@/components/feature-priority-modal";
import { EnvironmentBanner } from "@/components/environment-banner";
import NotFound from "@/pages/not-found";

const Home = lazy(() => import("@/pages/home"));
const AuthPage = lazy(() => import("@/pages/auth-page"));
const Dashboard = lazy(() => import("@/pages/dashboard"));
const AdminDashboard = lazy(() => import("@/pages/admin-dashboard"));
const AdminFeedback = lazy(() => import("@/pages/admin-feedback"));
const AdminFeedbackAnalytics = lazy(() => import("@/pages/admin-feedback-analytics"));

function PageFallback() {
  return (
    <div className="flex h-screen items-center justify-center bg-background">
      <div className="w-6 h-6 rounded-full border-2 border-primary border-t-transparent animate-spin" />
    </div>
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 5 * 60 * 1000,
    },
  },
});

function BillingReturnHandler() {
  const { refreshUsage } = useAuth();
  const { t } = useI18n();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const refreshRef = useRef(refreshUsage);
  const toastRef = useRef(toast);
  const tRef = useRef(t);
  const navigateRef = useRef(navigate);
  refreshRef.current = refreshUsage;
  toastRef.current = toast;
  tRef.current = t;
  navigateRef.current = navigate;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const billingParam = params.get("billing");
    const sessionId = params.get("session_id");
    if (!billingParam) return;

    params.delete("billing");
    params.delete("session_id");
    const qs = params.toString();
    const cleanUrl = window.location.pathname + (qs ? `?${qs}` : "") + window.location.hash;
    window.history.replaceState({}, "", cleanUrl);

    if (billingParam !== "success") return;

    let cancelled = false;

    const verifyAndActivate = async () => {
      if (sessionId) {
        try {
          const resp = await fetch("/api/billing/verify-session", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sessionId }),
            credentials: "include",
          });
          if (resp.ok) {
            const data = await resp.json();
            if (data?.verified) {
              await refreshRef.current();
              if (!cancelled) {
                toastRef.current({ description: tRef.current.billing.welcomePro });
                navigateRef.current("/app");
              }
              return;
            }
          }
        } catch {}
      }

      for (let i = 0; i < 8; i++) {
        if (cancelled) return;
        try {
          const resp = await fetch("/api/auth/me", { credentials: "include" });
          if (resp.ok) {
            const data = await resp.json();
            if (data?.user?.tier === "pro") {
              await refreshRef.current();
              toastRef.current({ description: tRef.current.billing.welcomePro });
              navigateRef.current("/app");
              return;
            }
          }
        } catch {}
        if (i < 7) await new Promise((r) => setTimeout(r, 2000));
      }
      await refreshRef.current();
      if (!cancelled) {
        toastRef.current({ description: tRef.current.billing.paymentProcessing });
        navigateRef.current("/app");
      }
    };

    verifyAndActivate();

    return () => { cancelled = true; };
  }, []);

  return null;
}

function AppRoutes() {
  const { user, isLoading } = useAuth();
  const [location] = useLocation();

  const searchParams = new URLSearchParams(window.location.search);
  const hasResetToken = searchParams.has("reset");
  const hasVerifyToken = searchParams.has("verify");

  const isPublicLanding = location === "/" || location === "/home";
  const isAuthRoute = location === "/auth";
  const isLegacyDashboard = location === "/dashboard";

  if (isLegacyDashboard) {
    return <Redirect to="/" />;
  }

  if (isPublicLanding && (hasResetToken || hasVerifyToken)) {
    const qs = window.location.search;
    return <Redirect to={`/auth${qs}`} />;
  }

  if (isPublicLanding) {
    return <Dashboard />;
  }

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="w-6 h-6 rounded-full border-2 border-primary border-t-transparent animate-spin" />
      </div>
    );
  }

  if (isAuthRoute || hasResetToken || hasVerifyToken) {
    if (user && !hasResetToken && !hasVerifyToken) {
      return <Redirect to={user.role === "admin" ? "/admin-dashboard" : "/app"} />;
    }
    return <AuthPage />;
  }

  if (!user) {
    return <Redirect to="/auth" />;
  }

  const isAdminRoute = location === "/admin-dashboard";
  const isAdminFeedback = location === "/admin/feedback";
  const isAdminFeedbackAnalytics = location === "/admin/feedback/analytics";
  if (isAdminRoute || isAdminFeedback || isAdminFeedbackAnalytics) {
    if (user?.role !== "admin") {
      return <Redirect to="/app" />;
    }
    if (isAdminFeedbackAnalytics) return <AdminFeedbackAnalytics />;
    if (isAdminFeedback) return <AdminFeedback />;
    return <AdminDashboard />;
  }

  return (
    <Switch>
      <Route path="/app" component={Home} />
      <Route component={NotFound} />
    </Switch>
  );
}


function App() {
  return (
    <I18nProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider delayDuration={300}>
          <EnvironmentBanner />
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <AuthProvider>
              <BillingReturnHandler />
              <FeaturePriorityProvider>
                <Suspense fallback={<PageFallback />}>
                  <AppRoutes />
                </Suspense>
              </FeaturePriorityProvider>
            </AuthProvider>
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </I18nProvider>
  );
}

export default App;
