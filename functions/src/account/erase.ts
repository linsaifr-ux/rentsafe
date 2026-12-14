import { FieldPath, type Firestore } from "firebase-admin/firestore";
import type { getStorage } from "firebase-admin/storage";
import { USER_LIMIT_BUCKETS } from "../rateLimit.js";
import type { LineMessage } from "../line/types.js";

type Bucket = ReturnType<ReturnType<typeof getStorage>["bucket"]>;

/** 下載連結（只存 uid 與證據 id，10 分鐘有效）所在的集合 */
export const TOKEN_COLLECTIONS = ["evidenceExports", "caseExports"] as const;

export interface EraseReport {
  /** 刪掉的 Storage 檔案數 */
  files: number;
  /** 刪掉的下載連結與限流計數文件數（users/{uid} 底下的文件由 recursiveDelete 處理，不另計） */
  docs: number;
}

/** 「刪除我的資料」（SPEC 12）；測試可替換成記憶體版 */
export interface UserEraser {
  erase(uid: string): Promise<EraseReport>;
}

/** 限流文件 id 是 `{bucket}_{uid}_{窗開始時間}`，用文件 id 的範圍查詢找出這個人的計數 */
export function limitDocPrefixes(uid: string): string[] {
  return USER_LIMIT_BUCKETS.map((b) => `${b}_${uid}_`);
}

/**
 * 刪除順序：Storage 檔案 → 下載連結 → 限流計數 → users/{uid}（含所有子集合）。
 * 使用者文件最後刪，中途失敗時重試仍找得到所有資料。
 */
export function firebaseUserEraser(db: Firestore, bucket: Bucket): UserEraser {
  async function deleteQuery(q: FirebaseFirestore.Query): Promise<number> {
    let n = 0;
    for (;;) {
      const snap = await q.limit(400).get();
      if (snap.empty) return n;
      const batch = db.batch();
      for (const d of snap.docs) batch.delete(d.ref);
      await batch.commit();
      n += snap.size;
    }
  }

  return {
    async erase(uid) {
      if (!uid || uid.includes("/")) throw new Error("invalid uid");
      const prefix = `users/${uid}/`;
      const [files] = await bucket.getFiles({ prefix });
      await bucket.deleteFiles({ prefix, force: true });

      let docs = 0;
      for (const c of TOKEN_COLLECTIONS) docs += await deleteQuery(db.collection(c).where("uid", "==", uid));
      for (const p of limitDocPrefixes(uid)) {
        docs += await deleteQuery(
          db.collection("rateLimits").where(FieldPath.documentId(), ">=", p).where(FieldPath.documentId(), "<", `${p}`),
        );
      }
      await db.recursiveDelete(db.collection("users").doc(uid));
      return { files: files.length, docs };
    },
  };
}

/** 刪除完成後推播給使用者的確認卡（SPEC 12） */
export function erasedMessage(): LineMessage {
  return {
    type: "flex",
    altText: "你的資料已經刪除",
    contents: {
      type: "bubble",
      size: "kilo",
      body: {
        type: "box",
        layout: "vertical",
        spacing: "md",
        contents: [
          { type: "text", text: "你的資料已經刪除", weight: "bold", size: "lg", color: "#0F172A" },
          {
            type: "text",
            text: "看房紀錄、租約健檢、存證廊的照片與檔案、案件、問答紀錄和設定都已從租安心刪除，無法復原。",
            size: "sm",
            color: "#475569",
            wrap: true,
          },
          {
            type: "text",
            text: "這個聊天室裡的對話是存在你的 LINE 裡，需要的話請自己刪除。之後再使用租安心，會重新請你同意隱私權政策。",
            size: "xs",
            color: "#94A3B8",
            wrap: true,
          },
        ],
      },
    },
  };
}
