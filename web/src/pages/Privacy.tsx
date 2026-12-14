import { Bot, Clock, Database, EyeOff, Lock, Server, Target, Trash2, type LucideIcon } from "lucide-react";
import { Card, IconBadge, PageHeader } from "../components/ui.tsx";

export const PRIVACY_VERSION = "2026-11-16";

interface Section {
  icon: LucideIcon;
  title: string;
  items: string[];
}

/** 隱私權政策（SPEC 12）：蒐集項目、用途、交給 Gemini 處理、保存期間、刪除方式 */
export const PRIVACY_SECTIONS: Section[] = [
  {
    icon: Database,
    title: "我們蒐集什麼",
    items: [
      "LINE 提供的使用者識別碼與顯示名稱（登入用）。",
      "你設定的租屋縣市、房東類型。",
      "看房健檢：你填的租屋處名稱或地址、房型與勾選結果。不使用定位。",
      "租約健檢：從租約照片抽出的欄位與檢查結果。電話、身分證字號等個人資料會先遮蔽才存。",
      "存證廊：你傳的照片、影片、錄音、檔案與文字紀錄，以及收到的時間和雜湊值。",
      "急救包：你勾選的步驟、填的案件經過與希望的結果（經過裡的電話等會遮蔽）。",
      "法條問答：你問的問題原文和系統的回答，用來除錯和改善品質。",
    ],
  },
  {
    icon: Target,
    title: "用在哪裡",
    items: [
      "只用來提供租屋法律資訊、看房與租約健檢、存證、案件摘要等功能，以及改善回答品質。",
      "不投放廣告、不出售或提供給第三方行銷，也不提供任何公開房東資訊的功能。",
    ],
  },
  {
    icon: Bot,
    title: "AI 處理",
    items: [
      "你的問題、租約照片和看房內容，會交給 Google Gemini API 分析。我們使用付費方案，依 Google 的服務條款，這些內容不會被拿去訓練模型。",
      "AI 的回答只提供法律資訊，不是法律意見。",
    ],
  },
  {
    icon: Server,
    title: "誰會經手你的資料",
    items: [
      "LINE：傳送訊息與登入。",
      "Google Firebase：存放你的紀錄與檔案。",
      "Google Gemini API：分析文字與照片。",
      "除了以上服務，不會提供給其他人；法律要求時除外。",
    ],
  },
  {
    icon: Clock,
    title: "保存多久",
    items: [
      "租約照片只在分析時暫存在記憶體，分析完就丟掉，不存檔。",
      "看房紀錄、租約健檢結果、存證、案件和問答紀錄：保存到你刪除為止。",
      "PDF 下載連結：10 分鐘後失效。",
      "防止濫用的使用次數計數：最多保留 2 天。",
    ],
  },
  {
    icon: Lock,
    title: "怎麼保護",
    items: [
      "每次使用都會向 LINE 驗證你的登入，只有你看得到自己的資料。",
      "照片與檔案不公開，只能透過租安心、在你登入時讀取。",
      "產生 PDF 時會提醒你：摘要可能含有個人資料，請只提供給處理爭議的人。",
    ],
  },
  {
    icon: Trash2,
    title: "查看與刪除",
    items: [
      "你可以在各功能頁面查看、刪除單筆紀錄。",
      "在「我的設定 → 刪除我的資料」可以一次刪除全部資料，刪除後無法復原。",
      "封鎖或刪除官方帳號好友不會自動刪除資料；要刪除請使用「刪除我的資料」。",
      "聊天室裡的對話存在你自己的 LINE 裡，需要的話請自行刪除。",
    ],
  },
];

/** 首次使用時顯示的重點（App 的同意畫面用） */
export const PRIVACY_HIGHLIGHTS: Array<{ icon: LucideIcon; text: string }> = [
  { icon: Database, text: "只存你主動提供的內容，例如看房勾選、存證照片、問題。" },
  { icon: Bot, text: "問題和照片會交給 Google Gemini 分析，不會拿去訓練模型。" },
  { icon: EyeOff, text: "租約照片分析完就丟掉；電話、身分證字號會遮蔽後才存。" },
  { icon: Trash2, text: "隨時可以在「我的設定」刪除全部資料。" },
];

export function Privacy() {
  return (
    <section className="animate-enter">
      <PageHeader title="隱私權政策" back="/settings" />
      <p className="px-1 text-sm leading-relaxed text-slate-600">
        租安心是幫第一次租屋的你整理法律資訊和證據的 LINE 小幫手。這份說明告訴你我們蒐集哪些資料、怎麼使用，以及你可以怎麼刪除。
      </p>
      <ul className="stagger mt-4 space-y-3">
        {PRIVACY_SECTIONS.map((s) => (
          <li key={s.title}>
            <Card className="flex gap-3">
              <IconBadge icon={s.icon} tone="sky" size="sm" />
              <div className="min-w-0 flex-1">
                <h2 className="font-semibold text-slate-900">{s.title}</h2>
                <ul className="mt-1.5 space-y-1.5">
                  {s.items.map((t) => (
                    <li key={t} className="text-sm leading-relaxed text-slate-600">
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            </Card>
          </li>
        ))}
      </ul>
      <p className="mt-4 mb-2 text-center text-xs text-slate-400">版本 {PRIVACY_VERSION}</p>
    </section>
  );
}
