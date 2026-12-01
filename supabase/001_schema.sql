-- Swachtta Database Schema
-- Extensions
create extension if not exists "pgcrypto";

-- Enums
create type user_role as enum ('citizen', 'municipal_officer', 'field_officer');
create type complaint_status as enum (
  'SUBMITTED',
  'UNDER_REVIEW',
  'APPROVED',
  'REJECTED',
  'ASSIGNED',
  'IN_PROGRESS',
  'AWAITING_VERIFICATION',
  'REOPENED',
  'CLOSED'
);
create type complaint_priority as enum ('low', 'medium', 'high', 'critical');
create type image_type as enum ('report', 'before', 'after');
create type verification_result as enum ('fixed', 'not_fixed');

-- Sequence for SW-#### complaint codes
create sequence if not exists complaint_code_seq start with 1001 increment by 1;

-- 1. profiles
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  name text not null,
  email text not null unique,
  phone text,
  role user_role not null default 'citizen'
);

-- 2. complaints
create table if not exists public.complaints (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  code text unique not null,
  title text not null,
  description text not null,
  category text not null,
  status complaint_status not null default 'SUBMITTED',
  priority complaint_priority not null default 'medium',
  lat double precision not null,
  lng double precision not null,
  address text not null,
  area text not null default 'Central Ward',
  citizen_id uuid not null references public.profiles(id) on delete cascade,
  officer_id uuid references public.profiles(id) on delete set null,
  deadline timestamptz,
  closed_at timestamptz,
  local_uuid uuid unique,
  rejection_reason text
);

create index if not exists idx_complaints_status on public.complaints(status);
create index if not exists idx_complaints_citizen on public.complaints(citizen_id);
create index if not exists idx_complaints_officer on public.complaints(officer_id);
create index if not exists idx_complaints_category on public.complaints(category);
create index if not exists idx_complaints_area on public.complaints(area);
create index if not exists idx_complaints_deadline on public.complaints(deadline) where closed_at is null;

-- 3. complaint_images
create table if not exists public.complaint_images (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  url text not null,
  type image_type not null,
  uploaded_by uuid not null references public.profiles(id) on delete cascade
);

create index if not exists idx_complaint_images_complaint on public.complaint_images(complaint_id);

-- 4. community_votes
create table if not exists public.community_votes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  unique (complaint_id, user_id)
);

create index if not exists idx_community_votes_complaint on public.community_votes(complaint_id);

-- 5. officer_assignments
create table if not exists public.officer_assignments (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  field_officer_id uuid not null references public.profiles(id) on delete cascade,
  assigned_by uuid not null references public.profiles(id) on delete cascade,
  priority complaint_priority not null default 'medium',
  deadline timestamptz not null
);

create index if not exists idx_officer_assignments_complaint on public.officer_assignments(complaint_id);
create index if not exists idx_officer_assignments_officer on public.officer_assignments(field_officer_id);

-- 6. complaint_updates
create table if not exists public.complaint_updates (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  field_officer_id uuid not null references public.profiles(id) on delete cascade,
  status complaint_status not null,
  note text not null
);

create index if not exists idx_complaint_updates_complaint on public.complaint_updates(complaint_id);

-- 7. notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  complaint_id uuid references public.complaints(id) on delete cascade,
  type text not null,
  message text not null,
  is_read boolean not null default false
);

create index if not exists idx_notifications_user_unread on public.notifications(user_id, is_read);

-- 8. verification_records
create table if not exists public.verification_records (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  citizen_id uuid not null references public.profiles(id) on delete cascade,
  level smallint not null check (level in (1, 2)),
  result verification_result not null
);

create index if not exists idx_verification_records_complaint on public.verification_records(complaint_id);

-- 9. complaint_drafts
create table if not exists public.complaint_drafts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  payload jsonb not null,
  sync_status text not null default 'pending_sync' check (sync_status in ('pending_sync', 'synced', 'failed')),
  local_uuid uuid not null,
  unique (user_id, local_uuid)
);

-- 10. escalation_records
create table if not exists public.escalation_records (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  escalated_at timestamptz not null default now(),
  reason text not null,
  escalated_to uuid references public.profiles(id) on delete set null
);

create index if not exists idx_escalation_records_complaint on public.escalation_records(complaint_id);
