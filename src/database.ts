import Database from "better-sqlite3";
import path from "path";

/** データベースファイルのパス */
const データベースパス = process.env.DB_PATH || path.join(__dirname, "..", "kakeibo.db");

/** データベース接続を作成する */
export function データベース接続(パス?: string): Database.Database {
  const db = new Database(パス || データベースパス);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  テーブル初期化(db);
  return db;
}

/** テーブルを初期化する */
function テーブル初期化(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS メンバー (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      名前 TEXT NOT NULL UNIQUE,
      作成日時 TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS カテゴリ (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      名前 TEXT NOT NULL UNIQUE,
      種別 TEXT NOT NULL CHECK (種別 IN ('収入', '支出'))
    );

    CREATE TABLE IF NOT EXISTS 取引 (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      メンバーid INTEGER NOT NULL,
      カテゴリid INTEGER NOT NULL,
      金額 INTEGER NOT NULL CHECK (金額 > 0),
      種別 TEXT NOT NULL CHECK (種別 IN ('収入', '支出')),
      メモ TEXT NOT NULL DEFAULT '',
      日付 TEXT NOT NULL,
      作成日時 TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (メンバーid) REFERENCES メンバー(id),
      FOREIGN KEY (カテゴリid) REFERENCES カテゴリ(id)
    );
  `);

  // 初期カテゴリを登録（なければ）
  const カテゴリ数 = db.prepare("SELECT COUNT(*) as 件数 FROM カテゴリ").get() as { 件数: number };
  if (カテゴリ数.件数 === 0) {
    初期カテゴリ登録(db);
  }
}

/** よく使うカテゴリを初期登録する */
function 初期カテゴリ登録(db: Database.Database): void {
  const 登録 = db.prepare("INSERT INTO カテゴリ (名前, 種別) VALUES (?, ?)");

  const 初期データ = [
    // 収入カテゴリ
    ["給料", "収入"],
    ["ボーナス", "収入"],
    ["副収入", "収入"],
    ["その他収入", "収入"],
    // 支出カテゴリ
    ["食費", "支出"],
    ["住居費", "支出"],
    ["光熱費", "支出"],
    ["通信費", "支出"],
    ["交通費", "支出"],
    ["日用品", "支出"],
    ["衣服", "支出"],
    ["医療費", "支出"],
    ["教育費", "支出"],
    ["娯楽費", "支出"],
    ["交際費", "支出"],
    ["保険料", "支出"],
    ["その他支出", "支出"],
  ];

  const 一括登録 = db.transaction(() => {
    for (const [名前, 種別] of 初期データ) {
      登録.run(名前, 種別);
    }
  });

  一括登録();
}

export default データベース接続;
