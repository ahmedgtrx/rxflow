-- Rollback for rxflow402-repoint-chips.sql
BEGIN;
UPDATE public.news_topics AS t
SET telegram_sheet_url = b.telegram_sheet_url,
    telegram_url       = b.telegram_url
FROM public.news_topics_telegram_backup_20261220 AS b
WHERE b.id = t.id;
COMMIT;
