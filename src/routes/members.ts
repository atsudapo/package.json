import { Router, Request, Response } from "express";
import Database from "better-sqlite3";
import { メンバー型, APIレスポンス型 } from "../types";

/** メンバー管理のルーターを作成する */
export function メンバールーター作成(db: Database.Database): Router {
  const ルーター = Router();

  /** メンバー一覧を取得する */
  ルーター.get("/", (_req: Request, res: Response) => {
    try {
      const メンバー一覧 = db.prepare("SELECT * FROM メンバー ORDER BY 作成日時").all() as メンバー型[];
      const レスポンス: APIレスポンス型<メンバー型[]> = { 成功: true, データ: メンバー一覧 };
      res.json(レスポンス);
    } catch (エラー) {
      const レスポンス: APIレスポンス型 = { 成功: false, エラー: "メンバー一覧の取得に失敗しました" };
      res.status(500).json(レスポンス);
    }
  });

  /** メンバーを追加する */
  ルーター.post("/", (req: Request, res: Response) => {
    const { 名前 } = req.body;

    if (!名前 || typeof 名前 !== "string" || 名前.trim() === "") {
      const レスポンス: APIレスポンス型 = { 成功: false, エラー: "名前は必須です" };
      res.status(400).json(レスポンス);
      return;
    }

    try {
      const 結果 = db.prepare("INSERT INTO メンバー (名前) VALUES (?)").run(名前.trim());
      const 新メンバー = db.prepare("SELECT * FROM メンバー WHERE id = ?").get(結果.lastInsertRowid) as メンバー型;
      const レスポンス: APIレスポンス型<メンバー型> = { 成功: true, データ: 新メンバー };
      res.status(201).json(レスポンス);
    } catch (エラー: unknown) {
      if (エラー instanceof Error && エラー.message.includes("UNIQUE")) {
        const レスポンス: APIレスポンス型 = { 成功: false, エラー: "同じ名前のメンバーが既に存在します" };
        res.status(409).json(レスポンス);
        return;
      }
      const レスポンス: APIレスポンス型 = { 成功: false, エラー: "メンバーの追加に失敗しました" };
      res.status(500).json(レスポンス);
    }
  });

  /** メンバーを削除する */
  ルーター.delete("/:id", (req: Request, res: Response) => {
    const id = Number(req.params.id);

    if (isNaN(id)) {
      const レスポンス: APIレスポンス型 = { 成功: false, エラー: "無効なIDです" };
      res.status(400).json(レスポンス);
      return;
    }

    try {
      // このメンバーに関連する取引があるか確認
      const 取引数 = db.prepare("SELECT COUNT(*) as 件数 FROM 取引 WHERE メンバーid = ?").get(id) as { 件数: number };
      if (取引数.件数 > 0) {
        const レスポンス: APIレスポンス型 = { 成功: false, エラー: "取引記録があるメンバーは削除できません" };
        res.status(409).json(レスポンス);
        return;
      }

      const 結果 = db.prepare("DELETE FROM メンバー WHERE id = ?").run(id);
      if (結果.changes === 0) {
        const レスポンス: APIレスポンス型 = { 成功: false, エラー: "メンバーが見つかりません" };
        res.status(404).json(レスポンス);
        return;
      }

      const レスポンス: APIレスポンス型 = { 成功: true };
      res.json(レスポンス);
    } catch (エラー) {
      const レスポンス: APIレスポンス型 = { 成功: false, エラー: "メンバーの削除に失敗しました" };
      res.status(500).json(レスポンス);
    }
  });

  return ルーター;
}
