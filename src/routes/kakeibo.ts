import { Router, Request, Response } from "express";
import Database from "better-sqlite3";
import {
  取引型,
  取引詳細型,
  カテゴリ型,
  月別集計型,
  カテゴリ別集計型,
  メンバー別集計型,
  APIレスポンス型,
} from "../types";

/** 家計簿のルーターを作成する */
export function 家計簿ルーター作成(db: Database.Database): Router {
  const ルーター = Router();

  // --- カテゴリ ---

  /** カテゴリ一覧を取得する */
  ルーター.get("/categories", (_req: Request, res: Response) => {
    try {
      const カテゴリ一覧 = db.prepare("SELECT * FROM カテゴリ ORDER BY 種別, 名前").all() as カテゴリ型[];
      const レスポンス: APIレスポンス型<カテゴリ型[]> = { 成功: true, データ: カテゴリ一覧 };
      res.json(レスポンス);
    } catch (エラー) {
      const レスポンス: APIレスポンス型 = { 成功: false, エラー: "カテゴリ一覧の取得に失敗しました" };
      res.status(500).json(レスポンス);
    }
  });

  // --- 取引記録 ---

  /** 取引一覧を取得する（月指定可能） */
  ルーター.get("/transactions", (req: Request, res: Response) => {
    try {
      const { 年月 } = req.query;
      let クエリ = `
        SELECT
          取引.*,
          メンバー.名前 AS メンバー名,
          カテゴリ.名前 AS カテゴリ名
        FROM 取引
        JOIN メンバー ON 取引.メンバーid = メンバー.id
        JOIN カテゴリ ON 取引.カテゴリid = カテゴリ.id
      `;
      const パラメータ: string[] = [];

      if (年月 && typeof 年月 === "string") {
        クエリ += " WHERE strftime('%Y-%m', 取引.日付) = ?";
        パラメータ.push(年月);
      }

      クエリ += " ORDER BY 取引.日付 DESC, 取引.作成日時 DESC";

      const 取引一覧 = db.prepare(クエリ).all(...パラメータ) as 取引詳細型[];
      const レスポンス: APIレスポンス型<取引詳細型[]> = { 成功: true, データ: 取引一覧 };
      res.json(レスポンス);
    } catch (エラー) {
      const レスポンス: APIレスポンス型 = { 成功: false, エラー: "取引一覧の取得に失敗しました" };
      res.status(500).json(レスポンス);
    }
  });

  /** 取引を追加する */
  ルーター.post("/transactions", (req: Request, res: Response) => {
    const { メンバーid, カテゴリid, 金額, 種別, メモ, 日付 } = req.body;

    // 入力検証
    if (!メンバーid || !カテゴリid || !金額 || !種別 || !日付) {
      const レスポンス: APIレスポンス型 = { 成功: false, エラー: "必須項目が不足しています" };
      res.status(400).json(レスポンス);
      return;
    }

    if (typeof 金額 !== "number" || 金額 <= 0) {
      const レスポンス: APIレスポンス型 = { 成功: false, エラー: "金額は正の数で指定してください" };
      res.status(400).json(レスポンス);
      return;
    }

    if (種別 !== "収入" && 種別 !== "支出") {
      const レスポンス: APIレスポンス型 = { 成功: false, エラー: "種別は「収入」または「支出」で指定してください" };
      res.status(400).json(レスポンス);
      return;
    }

    try {
      const 結果 = db
        .prepare("INSERT INTO 取引 (メンバーid, カテゴリid, 金額, 種別, メモ, 日付) VALUES (?, ?, ?, ?, ?, ?)")
        .run(メンバーid, カテゴリid, 金額, 種別, メモ || "", 日付);

      const 新取引 = db
        .prepare(
          `SELECT 取引.*, メンバー.名前 AS メンバー名, カテゴリ.名前 AS カテゴリ名
           FROM 取引
           JOIN メンバー ON 取引.メンバーid = メンバー.id
           JOIN カテゴリ ON 取引.カテゴリid = カテゴリ.id
           WHERE 取引.id = ?`
        )
        .get(結果.lastInsertRowid) as 取引詳細型;

      const レスポンス: APIレスポンス型<取引詳細型> = { 成功: true, データ: 新取引 };
      res.status(201).json(レスポンス);
    } catch (エラー) {
      const レスポンス: APIレスポンス型 = { 成功: false, エラー: "取引の追加に失敗しました" };
      res.status(500).json(レスポンス);
    }
  });

  /** 取引を削除する */
  ルーター.delete("/transactions/:id", (req: Request, res: Response) => {
    const id = Number(req.params.id);

    if (isNaN(id)) {
      const レスポンス: APIレスポンス型 = { 成功: false, エラー: "無効なIDです" };
      res.status(400).json(レスポンス);
      return;
    }

    try {
      const 結果 = db.prepare("DELETE FROM 取引 WHERE id = ?").run(id);
      if (結果.changes === 0) {
        const レスポンス: APIレスポンス型 = { 成功: false, エラー: "取引が見つかりません" };
        res.status(404).json(レスポンス);
        return;
      }

      const レスポンス: APIレスポンス型 = { 成功: true };
      res.json(レスポンス);
    } catch (エラー) {
      const レスポンス: APIレスポンス型 = { 成功: false, エラー: "取引の削除に失敗しました" };
      res.status(500).json(レスポンス);
    }
  });

  // --- 集計 ---

  /** 月別集計を取得する */
  ルーター.get("/summary/monthly", (_req: Request, res: Response) => {
    try {
      const 集計結果 = db
        .prepare(
          `SELECT
            strftime('%Y-%m', 日付) AS 年月,
            SUM(CASE WHEN 種別 = '収入' THEN 金額 ELSE 0 END) AS 収入合計,
            SUM(CASE WHEN 種別 = '支出' THEN 金額 ELSE 0 END) AS 支出合計,
            SUM(CASE WHEN 種別 = '収入' THEN 金額 ELSE -金額 END) AS 差額
          FROM 取引
          GROUP BY strftime('%Y-%m', 日付)
          ORDER BY 年月 DESC`
        )
        .all() as 月別集計型[];

      const レスポンス: APIレスポンス型<月別集計型[]> = { 成功: true, データ: 集計結果 };
      res.json(レスポンス);
    } catch (エラー) {
      const レスポンス: APIレスポンス型 = { 成功: false, エラー: "月別集計の取得に失敗しました" };
      res.status(500).json(レスポンス);
    }
  });

  /** カテゴリ別集計を取得する（月指定可能） */
  ルーター.get("/summary/category", (req: Request, res: Response) => {
    try {
      const { 年月 } = req.query;
      let クエリ = `
        SELECT
          カテゴリ.名前 AS カテゴリ名,
          取引.種別,
          SUM(取引.金額) AS 合計金額
        FROM 取引
        JOIN カテゴリ ON 取引.カテゴリid = カテゴリ.id
      `;
      const パラメータ: string[] = [];

      if (年月 && typeof 年月 === "string") {
        クエリ += " WHERE strftime('%Y-%m', 取引.日付) = ?";
        パラメータ.push(年月);
      }

      クエリ += " GROUP BY カテゴリ.名前, 取引.種別 ORDER BY 取引.種別, 合計金額 DESC";

      const 集計結果 = db.prepare(クエリ).all(...パラメータ) as カテゴリ別集計型[];
      const レスポンス: APIレスポンス型<カテゴリ別集計型[]> = { 成功: true, データ: 集計結果 };
      res.json(レスポンス);
    } catch (エラー) {
      const レスポンス: APIレスポンス型 = { 成功: false, エラー: "カテゴリ別集計の取得に失敗しました" };
      res.status(500).json(レスポンス);
    }
  });

  /** メンバー別集計を取得する（月指定可能） */
  ルーター.get("/summary/member", (req: Request, res: Response) => {
    try {
      const { 年月 } = req.query;
      let クエリ = `
        SELECT
          メンバー.名前 AS メンバー名,
          SUM(CASE WHEN 取引.種別 = '収入' THEN 取引.金額 ELSE 0 END) AS 収入合計,
          SUM(CASE WHEN 取引.種別 = '支出' THEN 取引.金額 ELSE 0 END) AS 支出合計
        FROM 取引
        JOIN メンバー ON 取引.メンバーid = メンバー.id
      `;
      const パラメータ: string[] = [];

      if (年月 && typeof 年月 === "string") {
        クエリ += " WHERE strftime('%Y-%m', 取引.日付) = ?";
        パラメータ.push(年月);
      }

      クエリ += " GROUP BY メンバー.名前 ORDER BY メンバー.名前";

      const 集計結果 = db.prepare(クエリ).all(...パラメータ) as メンバー別集計型[];
      const レスポンス: APIレスポンス型<メンバー別集計型[]> = { 成功: true, データ: 集計結果 };
      res.json(レスポンス);
    } catch (エラー) {
      const レスポンス: APIレスポンス型 = { 成功: false, エラー: "メンバー別集計の取得に失敗しました" };
      res.status(500).json(レスポンス);
    }
  });

  return ルーター;
}
