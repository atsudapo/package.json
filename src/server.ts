import express from "express";
import path from "path";
import Database from "better-sqlite3";
import { データベース接続 } from "./database";
import { メンバールーター作成 } from "./routes/members";
import { 家計簿ルーター作成 } from "./routes/kakeibo";

/** サーバーを作成する */
export function サーバー作成(データベースパス?: string): { アプリ: express.Express; db: Database.Database } {
  const アプリ = express();
  const db = データベース接続(データベースパス);

  // ミドルウェア
  アプリ.use(express.json());
  アプリ.use(express.static(path.join(__dirname, "..", "public")));

  // APIルート
  アプリ.use("/api/members", メンバールーター作成(db));
  アプリ.use("/api/kakeibo", 家計簿ルーター作成(db));

  return { アプリ, db };
}

/** メインの起動処理 */
if (require.main === module) {
  const ポート = Number(process.env.PORT) || 3000;
  const { アプリ } = サーバー作成();

  アプリ.listen(ポート, () => {
    console.log(`家計簿サーバーが起動しました: http://localhost:${ポート}`);
  });
}
