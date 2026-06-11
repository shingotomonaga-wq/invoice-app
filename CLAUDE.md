# CLAUDE.md — 請求書管理アプリ 開発ガイド

## 1. 技術スタック

| 技術 | 用途 |
|---|---|
| HTML5 | マークアップ・画面構造 |
| JavaScript (ES2020+, vanilla) | ロジック全般 |
| Tailwind CSS (CDN) | スタイリング |
| localStorage | データ永続化 |

- フレームワーク・ライブラリ: **なし**
- ビルドツール・npm: **使わない**
- サーバー・外部API: **使わない**

---

## 2. ディレクトリ構成

```
/
├── index.html   # HTML骨格・CDN読み込み・タブ切替の受け皿
├── app.js       # アプリロジック全般（CRUD・イベント・描画）
└── styles.css   # Tailwindで賄えないカスタムスタイルのみ
```

### 各ファイルの責務

**index.html**
- Tailwind CDN の `<script>` タグ
- `styles.css` の `<link>`
- 上部タブ（請求書 / 入金管理）の骨格
- 請求書ビュー: 左ペイン（幅340px固定）・右ペイン（flex-1）
- 右ペイン内の4テンプレート: `pane-empty` / `pane-detail` / `pane-form` / `pane-customer-form`
- 入金管理ビュー: カンバン3列（未請求 / 請求済 / 入金済）
- `<script src="app.js">` の読み込み（bodyの末尾）

**app.js**
- 即時実行関数（IIFE）で全体を包む
- ストレージ操作・CRUD・レンダリング・イベントバインドをすべてここに記述

**styles.css**
- Tailwindで表現できないスタイル（スクロールバー非表示・カード左アクセントライン等）のみ記述
- 原則として最小限に抑える

---

## 3. コーディング規約

### 画面切替方式

右ペインの4モードは `hidden` クラスの付け外しで切り替える。

```js
function showPane(mode) { // mode: 'empty' | 'detail' | 'form' | 'customer-form'
  ['empty', 'detail', 'form', 'customer-form'].forEach(m => {
    document.getElementById(`pane-${m}`).classList.toggle('hidden', m !== mode);
  });
}
```

タブの切替も同様に `hidden` で制御する。

```js
function showView(view) { // view: 'invoices' | 'payments'
  ['invoices', 'payments'].forEach(v => {
    document.getElementById(`view-${v}`).classList.toggle('hidden', v !== view);
  });
}
```

### 関数の長さ

- **1関数50行以内**を厳守。超える場合は責務を分割する。

### 変数宣言

- `const` を優先する。再代入が必要な場合のみ `let`。
- `var` は使わない。

### グローバル汚染禁止

- `app.js` 全体を即時実行関数（IIFE）で包む。

```js
(function () {
  'use strict';
  // すべてのコードをここに記述
})();
```

### コメント方針

- **なぜそうするかが自明でない箇所**にのみ1行コメントを書く。
- 関数の動作説明コメントは書かない（関数名・変数名で自明にする）。
- TODO/FIXME は残さない。

---

## 4. ID命名規則

### ビュー（上部タブで切り替わるエリア）

| 要素 | ID |
|---|---|
| 請求書ビュー全体 | `view-invoices` |
| 入金管理ビュー全体 | `view-payments` |

### ペイン（右ペインのモード）

| 要素 | ID |
|---|---|
| 空状態パネル | `pane-empty` |
| 詳細パネル | `pane-detail` |
| 請求書フォームパネル | `pane-form` |
| 取引先フォームパネル | `pane-customer-form` |

### 入力フィールド

| 要素 | ID |
|---|---|
| 請求書検索ボックス | `input-search` |
| 請求書：取引先セレクト | `input-customer-id` |
| 請求書：件名 | `input-subject` |
| 請求書：金額 | `input-amount` |
| 請求書：請求日 | `input-invoice-date` |
| 請求書：支払期限 | `input-due-date` |
| 請求書：ステータス | `input-status` |
| 請求書：備考 | `input-notes` |
| 取引先：会社名 | `input-company-name` |
| 取引先：担当者名 | `input-contact-name` |
| 取引先：メール | `input-email` |
| 取引先：電話 | `input-phone` |
| 取引先：住所 | `input-address` |
| 取引先：メモ | `input-customer-memo` |

### ボタン

| 要素 | ID |
|---|---|
| 新規請求書ボタン | `btn-new-invoice` |
| 請求書保存ボタン | `btn-save-invoice` |
| 請求書キャンセルボタン | `btn-cancel-invoice` |
| 請求書編集ボタン | `btn-edit-invoice` |
| 請求書削除ボタン | `btn-delete-invoice` |
| 取引先保存ボタン | `btn-save-customer` |
| 取引先キャンセルボタン | `btn-cancel-customer` |

- JS変数・関数はキャメルケース: `saveInvoice`, `renderList`
- HTML の id はケバブケース: `pane-detail`, `btn-new-invoice`

---

## 5. データ構造

### 取引先（Customer）

```js
{
  id:          String,   // crypto.randomUUID() で生成
  companyName: String,   // 会社名（必須）
  contactName: String,   // 担当者名（任意）
  email:       String,   // メール（任意）
  phone:       String,   // 電話（任意）
  address:     String,   // 住所（任意）
  memo:        String,   // メモ（複数行可・任意）
  createdAt:   String,   // ISO 8601 文字列
}
```

### 請求書（Invoice）

```js
{
  id:            String,   // crypto.randomUUID() で生成
  customerId:    String,   // 取引先のid
  invoiceNumber: String,   // "INV-0001" 形式
  subject:       String,   // 件名（必須）
  amount:        Number,   // 円（整数・1以上）
  invoiceDate:   String,   // "YYYY-MM-DD"
  dueDate:       String,   // "YYYY-MM-DD"
  status:        String,   // "draft" | "sent" | "paid"
  notes:         String,   // 備考（複数行可・任意）
  createdAt:     String,   // ISO 8601 文字列
  updatedAt:     String,   // ISO 8601 文字列
}
```

### カテゴリ（ステータス）一覧

`draft`（未請求）/ `sent`（請求済）/ `paid`（入金済）

### localStorage

| キー | 値 |
|---|---|
| `invoice-customers` | 取引先オブジェクトの配列を JSON.stringify した文字列 |
| `invoice-records` | 請求書オブジェクトの配列を JSON.stringify した文字列 |

---

## 6. デザイン規約

### 配色

| 役割 | 値 |
|---|---|
| アクセント（ボタン・ハイライト） | `#c15f3c` |
| 背景 | `#ffffff`（白基調） |
| サイドバー背景 | `#f9fafb`（gray-50相当） |
| ボーダー | `#e5e7eb`（gray-200相当） |

### ステータスバッジ

| ステータス | 表示文字 | バッジスタイル | カード左ライン色 |
|---|---|---|---|
| `draft` | 未請求 | `bg-gray-100 text-gray-600` | グレー (`#9ca3af`) |
| `sent` | 請求済 | `bg-orange-100 text-orange-700` | オレンジ (`#f97316`) |
| `paid` | 入金済 | `bg-green-100 text-green-700` | グリーン (`#22c55e`) |

### フォント

```css
font-family: "游ゴシック", "Yu Gothic", sans-serif;
```

### レイアウト

- 左ペイン: 幅 `340px` 固定、高さ `100vh`、縦スクロール可
- 右ペイン: `flex-1`、高さ `100vh`、縦スクロール可
- カンバン列: 各列 `flex-1`、最小幅 `240px`

### 角丸・影

- 角丸: `rounded-lg`（8px）で統一
- 影: `shadow-sm` を基本とし、強調は `shadow-md` まで

### ボタン

- プライマリ（保存・登録）: 背景 `#c15f3c`、テキスト白
- セカンダリ（キャンセル等）: 背景白、ボーダーあり
- 危険（削除）: Tailwind `bg-red-500` 系

### 並び順

- 請求書一覧: `createdAt` の新しい順（降順）

---

## 7. ワークフロー

### 取引先 CRUD

```
[新規] 取引先フォーム表示 → 入力 → 保存 → pane-empty へ戻る
[編集] 詳細から編集クリック → フォームに値セット → 保存 → 詳細表示へ戻る
[削除] 削除確認ダイアログ → OK → 関連請求書も連鎖削除 → pane-empty へ戻る
```

### 請求書 CRUD

```
[新規] btn-new-invoice → pane-form 表示 → 入力 → 保存 → pane-detail 表示
[編集] pane-detail の編集ボタン → pane-form にデータ流し込み → 保存 → pane-detail へ戻る
[削除] 削除確認ダイアログ → OK → pane-empty へ戻る
[検索] input-search の入力イベントで即時フィルタ（請求書番号・件名・取引先名）
```

### ステータス変更

```
入金管理ビューのカードの ← / → ボタン → status 更新 → カンバン再描画
カードクリック → 請求書ビューへ遷移 → 該当請求書の詳細 or 編集画面を開く
```

---

## 8. やってはいけないこと

| 禁止事項 | 理由 |
|---|---|
| `npm install` / `package.json` の使用 | ビルド不要の構成が要件 |
| webpack / Vite 等のバンドラ使用 | 同上 |
| サーバー起動（Node.js / Python等） | クライアントオンリー構成が要件 |
| 外部API の呼び出し（fetch / XHR） | オフライン動作・プライバシー要件 |
| フレームワーク（React / Vue 等）の導入 | vanilla JS 縛りが要件 |
| `var` の使用 | スコープ起因のバグを防ぐ |
| グローバルスコープへの直接定義 | IIFE で包むこと |
| 関数1つが50行を超えること | 可読性・保守性のため分割する |
| 取引先削除時に関連請求書を残すこと | データ不整合が発生するため連鎖削除する |
