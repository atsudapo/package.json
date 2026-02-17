import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { サーバー作成 } from "../src/server";
import Database from "better-sqlite3";
import http from "http";

/** テスト用のHTTPリクエストを送る */
async function テストリクエスト(
  サーバー: http.Server,
  メソッド: string,
  パス: string,
  ボディ?: Record<string, unknown>
): Promise<{ ステータス: number; データ: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    const アドレス = サーバー.address() as { port: number };
    const オプション = {
      hostname: "localhost",
      port: アドレス.port,
      path: パス,
      method: メソッド,
      headers: { "Content-Type": "application/json" },
    };

    const リクエスト = http.request(オプション, (レスポンス) => {
      let データ文字列 = "";
      レスポンス.on("data", (チャンク) => (データ文字列 += チャンク));
      レスポンス.on("end", () => {
        resolve({
          ステータス: レスポンス.statusCode || 0,
          データ: JSON.parse(データ文字列),
        });
      });
    });

    リクエスト.on("error", reject);

    if (ボディ) {
      リクエスト.write(JSON.stringify(ボディ));
    }
    リクエスト.end();
  });
}

describe("共有家計簿API", () => {
  let サーバー: http.Server;
  let db: Database.Database;

  beforeEach(async () => {
    // インメモリDBでテスト
    const 結果 = サーバー作成(":memory:");
    db = 結果.db;
    サーバー = await new Promise((resolve) => {
      const s = 結果.アプリ.listen(0, () => resolve(s));
    });
  });

  afterEach(async () => {
    await new Promise<void>((resolve) => サーバー.close(() => resolve()));
    db.close();
  });

  // --- メンバー ---

  describe("メンバー管理", () => {
    it("メンバーを追加できる", async () => {
      const 結果 = await テストリクエスト(サーバー, "POST", "/api/members", {
        名前: "太郎",
      });

      expect(結果.ステータス).toBe(201);
      expect(結果.データ.成功).toBe(true);
      const データ = 結果.データ.データ as Record<string, unknown>;
      expect(データ.名前).toBe("太郎");
    });

    it("メンバー一覧を取得できる", async () => {
      await テストリクエスト(サーバー, "POST", "/api/members", { 名前: "太郎" });
      await テストリクエスト(サーバー, "POST", "/api/members", { 名前: "花子" });

      const 結果 = await テストリクエスト(サーバー, "GET", "/api/members");

      expect(結果.ステータス).toBe(200);
      expect(結果.データ.成功).toBe(true);
      const データ = 結果.データ.データ as Record<string, unknown>[];
      expect(データ).toHaveLength(2);
    });

    it("同じ名前のメンバーは追加できない", async () => {
      await テストリクエスト(サーバー, "POST", "/api/members", { 名前: "太郎" });
      const 結果 = await テストリクエスト(サーバー, "POST", "/api/members", {
        名前: "太郎",
      });

      expect(結果.ステータス).toBe(409);
      expect(結果.データ.成功).toBe(false);
    });

    it("名前が空のメンバーは追加できない", async () => {
      const 結果 = await テストリクエスト(サーバー, "POST", "/api/members", {
        名前: "",
      });

      expect(結果.ステータス).toBe(400);
      expect(結果.データ.成功).toBe(false);
    });

    it("メンバーを削除できる", async () => {
      const 追加結果 = await テストリクエスト(サーバー, "POST", "/api/members", {
        名前: "太郎",
      });
      const メンバーデータ = (追加結果.データ as Record<string, unknown>).データ as Record<string, unknown>;
      const id = メンバーデータ.id;

      const 削除結果 = await テストリクエスト(サーバー, "DELETE", `/api/members/${id}`);
      expect(削除結果.ステータス).toBe(200);
      expect(削除結果.データ.成功).toBe(true);
    });
  });

  // --- カテゴリ ---

  describe("カテゴリ管理", () => {
    it("初期カテゴリが登録されている", async () => {
      const 結果 = await テストリクエスト(サーバー, "GET", "/api/kakeibo/categories");

      expect(結果.ステータス).toBe(200);
      expect(結果.データ.成功).toBe(true);
      const データ = 結果.データ.データ as Record<string, unknown>[];
      expect(データ.length).toBeGreaterThan(0);

      // 収入と支出の両方のカテゴリがある
      const 種別一覧 = データ.map((c) => c.種別);
      expect(種別一覧).toContain("収入");
      expect(種別一覧).toContain("支出");
    });
  });

  // --- 取引 ---

  describe("取引管理", () => {
    let メンバーid: number;
    let 支出カテゴリid: number;
    let 収入カテゴリid: number;

    beforeEach(async () => {
      // テスト用メンバーを作成
      const メンバー結果 = await テストリクエスト(サーバー, "POST", "/api/members", {
        名前: "テスト太郎",
      });
      const メンバーデータ = (メンバー結果.データ as Record<string, unknown>).データ as Record<string, unknown>;
      メンバーid = メンバーデータ.id as number;

      // カテゴリIDを取得
      const カテゴリ結果 = await テストリクエスト(サーバー, "GET", "/api/kakeibo/categories");
      const カテゴリ一覧 = (カテゴリ結果.データ as Record<string, unknown>).データ as Record<string, unknown>[];
      支出カテゴリid = (カテゴリ一覧.find((c) => c.種別 === "支出") as Record<string, unknown>).id as number;
      収入カテゴリid = (カテゴリ一覧.find((c) => c.種別 === "収入") as Record<string, unknown>).id as number;
    });

    it("取引を追加できる", async () => {
      const 結果 = await テストリクエスト(サーバー, "POST", "/api/kakeibo/transactions", {
        メンバーid,
        カテゴリid: 支出カテゴリid,
        金額: 1500,
        種別: "支出",
        メモ: "ランチ代",
        日付: "2026-02-17",
      });

      expect(結果.ステータス).toBe(201);
      expect(結果.データ.成功).toBe(true);
      const データ = (結果.データ as Record<string, unknown>).データ as Record<string, unknown>;
      expect(データ.金額).toBe(1500);
      expect(データ.メモ).toBe("ランチ代");
    });

    it("必須項目がないと取引を追加できない", async () => {
      const 結果 = await テストリクエスト(サーバー, "POST", "/api/kakeibo/transactions", {
        メンバーid,
        金額: 1000,
      });

      expect(結果.ステータス).toBe(400);
      expect(結果.データ.成功).toBe(false);
    });

    it("金額が0以下だと取引を追加できない", async () => {
      const 結果 = await テストリクエスト(サーバー, "POST", "/api/kakeibo/transactions", {
        メンバーid,
        カテゴリid: 支出カテゴリid,
        金額: -100,
        種別: "支出",
        日付: "2026-02-17",
      });

      expect(結果.ステータス).toBe(400);
    });

    it("取引一覧を取得できる", async () => {
      // 2件追加
      await テストリクエスト(サーバー, "POST", "/api/kakeibo/transactions", {
        メンバーid,
        カテゴリid: 支出カテゴリid,
        金額: 1000,
        種別: "支出",
        日付: "2026-02-17",
      });
      await テストリクエスト(サーバー, "POST", "/api/kakeibo/transactions", {
        メンバーid,
        カテゴリid: 収入カテゴリid,
        金額: 300000,
        種別: "収入",
        日付: "2026-02-15",
      });

      const 結果 = await テストリクエスト(サーバー, "GET", "/api/kakeibo/transactions");
      expect(結果.データ.成功).toBe(true);
      const データ = (結果.データ as Record<string, unknown>).データ as Record<string, unknown>[];
      expect(データ).toHaveLength(2);
    });

    it("月別にフィルタして取引を取得できる", async () => {
      await テストリクエスト(サーバー, "POST", "/api/kakeibo/transactions", {
        メンバーid,
        カテゴリid: 支出カテゴリid,
        金額: 1000,
        種別: "支出",
        日付: "2026-02-17",
      });
      await テストリクエスト(サーバー, "POST", "/api/kakeibo/transactions", {
        メンバーid,
        カテゴリid: 支出カテゴリid,
        金額: 2000,
        種別: "支出",
        日付: "2026-01-10",
      });

      const 結果 = await テストリクエスト(
        サーバー,
        "GET",
        "/api/kakeibo/transactions?%E5%B9%B4%E6%9C%88=2026-02"
      );
      const データ = (結果.データ as Record<string, unknown>).データ as Record<string, unknown>[];
      expect(データ).toHaveLength(1);
    });

    it("取引を削除できる", async () => {
      const 追加結果 = await テストリクエスト(サーバー, "POST", "/api/kakeibo/transactions", {
        メンバーid,
        カテゴリid: 支出カテゴリid,
        金額: 500,
        種別: "支出",
        日付: "2026-02-17",
      });
      const 取引データ = (追加結果.データ as Record<string, unknown>).データ as Record<string, unknown>;
      const id = 取引データ.id;

      const 削除結果 = await テストリクエスト(サーバー, "DELETE", `/api/kakeibo/transactions/${id}`);
      expect(削除結果.ステータス).toBe(200);
      expect(削除結果.データ.成功).toBe(true);
    });

    it("取引があるメンバーは削除できない", async () => {
      await テストリクエスト(サーバー, "POST", "/api/kakeibo/transactions", {
        メンバーid,
        カテゴリid: 支出カテゴリid,
        金額: 500,
        種別: "支出",
        日付: "2026-02-17",
      });

      const 結果 = await テストリクエスト(サーバー, "DELETE", `/api/members/${メンバーid}`);
      expect(結果.ステータス).toBe(409);
    });
  });

  // --- 集計 ---

  describe("集計", () => {
    beforeEach(async () => {
      // テストデータを作成
      const メンバー結果 = await テストリクエスト(サーバー, "POST", "/api/members", {
        名前: "太郎",
      });
      const メンバーデータ = (メンバー結果.データ as Record<string, unknown>).データ as Record<string, unknown>;
      const メンバーid = メンバーデータ.id as number;

      const カテゴリ結果 = await テストリクエスト(サーバー, "GET", "/api/kakeibo/categories");
      const カテゴリ一覧 = (カテゴリ結果.データ as Record<string, unknown>).データ as Record<string, unknown>[];
      const 支出id = (カテゴリ一覧.find((c) => c.種別 === "支出") as Record<string, unknown>).id as number;
      const 収入id = (カテゴリ一覧.find((c) => c.種別 === "収入") as Record<string, unknown>).id as number;

      // 取引を追加
      await テストリクエスト(サーバー, "POST", "/api/kakeibo/transactions", {
        メンバーid,
        カテゴリid: 収入id,
        金額: 300000,
        種別: "収入",
        日付: "2026-02-15",
      });
      await テストリクエスト(サーバー, "POST", "/api/kakeibo/transactions", {
        メンバーid,
        カテゴリid: 支出id,
        金額: 50000,
        種別: "支出",
        日付: "2026-02-17",
      });
    });

    it("月別集計を取得できる", async () => {
      const 結果 = await テストリクエスト(サーバー, "GET", "/api/kakeibo/summary/monthly");

      expect(結果.データ.成功).toBe(true);
      const データ = (結果.データ as Record<string, unknown>).データ as Record<string, unknown>[];
      expect(データ.length).toBeGreaterThan(0);
      expect(データ[0].収入合計).toBe(300000);
      expect(データ[0].支出合計).toBe(50000);
      expect(データ[0].差額).toBe(250000);
    });

    it("カテゴリ別集計を取得できる", async () => {
      const 結果 = await テストリクエスト(サーバー, "GET", "/api/kakeibo/summary/category");

      expect(結果.データ.成功).toBe(true);
      const データ = (結果.データ as Record<string, unknown>).データ as Record<string, unknown>[];
      expect(データ.length).toBeGreaterThan(0);
    });

    it("メンバー別集計を取得できる", async () => {
      const 結果 = await テストリクエスト(サーバー, "GET", "/api/kakeibo/summary/member");

      expect(結果.データ.成功).toBe(true);
      const データ = (結果.データ as Record<string, unknown>).データ as Record<string, unknown>[];
      expect(データ).toHaveLength(1);
      expect(データ[0].メンバー名).toBe("太郎");
      expect(データ[0].収入合計).toBe(300000);
      expect(データ[0].支出合計).toBe(50000);
    });
  });
});
