import { useState } from "react";
import { Check, CircleCheck, MapPin, ShieldCheck, Trash2 } from "lucide-react";
import { api, errorMessage } from "../api.ts";
import { ALL_CITIES } from "../cities.ts";
import { closeWindow, isInLineClient } from "../liff.ts";
import type { PageProps } from "../router.tsx";
import { Button, Card, ErrorText, IconBadge, NavCard, PageHeader, Sheet } from "../components/ui.tsx";
import { FIELD, FIELD_LABEL } from "./ViewingCheck.tsx";

const CONFIRM_WORD = "刪除";

export function Settings({
  me,
  onMeChange,
  deleteMe = api.deleteMe,
  close = () => (isInLineClient() ? closeWindow() : window.location.assign("/")),
}: PageProps & { deleteMe?: () => Promise<unknown>; close?: () => void }) {
  const [city, setCity] = useState<string>(me.city ?? "");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleted, setDeleted] = useState(false);

  async function save() {
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const res = await api.setCity(city || null);
      onMeChange({ ...me, city: res.city });
      setSaved(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  if (deleted) {
    return (
      <section className="animate-enter pt-16">
        <Card className="flex flex-col items-center px-6 py-8 text-center">
          <IconBadge icon={CircleCheck} tone="emerald" size="lg" />
          <p className="mt-4 text-lg font-bold text-slate-900">你的資料已經刪除</p>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">
            看房紀錄、租約健檢、存證、案件、問答紀錄和設定都已刪除。聊天室裡的對話存在你自己的 LINE 裡，需要的話請自行刪除。
          </p>
          <Button className="mt-6" onClick={close}>
            關閉
          </Button>
        </Card>
      </section>
    );
  }

  return (
    <section className="animate-enter">
      <PageHeader title="我的設定" />
      <Card>
        <div className="flex items-center gap-3">
          <IconBadge icon={MapPin} tone="emerald" />
          <div>
            <label className={FIELD_LABEL} htmlFor="city">
              租屋縣市
            </label>
            <p className="text-xs text-slate-500">用來找你所在縣市的消防自治條例</p>
          </div>
        </div>
        <select
          id="city"
          className={`${FIELD} mt-3`}
          value={city}
          onChange={(e) => {
            setCity(e.target.value);
            setSaved(false);
          }}
        >
          <option value="">其他／不設定</option>
          {ALL_CITIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <Button className="mt-4" onClick={save} disabled={saving} icon={saved ? Check : undefined}>
          {saving ? "儲存中…" : saved ? "已儲存" : "儲存"}
        </Button>
        {error && <ErrorText>{error}</ErrorText>}
      </Card>

      <div className="mt-3 space-y-3">
        <NavCard href="/privacy" icon={ShieldCheck} tone="sky" title="隱私權政策" desc="我們蒐集什麼、怎麼使用" />
        <button
          type="button"
          onClick={() => setDeleting(true)}
          className="flex min-h-16 w-full items-center gap-3 rounded-3xl bg-white p-4 text-left shadow-card transition active:scale-[0.98] active:bg-slate-50"
        >
          <IconBadge icon={Trash2} tone="red" />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-red-700">刪除我的資料</span>
            <span className="block text-sm text-slate-500">刪除全部紀錄、照片與檔案</span>
          </span>
        </button>
      </div>

      {deleting && <DeleteSheet deleteMe={deleteMe} onClose={() => setDeleting(false)} onDone={() => setDeleted(true)} />}
    </section>
  );
}

function DeleteSheet({ deleteMe, onClose, onDone }: { deleteMe: () => Promise<unknown>; onClose: () => void; onDone: () => void }) {
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function go() {
    setBusy(true);
    setError(null);
    try {
      await deleteMe();
      onDone();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Sheet title="刪除我的資料" onClose={onClose} busy={busy}>
      <p className="text-sm leading-relaxed text-slate-600">以下資料會全部刪除，而且無法復原：</p>
      <ul className="mt-2 space-y-1 text-sm leading-relaxed text-slate-600">
        <li>・看房紀錄、租約健檢結果</li>
        <li>・存證廊的照片、影片、錄音、檔案與文字紀錄</li>
        <li>・急救包案件與摘要、法條問答紀錄</li>
        <li>・縣市設定與隱私權政策同意紀錄</li>
      </ul>
      <p className="mt-3 text-sm leading-relaxed text-slate-600">還需要的證據，請先到存證廊匯出 PDF 或另存原檔。</p>
      <label className={`${FIELD_LABEL} mt-5`} htmlFor="confirm-word">
        請輸入「{CONFIRM_WORD}」確認
      </label>
      <input
        id="confirm-word"
        className={FIELD}
        value={word}
        onChange={(e) => setWord(e.target.value)}
        autoComplete="off"
        disabled={busy}
      />
      {error && <ErrorText>{error}</ErrorText>}
      <div className="mt-6 grid gap-2">
        <Button variant="danger" icon={Trash2} onClick={() => void go()} disabled={busy || word.trim() !== CONFIRM_WORD}>
          {busy ? "刪除中…" : "永久刪除"}
        </Button>
        <Button variant="ghost" onClick={onClose} disabled={busy}>
          取消
        </Button>
      </div>
    </Sheet>
  );
}
