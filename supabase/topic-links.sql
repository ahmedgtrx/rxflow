-- Existing telegram_url values remain the recording links.
alter table public.news_topics add column if not exists telegram_sheet_url text;
