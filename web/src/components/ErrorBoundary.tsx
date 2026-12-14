import { Component, type ReactNode } from "react";
import { RotateCw } from "lucide-react";
import { Button, Card, IconBadge, LinkButton } from "./ui.tsx";
import { TriangleAlert } from "lucide-react";

/** 頁面出錯時的畫面：重新載入或回首頁（不顯示技術細節） */
export function ErrorScreen({ title, desc, onRetry }: { title: string; desc: string; onRetry?: () => void }) {
  return (
    <Card className="mt-16 flex animate-enter flex-col items-center px-6 py-8 text-center">
      <IconBadge icon={TriangleAlert} tone="amber" size="lg" />
      <p className="mt-4 text-lg font-bold text-slate-900">{title}</p>
      <p className="mt-1 text-sm leading-relaxed text-slate-500">{desc}</p>
      <div className="mt-6 grid w-full gap-2">
        {onRetry && (
          <Button icon={RotateCw} onClick={onRetry}>
            重新載入
          </Button>
        )}
        <LinkButton href="/" variant="secondary">
          回首頁
        </LinkButton>
      </div>
    </Card>
  );
}

export class ErrorBoundary extends Component<{ children: ReactNode; onRetry?: () => void }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(err: unknown) {
    console.error(err);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <ErrorScreen
        title="畫面出了點問題"
        desc="你的資料沒有遺失。請重新載入，還是不行的話稍後再試。"
        onRetry={this.props.onRetry ?? (() => window.location.reload())}
      />
    );
  }
}
