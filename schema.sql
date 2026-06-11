-- ================================================================
-- 請求書管理アプリ — Supabase スキーマ定義
-- Supabase SQL Editor で一括実行してください
-- ================================================================


-- ----------------------------------------------------------------
-- 1. テーブル作成
-- ----------------------------------------------------------------

CREATE TABLE IF NOT EXISTS invoices (
  id             uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_date   date          NOT NULL,
  due_date       date          NOT NULL,
  client_name    text          NOT NULL,
  invoice_number text          NOT NULL,
  title          text          NOT NULL,
  amount         integer       NOT NULL CHECK (amount >= 1),
  memo           text          NOT NULL DEFAULT '',
  status         text          NOT NULL DEFAULT 'draft'
                               CHECK (status IN ('draft', 'sent', 'paid')),
  created_at     timestamptz   NOT NULL DEFAULT now()
);


-- ----------------------------------------------------------------
-- 2. Row Level Security
-- ----------------------------------------------------------------

ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;

-- SELECT：anon キーから全件取得を許可
CREATE POLICY "anon_select"
  ON invoices
  FOR SELECT
  TO anon
  USING (true);

-- INSERT：anon キーからの挿入を許可
CREATE POLICY "anon_insert"
  ON invoices
  FOR INSERT
  TO anon
  WITH CHECK (true);

-- UPDATE：anon キーからの更新を許可
CREATE POLICY "anon_update"
  ON invoices
  FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

-- DELETE：anon キーからの削除を許可
CREATE POLICY "anon_delete"
  ON invoices
  FOR DELETE
  TO anon
  USING (true);


-- ----------------------------------------------------------------
-- 3. 集計用 RPC 関数
-- ----------------------------------------------------------------

-- 取引先別の請求合計
CREATE OR REPLACE FUNCTION get_client_totals()
RETURNS TABLE (
  client_name  text,
  total_amount bigint,
  invoice_count bigint
)
LANGUAGE sql
SECURITY DEFINER
AS $$
  SELECT
    client_name,
    COALESCE(SUM(amount), 0)::bigint  AS total_amount,
    COUNT(*)::bigint                  AS invoice_count
  FROM invoices
  GROUP BY client_name
  ORDER BY total_amount DESC;
$$;

GRANT EXECUTE ON FUNCTION get_client_totals() TO anon;

-- ステータス別件数
CREATE OR REPLACE FUNCTION get_status_counts()
RETURNS TABLE (
  status        text,
  invoice_count bigint,
  total_amount  bigint
)
LANGUAGE sql
SECURITY DEFINER
AS $$
  SELECT
    status,
    COUNT(*)::bigint                  AS invoice_count,
    COALESCE(SUM(amount), 0)::bigint  AS total_amount
  FROM invoices
  GROUP BY status
  ORDER BY
    CASE status
      WHEN 'draft' THEN 1
      WHEN 'sent'  THEN 2
      WHEN 'paid'  THEN 3
      ELSE 4
    END;
$$;

GRANT EXECUTE ON FUNCTION get_status_counts() TO anon;


-- ----------------------------------------------------------------
-- 4. 初期データ（5件）
-- ----------------------------------------------------------------

INSERT INTO invoices
  (invoice_date, due_date, client_name, invoice_number, title, amount, memo, status)
VALUES
  ('2026-03-31', '2026-04-30', '株式会社ネクストリンク',       'INV-0001', 'Webサイト制作費',       300000, '',                       'paid'),
  ('2026-04-30', '2026-05-31', 'フューチャーワークス合同会社', 'INV-0002', 'システム保守費 4月分',   80000, '',                       'paid'),
  ('2026-05-15', '2026-06-15', 'オレンジデザイン株式会社',     'INV-0003', 'ロゴデザイン制作費',    150000, '',                       'sent'),
  ('2026-05-31', '2026-06-30', '株式会社ネクストリンク',       'INV-0004', 'LP制作費',             200000, '修正2回分含む',            'sent'),
  ('2026-06-01', '2026-06-30', 'フューチャーワークス合同会社', 'INV-0005', 'システム保守費 5月分',   80000, '',                       'draft');
