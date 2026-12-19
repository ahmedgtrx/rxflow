-- Apply separately after deploying the function and configuring Vault.
-- Enable pg_cron, pg_net, pgcrypto and Vault first. Store push_project_url without a trailing slash.
select cron.schedule('rxflow-web-push', '* * * * *', $job$
  -- Only a short-lived signature passes through the HTTP request queue.
  with tick as (select floor(extract(epoch from now()))::bigint::text as ts)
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
$job$);
