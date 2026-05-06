import { useEffect } from "react";

const PROD_HOSTNAMES = new Set([
  "content-clarity.replit.app",
  "clarity.mindswitch.dk",
  "localhost",
  "127.0.0.1",
]);

type Env = "production" | "development" | "local";

function detectEnv(): { env: Env; hostname: string } {
  if (typeof window === "undefined") {
    return { env: "production", hostname: "" };
  }
  const hostname = window.location.hostname;
  if (PROD_HOSTNAMES.has(hostname)) return { env: "production", hostname };
  if (hostname === "localhost" || hostname === "127.0.0.1" || hostname.startsWith("192.168.")) {
    return { env: "local", hostname };
  }
  return { env: "development", hostname };
}

const PROD_URL = "https://clarity.mindswitch.dk/app";

export function EnvironmentBanner() {
  const { env, hostname } = detectEnv();

  useEffect(() => {
    const baseTitle = "CLARITY";
    if (env === "development") {
      document.title = `[DEV] ${baseTitle}`;
    } else if (env === "local") {
      document.title = `[LOCAL] ${baseTitle}`;
    } else {
      document.title = baseTitle;
    }
  }, [env]);

  if (env === "production") return null;

  const isLocal = env === "local";
  const styles = isLocal
    ? {
        bg: "bg-rose-500",
        text: "text-white",
        chipBg: "bg-rose-700/40",
        link: "text-white hover:text-rose-100",
        label: "LOKAL UDVIKLING",
        hint: "Din egen maskine — ingen rigtige brugere ser dette",
      }
    : {
        bg: "bg-amber-400",
        text: "text-amber-950",
        chipBg: "bg-amber-600/30",
        link: "text-amber-950 underline hover:text-amber-900",
        label: "UDVIKLINGSVERSION",
        hint: "Test-data — ikke det rigtige live system",
      };

  return (
    <div
      role="status"
      aria-label={`${styles.label} environment banner`}
      className={`w-full ${styles.bg} ${styles.text} text-[12px] font-semibold leading-none`}
    >
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-1.5 sm:px-6">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 ${styles.chipBg} text-[10px] font-bold tracking-wider uppercase`}
          >
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
            {styles.label}
          </span>
          <span className="hidden sm:inline opacity-80">{styles.hint}</span>
          <span className="hidden md:inline opacity-60 truncate font-mono text-[11px]">
            {hostname}
          </span>
        </div>
        <a
          href={PROD_URL}
          className={`inline-flex items-center gap-1 ${styles.link} text-[11px] font-bold whitespace-nowrap`}
        >
          Gå til live siden
          <span aria-hidden="true">→</span>
        </a>
      </div>
    </div>
  );
}
