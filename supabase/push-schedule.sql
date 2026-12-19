-- Apply separately after deploying the function and configuring Vault.
-- Enable pg_cron, pg_net and Vault first. Store push_project_url without a trailing slash.
select cron.schedule('rxflow-web-push', '* * * * *', $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='push_project_url')
      || '/functions/v1/send-push',
    headers := jsonb_build_object('Content-Type','application/json','x-push-token',
      (select decrypted_secret from vault.decrypted_secrets where name='push_cron_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 65000
  );
$job$);
