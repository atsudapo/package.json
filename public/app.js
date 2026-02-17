// --- 共有家計簿 フロントエンド ---

// 状態管理
let 現在の種別 = "支出";
let メンバー一覧 = [];
let カテゴリ一覧 = [];

// --- 初期化 ---

document.addEventListener("DOMContentLoaded", () => {
  初期化();
});

async function 初期化() {
  今日の日付を設定();
  タブ切替を設定();
  種別切替を設定();
  フォーム送信を設定();
  フィルタを設定();

  await Promise.all([
    メンバーを読み込む(),
    カテゴリを読み込む(),
  ]);

  カテゴリ選択肢を更新();
}

// --- API通信 ---

async function APIリクエスト(パス, オプション = {}) {
  const レスポンス = await fetch(パス, {
    headers: { "Content-Type": "application/json" },
    ...オプション,
  });
  return await レスポンス.json();
}

// --- 日付 ---

function 今日の日付を設定() {
  const 今日 = new Date();
  const 年月日 = 今日.toISOString().split("T")[0];
  const 年月 = 年月日.substring(0, 7);

  document.getElementById("日付入力").value = 年月日;
  document.getElementById("一覧年月").value = 年月;
  document.getElementById("集計年月").value = 年月;
}

// --- タブ切替 ---

function タブ切替を設定() {
  const タブボタン一覧 = document.querySelectorAll("nav .タブ");

  タブボタン一覧.forEach((ボタン) => {
    ボタン.addEventListener("click", () => {
      // アクティブ状態を切替
      タブボタン一覧.forEach((b) => b.classList.remove("アクティブ"));
      ボタン.classList.add("アクティブ");

      // タブ内容を切替
      const タブ名 = ボタン.dataset.tab;
      document.querySelectorAll(".タブ内容").forEach((内容) => {
        内容.classList.remove("アクティブ");
      });
      document.getElementById(`${タブ名}タブ`).classList.add("アクティブ");

      // タブに応じてデータを読み込む
      if (タブ名 === "一覧") {
        取引一覧を読み込む();
      } else if (タブ名 === "集計") {
        集計を読み込む();
      }
    });
  });
}

// --- 種別切替 ---

function 種別切替を設定() {
  const 種別ボタン一覧 = document.querySelectorAll(".種別ボタン");

  種別ボタン一覧.forEach((ボタン) => {
    ボタン.addEventListener("click", () => {
      種別ボタン一覧.forEach((b) => b.classList.remove("アクティブ"));
      ボタン.classList.add("アクティブ");
      現在の種別 = ボタン.dataset.type;
      カテゴリ選択肢を更新();
    });
  });
}

// --- メンバー管理 ---

async function メンバーを読み込む() {
  const 結果 = await APIリクエスト("/api/members");
  if (結果.成功) {
    メンバー一覧 = 結果.データ;
    メンバー選択肢を更新();
    メンバーリストを更新();
  }
}

function メンバー選択肢を更新() {
  const 選択欄 = document.getElementById("メンバー選択");
  選択欄.innerHTML = '<option value="">選択してください</option>';

  メンバー一覧.forEach((メンバー) => {
    const 選択肢 = document.createElement("option");
    選択肢.value = メンバー.id;
    選択肢.textContent = メンバー.名前;
    選択欄.appendChild(選択肢);
  });
}

function メンバーリストを更新() {
  const リスト = document.getElementById("メンバーリスト");
  リスト.innerHTML = "";

  メンバー一覧.forEach((メンバー) => {
    const 項目 = document.createElement("li");
    項目.innerHTML = `
      <span>${メンバー.名前}</span>
      <button class="削除ボタン" onclick="メンバーを削除(${メンバー.id})">削除</button>
    `;
    リスト.appendChild(項目);
  });
}

async function メンバーを削除(id) {
  if (!confirm("このメンバーを削除しますか？")) return;

  const 結果 = await APIリクエスト(`/api/members/${id}`, { method: "DELETE" });
  if (結果.成功) {
    await メンバーを読み込む();
  } else {
    alert(結果.エラー || "削除に失敗しました");
  }
}

// --- カテゴリ管理 ---

async function カテゴリを読み込む() {
  const 結果 = await APIリクエスト("/api/kakeibo/categories");
  if (結果.成功) {
    カテゴリ一覧 = 結果.データ;
    カテゴリ選択肢を更新();
  }
}

function カテゴリ選択肢を更新() {
  const 選択欄 = document.getElementById("カテゴリ選択");
  選択欄.innerHTML = '<option value="">選択してください</option>';

  const 対象カテゴリ = カテゴリ一覧.filter((c) => c.種別 === 現在の種別);

  対象カテゴリ.forEach((カテゴリ) => {
    const 選択肢 = document.createElement("option");
    選択肢.value = カテゴリ.id;
    選択肢.textContent = カテゴリ.名前;
    選択欄.appendChild(選択肢);
  });
}

// --- フォーム送信 ---

function フォーム送信を設定() {
  // 取引フォーム
  document.getElementById("取引フォーム").addEventListener("submit", async (e) => {
    e.preventDefault();

    const データ = {
      メンバーid: Number(document.getElementById("メンバー選択").value),
      カテゴリid: Number(document.getElementById("カテゴリ選択").value),
      金額: Number(document.getElementById("金額入力").value),
      種別: 現在の種別,
      メモ: document.getElementById("メモ入力").value,
      日付: document.getElementById("日付入力").value,
    };

    const 結果 = await APIリクエスト("/api/kakeibo/transactions", {
      method: "POST",
      body: JSON.stringify(データ),
    });

    if (結果.成功) {
      alert("記録しました！");
      document.getElementById("金額入力").value = "";
      document.getElementById("メモ入力").value = "";
    } else {
      alert(結果.エラー || "記録に失敗しました");
    }
  });

  // メンバーフォーム
  document.getElementById("メンバーフォーム").addEventListener("submit", async (e) => {
    e.preventDefault();

    const 名前 = document.getElementById("メンバー名入力").value.trim();
    if (!名前) return;

    const 結果 = await APIリクエスト("/api/members", {
      method: "POST",
      body: JSON.stringify({ 名前 }),
    });

    if (結果.成功) {
      document.getElementById("メンバー名入力").value = "";
      await メンバーを読み込む();
    } else {
      alert(結果.エラー || "追加に失敗しました");
    }
  });
}

// --- 取引一覧 ---

function フィルタを設定() {
  document.getElementById("一覧年月").addEventListener("change", () => {
    取引一覧を読み込む();
  });

  document.getElementById("全件表示ボタン").addEventListener("click", () => {
    document.getElementById("一覧年月").value = "";
    取引一覧を読み込む();
  });

  document.getElementById("集計年月").addEventListener("change", () => {
    集計を読み込む();
  });
}

async function 取引一覧を読み込む() {
  const 年月 = document.getElementById("一覧年月").value;
  const パス = 年月
    ? `/api/kakeibo/transactions?年月=${年月}`
    : "/api/kakeibo/transactions";

  const 結果 = await APIリクエスト(パス);

  if (結果.成功) {
    取引テーブルを描画(結果.データ);
  }
}

function 取引テーブルを描画(取引一覧) {
  const 本体 = document.getElementById("取引テーブル本体");
  const なしメッセージ = document.getElementById("取引なしメッセージ");
  const テーブル = document.getElementById("取引テーブル");

  if (取引一覧.length === 0) {
    テーブル.classList.add("非表示");
    なしメッセージ.classList.remove("非表示");
    return;
  }

  テーブル.classList.remove("非表示");
  なしメッセージ.classList.add("非表示");

  本体.innerHTML = 取引一覧
    .map(
      (取引) => `
    <tr>
      <td>${取引.日付}</td>
      <td>${取引.メンバー名}</td>
      <td>${取引.種別}</td>
      <td>${取引.カテゴリ名}</td>
      <td class="${取引.種別 === "収入" ? "収入金額" : "支出金額"}">
        ¥${取引.金額.toLocaleString()}
      </td>
      <td>${取引.メモ || ""}</td>
      <td><button class="削除ボタン" onclick="取引を削除(${取引.id})">削除</button></td>
    </tr>
  `
    )
    .join("");
}

async function 取引を削除(id) {
  if (!confirm("この取引を削除しますか？")) return;

  const 結果 = await APIリクエスト(`/api/kakeibo/transactions/${id}`, {
    method: "DELETE",
  });

  if (結果.成功) {
    取引一覧を読み込む();
  } else {
    alert(結果.エラー || "削除に失敗しました");
  }
}

// --- 集計 ---

async function 集計を読み込む() {
  const 年月 = document.getElementById("集計年月").value;
  const クエリ = 年月 ? `?年月=${年月}` : "";

  const [月別, カテゴリ別, メンバー別] = await Promise.all([
    APIリクエスト("/api/kakeibo/summary/monthly"),
    APIリクエスト(`/api/kakeibo/summary/category${クエリ}`),
    APIリクエスト(`/api/kakeibo/summary/member${クエリ}`),
  ]);

  if (月別.成功) {
    月別集計を描画(月別.データ);
  }
  if (カテゴリ別.成功) {
    カテゴリ集計を描画(カテゴリ別.データ);
  }
  if (メンバー別.成功) {
    メンバー集計を描画(メンバー別.データ);
  }
}

function 月別集計を描画(データ) {
  const 本体 = document.getElementById("月別集計本体");
  本体.innerHTML = データ
    .map(
      (行) => `
    <tr>
      <td>${行.年月}</td>
      <td class="収入金額">¥${行.収入合計.toLocaleString()}</td>
      <td class="支出金額">¥${行.支出合計.toLocaleString()}</td>
      <td class="${行.差額 >= 0 ? "プラス差額" : "マイナス差額"}">
        ¥${行.差額.toLocaleString()}
      </td>
    </tr>
  `
    )
    .join("");
}

function カテゴリ集計を描画(データ) {
  const 本体 = document.getElementById("カテゴリ集計本体");
  本体.innerHTML = データ
    .map(
      (行) => `
    <tr>
      <td>${行.カテゴリ名}</td>
      <td>${行.種別}</td>
      <td class="${行.種別 === "収入" ? "収入金額" : "支出金額"}">
        ¥${行.合計金額.toLocaleString()}
      </td>
    </tr>
  `
    )
    .join("");
}

function メンバー集計を描画(データ) {
  const 本体 = document.getElementById("メンバー集計本体");
  本体.innerHTML = データ
    .map(
      (行) => `
    <tr>
      <td>${行.メンバー名}</td>
      <td class="収入金額">¥${行.収入合計.toLocaleString()}</td>
      <td class="支出金額">¥${行.支出合計.toLocaleString()}</td>
    </tr>
  `
    )
    .join("");
}
