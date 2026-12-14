import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { erasedMessage, limitDocPrefixes, type UserEraser } from "../src/account/erase.js";
import type { ApiDeps } from "../src/api/http.js";
import { handleApi } from "../src/api/router.js";
import { memoryRateLimiter, USER_LIMIT_BUCKETS } from "../src/rateLimit.js";
import { emptyKbIndex, memoryUserRepo, memoryViewingRepo } from "./fakes.js";

function setup(account?: ApiDeps["account"]) {
  const deps: ApiDeps = {
    verify: async () => ({ uid: "U1", name: "小美" }),
    users: memoryUserRepo().repo,
    limiter: memoryRateLimiter(),
    kb: emptyKbIndex,
    viewings: memoryViewingRepo().repo,
    account,
  };
  return (body: unknown) => handleApi({ method: "POST", path: "/me/delete", headers: { authorization: "Bearer t" }, body }, deps);
}

describe("POST /me/delete", () => {
  it("沒輸入「刪除」不會刪", async () => {
    const eraser: UserEraser = { erase: vi.fn(async () => ({ files: 0, docs: 0 })) };
    const call = setup({ eraser });
    expect((await call({})).status).toBe(400);
    expect((await call({ confirm: "delete" })).status).toBe(400);
    expect(eraser.erase).not.toHaveBeenCalled();
  });

  it("只刪自己的資料，並推播確認卡", async () => {
    const eraser: UserEraser = { erase: vi.fn(async () => ({ files: 3, docs: 2 })) };
    const push = vi.fn(async () => undefined);
    const res = await setup({ eraser, push })({ confirm: "刪除", uid: "U2" });
    expect(res).toEqual({ status: 200, body: { ok: true, files: 3 } });
    expect(eraser.erase).toHaveBeenCalledWith("U1");
    expect(push).toHaveBeenCalledWith("U1", [erasedMessage()]);
  });

  it("推播失敗仍回報刪除成功", async () => {
    const eraser: UserEraser = { erase: vi.fn(async () => ({ files: 0, docs: 0 })) };
    const res = await setup({ eraser, push: async () => Promise.reject(new Error("quota")) })({ confirm: "刪除" });
    expect(res.status).toBe(200);
  });

  it("刪除失敗回 500 由外層處理，不回報成功", async () => {
    const eraser: UserEraser = { erase: async () => Promise.reject(new Error("boom")) };
    await expect(setup({ eraser })({ confirm: "刪除" })).rejects.toThrow("boom");
  });
});

describe("限流計數也要刪", () => {
  /** 掃 src 裡所有 limiter.hit(`xxx/${uid}`) 的 key，確保都列在 USER_LIMIT_BUCKETS */
  it("每個以使用者為單位的限流 key 都在清單裡", () => {
    const files: string[] = [];
    const walk = (d: string) => {
      for (const f of readdirSync(d)) {
        const p = join(d, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (p.endsWith(".ts")) files.push(p);
      }
    };
    walk(new URL("../src", import.meta.url).pathname);
    const found = new Set<string>();
    for (const f of files) {
      for (const m of readFileSync(f, "utf8").matchAll(/\.hit\(\s*`([A-Za-z]+|\$\{bucket\})\/\$\{/g)) found.add(m[1]!);
    }
    found.delete("${bucket}"); // router 的 api／apiFile
    expect(found.size).toBeGreaterThan(3);
    for (const b of found) expect(USER_LIMIT_BUCKETS).toContain(b);
    expect(USER_LIMIT_BUCKETS).toEqual(expect.arrayContaining(["api", "apiFile"]));
  });

  it("文件 id 前綴帶分隔符號，不會刪到 id 開頭相同的別人", () => {
    expect(limitDocPrefixes("U1")).toContain("qa_U1_");
    expect("qa_U12_1700".startsWith("qa_U1_")).toBe(false);
  });
});
