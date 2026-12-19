-- Apply after deploying send-push and configuring Vault, pg_net, pgcrypto and pg_cron.
begin;

-- Share the same short-lived signature for instant sends and scheduled retries.
create or replace function rx_push.request_delivery() returns bigint
language sql set search_path = '' as $$
  with tick as (select floor(extract(epoch from clock_timestamp()))::bigint::text as ts)
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='push_project_url')
      || '/functions/v1/send-push',
    headers := jsonb_build_object(
      'Content-Type','application/json','x-push-time',ts,
      'x-push-signature', encode(extensions.hmac('send-push:' || ts,
        (select decrypted_secret from vault.decrypted_secrets where name='push_cron_token'),
        'sha256'), 'hex')),
    body := '{}'::jsonb,
    timeout_milliseconds := 65000
  ) from tick;
$$;

-- pg_net dispatches after commit. Leave the batch for cron if queueing fails.
create or replace function rx_push.notify_announcement() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform rx_push.request_delivery();
  return null;
exception when others then
  raise warning 'Instant push unavailable (%), scheduled delivery will retry', sqlstate;
  return null;
end $$;

revoke execute on function rx_push.request_delivery(),rx_push.notify_announcement()
  from public,anon,authenticated;

create or replace trigger instant_announcement after insert on rx_push.sources
  for each row when (new.entity='news_items')
  execute function rx_push.notify_announcement();

select cron.schedule('rxflow-web-push', '* * * * *', 'select rx_push.request_delivery()');
commit;
