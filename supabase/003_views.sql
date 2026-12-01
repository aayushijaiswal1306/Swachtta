-- Swachtta Analytical SQL Views

-- 1. Area-wise complaint totals
create or replace view public.v_area_complaint_totals as
select
  area,
  count(*)::int as total_complaints,
  count(*) filter (where status = 'CLOSED')::int as closed_complaints,
  count(*) filter (where status <> 'CLOSED' and status <> 'REJECTED')::int as active_complaints,
  count(*) filter (where deadline is not null and deadline < now() and status not in ('CLOSED', 'REJECTED', 'AWAITING_VERIFICATION'))::int as overdue_complaints
from public.complaints
group by area
order by total_complaints desc;

-- 2. Category-wise complaint totals
create or replace view public.v_category_complaint_totals as
select
  category,
  count(*)::int as total_complaints,
  count(*) filter (where status = 'CLOSED')::int as closed_complaints,
  round(avg(extract(epoch from (coalesce(closed_at, now()) - created_at)) / 3600)::numeric, 1) as avg_hours
from public.complaints
group by category
order by total_complaints desc;

-- 3. Monthly complaint totals
create or replace view public.v_monthly_complaint_totals as
select
  to_char(date_trunc('month', created_at), 'YYYY-MM') as month,
  count(*)::int as submitted,
  count(*) filter (where status = 'CLOSED')::int as resolved,
  count(*) filter (where status = 'REOPENED')::int as reopened
from public.complaints
group by date_trunc('month', created_at)
order by month asc;

-- 4. Status tallies
create or replace view public.v_status_tallies as
select
  status,
  count(*)::int as count
from public.complaints
group by status;

-- 5. Recurring problems grouped by location (~100m grid) and category
create or replace view public.v_recurring_problems as
select
  round(lat::numeric, 3) as grid_lat,
  round(lng::numeric, 3) as grid_lng,
  area,
  category,
  count(*)::int as occurrence_count,
  max(created_at) as last_reported_at,
  array_agg(code order by created_at desc) as complaint_codes
from public.complaints
group by round(lat::numeric, 3), round(lng::numeric, 3), area, category
having count(*) >= 2
order by occurrence_count desc, last_reported_at desc;
