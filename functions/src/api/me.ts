import { z } from "zod";
import { ALL_CITIES } from "../cities.js";
import { erasedMessage } from "../account/erase.js";
import { HttpError, json, parseBody, type Routes } from "./http.js";

/** 前端要使用者輸入「刪除」才送出，後端再檢查一次，避免誤觸 */
const deleteSchema = z.object({ confirm: z.literal("刪除") });

const citySchema = z.object({ city: z.enum(ALL_CITIES).nullable() });

export const meRoutes: Routes = {
  /** 取得（必要時建立）自己的資料 */
  "GET /me": async ({ user, deps }) => {
    const doc = await deps.users.ensure(user.uid, { displayName: user.name });
    return json(200, {
      displayName: doc.displayName || user.name,
      city: doc.city,
      landlordType: doc.landlordType,
      consentAt: doc.consentAt ? doc.consentAt.toDate().toISOString() : null,
    });
  },

  "POST /me/city": async ({ user, body, deps }) => {
    const { city } = parseBody(citySchema, body);
    await deps.users.ensure(user.uid, { displayName: user.name });
    await deps.users.setCity(user.uid, city);
    return json(200, { city });
  },

  "POST /me/consent": async ({ user, deps }) => {
    await deps.users.ensure(user.uid, { displayName: user.name });
    await deps.users.setConsent(user.uid);
    return json(200, { ok: true });
  },

  /** 刪除我的資料（SPEC 12）：users/{uid} 全部子集合、Storage 檔案、下載連結、限流計數 */
  "POST /me/delete": async ({ user, body, deps }) => {
    parseBody(deleteSchema, body);
    if (!deps.account) throw new HttpError(503, "not_ready");
    const report = await deps.account.eraser.erase(user.uid);
    await deps.account.push?.(user.uid, [erasedMessage()]).catch((err: unknown) => deps.log?.("erase push failed", { err: String(err) }));
    return json(200, { ok: true, files: report.files });
  },
};
