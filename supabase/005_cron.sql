-- Swachtta pg_cron Hourly Escalation Schedule
-- Enable pg_cron and pg_net in Supabase Dashboard -> Database -> Extensions

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Schedule hourly call to the escalate-overdue Edge Function
-- Replace <PROJECT_REF> and <SERVICE_ROLE_KEY> in your Supabase SQL editor when deploying
select
  cron.schedule(
    'swachtta-hourly-escalation',
    '0 * * * *',
    $$
    select
      net.http_post(
        url := 'https://<PROJECT_REF>.supabase.co/functions/v1/escalate-overdue',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer <SERVICE_ROLE_KEY>'
        ),
        body := '{}'::jsonb
      ) as request_id;
    $$
  );
