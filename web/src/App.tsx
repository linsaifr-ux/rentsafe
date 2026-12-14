import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { api, ApiError, errorMessage, type Me } from "./api.ts";
import { initLiff, LiffConfigError } from "./liff.ts";
import { ROUTES, resolvePath } from "./router.tsx";
import { Button, Card, ErrorText, IconBadge, NavCard } from "./components/ui.tsx";
import { ErrorBoundary, ErrorScreen } from "./components/ErrorBoundary.tsx";
import { PRIVACY_HIGHLIGHTS } from "./pages/Privacy.tsx";
import { DISCLAIMER_TEXT } from "./components/Disclaimer.tsx";

type State = { kind: "loading" } | { kind: "error"; message: string; retry: boolean } | { kind: "ready"; me: Me };

export interface AppProps {
  /** 測試時可注入；預設初始化 LIFF 後呼叫 /api/me */
  load?: () => Promise<Me>;
  path?: string;
  /** 測試時可注入；預設呼叫 /api/me/consent */
  consent?: () => Promise<unknown>;
  reload?: () => void;
}

async function defaultLoad(): Promise<Me> {
  await initLiff();
  return api.me();
}

export default function App({ load = defaultLoad, path, consent = api.consent, reload = () => window.location.reload() }: AppProps) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const route = path ?? resolvePath(window.location.pathname, window.location.search);

  useEffect(() => {
    let cancelled = false;
    load()
      .then((me) => !cancelled && setState({ kind: "ready", me }))
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof LiffConfigError) return setState({ kind: "error", message: err.message, retry: false });
        // 401 會自動導向重新登入，不用顯示重新載入
        const retry = !(err instanceof ApiError && err.status === 401);
        setState({ kind: "error", message: errorMessage(err), retry });
      });
    return () => {
      cancelled = true;
    };
  }, [load]);

  const Page = ROUTES[route];

  return (
    <main className="mx-auto min-h-dvh max-w-md bg-slate-50 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      {state.kind === "loading" && <Splash />}
      {state.kind === "error" && <ErrorScreen title="暫時無法開啟" desc={state.message} onRetry={state.retry ? reload : undefined} />}
      {state.kind === "ready" &&
        (!Page ? (
          <ErrorScreen title="找不到這個頁面" desc="網址可能打錯了，或這個功能已經搬家。" />
        ) : !state.me.consentAt && route !== "/privacy" ? (
          <Consent consent={consent} onDone={() => setState({ kind: "ready", me: { ...state.me, consentAt: new Date().toISOString() } })} />
        ) : (
          <ErrorBoundary onRetry={reload}>
            <Page me={state.me} onMeChange={(me) => setState({ kind: "ready", me })} />
          </ErrorBoundary>
        ))}
    </main>
  );
}

/** 第一次使用：同意隱私權政策後才能使用（SPEC 12） */
function Consent({ consent, onDone }: { consent: () => Promise<unknown>; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function agree() {
    setBusy(true);
    setError(null);
    try {
      await consent();
      onDone();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <section className="animate-enter pt-8">
      <div className="flex flex-col items-center text-center">
        <span className="flex size-16 items-center justify-center rounded-[24px] bg-gradient-to-br from-emerald-500 to-teal-600 shadow-brand">
          <ShieldCheck className="size-8 text-white" strokeWidth={1.8} aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-xl font-bold text-slate-900">開始使用前</h1>
        <p className="mt-1 text-sm text-slate-500">請先看看我們怎麼處理你的資料</p>
      </div>
      <Card className="mt-6 space-y-4">
        {PRIVACY_HIGHLIGHTS.map((h) => (
          <div key={h.text} className="flex items-start gap-3">
            <IconBadge icon={h.icon} tone="emerald" size="sm" />
            <p className="min-w-0 flex-1 pt-1 text-sm leading-relaxed text-slate-700">{h.text}</p>
          </div>
        ))}
      </Card>
      <div className="mt-3">
        <NavCard href="/privacy" icon={ShieldCheck} tone="sky" title="完整隱私權政策" desc="蒐集項目、用途、保存期間、刪除方式" />
      </div>
      <p className="mt-4 px-1 text-xs leading-relaxed text-slate-500">{DISCLAIMER_TEXT}</p>
      {error && <ErrorText>{error}</ErrorText>}
      <Button className="mt-4" onClick={() => void agree()} disabled={busy}>
        {busy ? "處理中…" : "我同意，開始使用"}
      </Button>
    </section>
  );
}

/** 開啟時的品牌畫面 */
function Splash() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center" role="status" aria-label="載入中">
      <span className="flex size-20 animate-pop items-center justify-center rounded-[28px] bg-gradient-to-br from-emerald-500 to-teal-600 shadow-brand">
        <ShieldCheck className="size-10 text-white" strokeWidth={1.8} aria-hidden="true" />
      </span>
      <p className="mt-5 animate-enter text-lg font-bold tracking-wide text-slate-900">租安心</p>
      <span className="mt-6 flex gap-1.5" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span key={i} className="size-2 animate-bounce rounded-full bg-emerald-500" style={{ animationDelay: `${i * 120}ms` }} />
        ))}
      </span>
    </div>
  );
}
