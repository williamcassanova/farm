-- Jalankan manual setelah mengatur liam_app_url dan liam_cron_secret di Supabase Vault.
select cron.schedule('liam-push', '* * * * *', $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'liam_app_url') || '/api/cron',
    body := '{}'::jsonb,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'liam_cron_secret')
    ),
    timeout_milliseconds := 40000
  );
$job$);
