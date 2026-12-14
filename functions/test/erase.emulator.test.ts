/**
 * Phase 8 驗收：「刪除後 Firestore 與 Storage 無殘留」。
 * 需要 Emulator：在專案根目錄跑 `npm run test:emulator`（沒有 Emulator 時自動略過）。
 */
import { describe, expect, it } from "vitest";
import { getApps, initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { firebaseUserEraser } from "../src/account/erase.js";
import { DAY, firestoreRateLimiter, MINUTE, USER_LIMIT_BUCKETS } from "../src/rateLimit.js";

const ON = Boolean(process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_STORAGE_EMULATOR_HOST);
const SUBS = ["evidence", "viewings", "leaseChecks", "cases", "qa"];

async function seed(db: Firestore, bucket: ReturnType<ReturnType<typeof getStorage>["bucket"]>, uid: string) {
  const user = db.collection("users").doc(uid);
  await user.set({ displayName: uid, city: "新北市" });
  for (const s of SUBS) {
    await user.collection(s).doc("a").set({ text: `${uid}-${s}` });
    await user.collection(s).doc("b").set({ text: `${uid}-${s}` });
  }
  await bucket.file(`users/${uid}/evidence/a`).save(Buffer.from("photo"));
  await bucket.file(`users/${uid}/evidence/a_thumb.jpg`).save(Buffer.from("thumb"));
  await db.collection("evidenceExports").doc(`t-${uid}`).set({ uid, ids: ["a"] });
  await db.collection("caseExports").doc(`c-${uid}`).set({ uid, ids: ["a"] });
  const limiter = firestoreRateLimiter(db);
  for (const b of USER_LIMIT_BUCKETS) {
    await limiter.hit(`${b}/${uid}`, 99, MINUTE);
    await limiter.hit(`${b}/${uid}`, 99, DAY);
  }
}

/** 掃整個資料庫，找出任何 id、路徑或 uid 欄位跟這個人有關的文件 */
async function leftovers(db: Firestore, uid: string): Promise<string[]> {
  const out: string[] = [];
  const scan = async (cols: FirebaseFirestore.CollectionReference[]) => {
    for (const c of cols) {
      for (const ref of await c.listDocuments()) {
        const snap = await ref.get();
        if (ref.path.includes(uid) || (snap.exists && snap.get("uid") === uid)) out.push(ref.path);
        await scan(await ref.listCollections());
      }
    }
  };
  await scan(await db.listCollections());
  return out;
}

describe.skipIf(!ON)("刪除我的資料（Emulator）", () => {
  it("刪除 U1 後 Firestore 與 Storage 無殘留，U2 不受影響", async () => {
    if (!getApps().length) initializeApp({ projectId: "demo-rentsafe", storageBucket: "demo-rentsafe.appspot.com" });
    const db = getFirestore();
    const bucket = getStorage().bucket();
    await seed(db, bucket, "U1");
    await seed(db, bucket, "U12"); // id 開頭相同的別人

    const report = await firebaseUserEraser(db, bucket).erase("U1");
    expect(report.files).toBe(2);

    expect(await leftovers(db, "U1/")).toEqual([]);
    expect((await leftovers(db, "U1")).every((p) => p.includes("U12"))).toBe(true);
    expect((await bucket.getFiles({ prefix: "users/U1/" }))[0]).toHaveLength(0);

    // 別人的資料還在
    expect((await db.collection("users").doc("U12").collection("cases").get()).size).toBe(2);
    expect((await bucket.getFiles({ prefix: "users/U12/" }))[0]).toHaveLength(2);
    expect((await db.collection("caseExports").doc("c-U12").get()).exists).toBe(true);
    const limits = await db.collection("rateLimits").listDocuments();
    expect(limits.filter((r) => r.id.includes("_U1_"))).toHaveLength(0);
    expect(limits.filter((r) => r.id.includes("_U12_")).length).toBe(USER_LIMIT_BUCKETS.length * 2);
  }, 60_000);
});
