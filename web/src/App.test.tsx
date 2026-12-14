import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Settings } from "./pages/Settings.tsx";
import App from "./App.tsx";
import { ApiError, apiFetch, errorMessage, type Me } from "./api.ts";
import { DISCLAIMER_TEXT } from "./components/Disclaimer.tsx";
import { resolvePath } from "./router.tsx";

afterEach(cleanup);

const me: Me = { displayName: "小美", city: "新北市", landlordType: "unknown", consentAt: "2026-11-12T00:00:00Z" };

describe("App", () => {
  it("載入後顯示使用者名稱、縣市與免責聲明", async () => {
    render(<App load={async () => me} path="/" />);
    expect(await screen.findByText("你好，小美！")).toBeTruthy();
    expect(screen.getByText("租屋縣市：新北市")).toBeTruthy();
    expect(screen.getByText(DISCLAIMER_TEXT)).toBeTruthy();
  });

  it("載入失敗顯示錯誤訊息與重新載入", async () => {
    const reload = vi.fn();
    render(<App load={async () => Promise.reject(new ApiError(429, "rate_limited"))} path="/" reload={reload} />);
    expect(await screen.findByText("操作太頻繁了，請等一分鐘再試。")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "重新載入" }));
    expect(reload).toHaveBeenCalledOnce();
  });

  it("還沒同意隱私權政策：先顯示同意畫面，同意後進入頁面", async () => {
    const consent = vi.fn(async () => ({ ok: true }));
    render(<App load={async () => ({ ...me, consentAt: null })} path="/" consent={consent} />);
    expect(await screen.findByText("開始使用前")).toBeTruthy();
    expect(screen.queryByText("你好，小美！")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "我同意，開始使用" }));
    expect(await screen.findByText("你好，小美！")).toBeTruthy();
    expect(consent).toHaveBeenCalledOnce();
  });

  it("還沒同意也能看完整隱私權政策", async () => {
    render(<App load={async () => ({ ...me, consentAt: null })} path="/privacy" />);
    expect(await screen.findByRole("heading", { name: "保存多久" })).toBeTruthy();
  });

  it("未知網址顯示找不到頁面", async () => {
    render(<App load={async () => me} path="/nope" />);
    expect(await screen.findByText("找不到這個頁面")).toBeTruthy();
  });

  it("頁面出錯時顯示錯誤畫面，不是整頁空白", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const broken = { ...me, displayName: undefined as unknown as string, city: {} as unknown as string };
    render(<App load={async () => broken} path="/" />);
    expect(await screen.findByText("畫面出了點問題")).toBeTruthy();
    spy.mockRestore();
  });

  it("每日上限用完顯示明天再試，與每分鐘限流區分", () => {
    expect(errorMessage(new ApiError(429, "daily_limit"))).toBe("今天的使用次數已經用完了，明天再試。");
    expect(errorMessage(new ApiError(429, "rate_limited"))).toBe("操作太頻繁了，請等一分鐘再試。");
  });

  it("設定頁顯示目前縣市", async () => {
    render(<App load={async () => me} path="/settings" />);
    const select = (await screen.findByLabelText("租屋縣市")) as HTMLSelectElement;
    expect(select.value).toBe("新北市");
  });
});

describe("Settings 刪除我的資料", () => {
  it("輸入「刪除」才能按，刪完顯示完成畫面", async () => {
    const deleteMe = vi.fn(async () => ({ ok: true }));
    const close = vi.fn();
    render(<Settings me={me} onMeChange={() => {}} deleteMe={deleteMe} close={close} />);
    fireEvent.click(screen.getByRole("button", { name: /刪除我的資料/ }));
    const go = screen.getByRole("button", { name: "永久刪除" }) as HTMLButtonElement;
    expect(go.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/請輸入/), { target: { value: "刪除" } });
    expect(go.disabled).toBe(false);
    fireEvent.click(go);
    expect(await screen.findByText("你的資料已經刪除")).toBeTruthy();
    expect(deleteMe).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "關閉" }));
    expect(close).toHaveBeenCalledOnce();
  });

  it("刪除失敗時留在確認畫面並顯示錯誤", async () => {
    const deleteMe = vi.fn(async () => Promise.reject(new Error("x")));
    render(<Settings me={me} onMeChange={() => {}} deleteMe={deleteMe} close={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /刪除我的資料/ }));
    fireEvent.change(screen.getByLabelText(/請輸入/), { target: { value: "刪除" } });
    fireEvent.click(screen.getByRole("button", { name: "永久刪除" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("系統暫時出了點問題"));
    expect(screen.queryByText("你的資料已經刪除")).toBeNull();
  });
});

describe("resolvePath", () => {
  it("處理一般路徑、liff.state 與未知路徑", () => {
    expect(resolvePath("/viewing")).toBe("/viewing");
    expect(resolvePath("/viewing/")).toBe("/viewing");
    expect(resolvePath("/", "?liff.state=%2Fsettings%3Fa%3D1")).toBe("/settings");
    expect(resolvePath("/index.html")).toBe("/");
    expect(resolvePath("/nope")).toBe("/nope");
  });
});

describe("apiFetch", () => {
  it("帶 Bearer token；401 時觸發重新登入", async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 }));
    const onUnauthorized = vi.fn();
    await expect(
      apiFetch("/me", {}, { getToken: () => "tok", fetchImpl: fetchImpl as unknown as typeof fetch, onUnauthorized }),
    ).rejects.toBeInstanceOf(ApiError);
    const init = (fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok");
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  it("沒有 token 時不送出請求", async () => {
    const fetchImpl = vi.fn();
    await expect(
      apiFetch("/me", {}, { getToken: () => null, fetchImpl: fetchImpl as unknown as typeof fetch }),
    ).rejects.toMatchObject({ status: 401 });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
