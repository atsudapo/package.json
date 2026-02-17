/** 取引の種類（収入 or 支出） */
export type 取引種別 = "収入" | "支出";

/** カテゴリの定義 */
export interface カテゴリ型 {
  id: number;
  名前: string;
  種別: 取引種別;
}

/** メンバー（家族・同居人）の定義 */
export interface メンバー型 {
  id: number;
  名前: string;
  作成日時: string;
}

/** 取引記録の定義 */
export interface 取引型 {
  id: number;
  メンバーid: number;
  カテゴリid: number;
  金額: number;
  種別: 取引種別;
  メモ: string;
  日付: string;
  作成日時: string;
}

/** 取引記録（メンバー名・カテゴリ名付き）の定義 */
export interface 取引詳細型 extends 取引型 {
  メンバー名: string;
  カテゴリ名: string;
}

/** 月別集計の定義 */
export interface 月別集計型 {
  年月: string;
  収入合計: number;
  支出合計: number;
  差額: number;
}

/** カテゴリ別集計の定義 */
export interface カテゴリ別集計型 {
  カテゴリ名: string;
  種別: 取引種別;
  合計金額: number;
}

/** メンバー別集計の定義 */
export interface メンバー別集計型 {
  メンバー名: string;
  収入合計: number;
  支出合計: number;
}

/** APIレスポンスの定義 */
export interface APIレスポンス型<T = unknown> {
  成功: boolean;
  データ?: T;
  エラー?: string;
}
