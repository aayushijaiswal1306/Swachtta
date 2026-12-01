-- Swachtta Row Level Security (RLS) & Storage Policies

-- Helper function to read current user's role safely
create or replace function public.current_user_role()
returns user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- Enable RLS on all tables
alter table public.profiles enable row level security;
alter table public.complaints enable row level security;
alter table public.complaint_images enable row level security;
alter table public.community_votes enable row level security;
alter table public.officer_assignments enable row level security;
alter table public.complaint_updates enable row level security;
alter table public.notifications enable row level security;
alter table public.verification_records enable row level security;
alter table public.complaint_drafts enable row level security;
alter table public.escalation_records enable row level security;

-- PROFILES
create policy "Users can view own profile and officers"
  on public.profiles for select
  using (
    id = auth.uid()
    or public.current_user_role() = 'municipal_officer'
    or role in ('municipal_officer', 'field_officer')
  );

create policy "Users can update own name/phone only (not role)"
  on public.profiles for update
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and role = (select role from public.profiles where id = auth.uid())
  );

-- COMPLAINTS
create policy "Citizens see own and approved public complaints; field officers see assigned; municipal sees all"
  on public.complaints for select
  using (
    public.current_user_role() = 'municipal_officer'
    or (public.current_user_role() = 'field_officer' and officer_id = auth.uid())
    or citizen_id = auth.uid()
    or status in ('APPROVED', 'ASSIGNED', 'IN_PROGRESS', 'AWAITING_VERIFICATION', 'REOPENED', 'CLOSED')
  );

create policy "Citizens can insert their own complaints"
  on public.complaints for insert
  with check (
    citizen_id = auth.uid()
    and status = 'SUBMITTED'
    and officer_id is null
  );

create policy "Municipal officers can update any complaint"
  on public.complaints for update
  using (public.current_user_role() = 'municipal_officer');

create policy "Field officers can update status of their assigned complaints"
  on public.complaints for update
  using (
    public.current_user_role() = 'field_officer'
    and officer_id = auth.uid()
  )
  with check (
    officer_id = auth.uid()
    and status in ('IN_PROGRESS', 'AWAITING_VERIFICATION')
  );

create policy "Citizens can verify (close or reopen) their own awaiting verification complaints"
  on public.complaints for update
  using (
    citizen_id = auth.uid()
    and status = 'AWAITING_VERIFICATION'
  )
  with check (
    citizen_id = auth.uid()
    and status in ('CLOSED', 'REOPENED')
  );

-- COMPLAINT IMAGES
create policy "Complaint images visible if complaint is visible"
  on public.complaint_images for select
  using (
    exists (
      select 1 from public.complaints c
      where c.id = complaint_id
    )
  );

create policy "Citizens upload report images; field officers upload before/after images"
  on public.complaint_images for insert
  with check (
    uploaded_by = auth.uid()
    and (
      (type = 'report' and exists (select 1 from public.complaints c where c.id = complaint_id and c.citizen_id = auth.uid()))
      or (type in ('before', 'after') and exists (select 1 from public.complaints c where c.id = complaint_id and c.officer_id = auth.uid()))
    )
  );

-- COMMUNITY VOTES
create policy "Anyone authenticated can view votes"
  on public.community_votes for select
  using (auth.uid() is not null);

create policy "Citizens can vote once on public complaints"
  on public.community_votes for insert
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.complaints c
      where c.id = complaint_id
        and c.status in ('APPROVED', 'ASSIGNED', 'IN_PROGRESS', 'AWAITING_VERIFICATION', 'REOPENED', 'CLOSED')
    )
  );

-- OFFICER ASSIGNMENTS
create policy "Municipal officers and assigned field officers can view assignments"
  on public.officer_assignments for select
  using (
    public.current_user_role() = 'municipal_officer'
    or field_officer_id = auth.uid()
  );

create policy "Only municipal officers can create assignments"
  on public.officer_assignments for insert
  with check (
    public.current_user_role() = 'municipal_officer'
    and assigned_by = auth.uid()
  );

-- COMPLAINT UPDATES
create policy "Updates visible to municipal, assigned officer, and complaint citizen"
  on public.complaint_updates for select
  using (
    public.current_user_role() = 'municipal_officer'
    or field_officer_id = auth.uid()
    or exists (select 1 from public.complaints c where c.id = complaint_id and c.citizen_id = auth.uid())
  );

create policy "Assigned field officers can insert updates"
  on public.complaint_updates for insert
  with check (
    public.current_user_role() = 'field_officer'
    and field_officer_id = auth.uid()
    and exists (select 1 from public.complaints c where c.id = complaint_id and c.officer_id = auth.uid())
  );

-- NOTIFICATIONS
create policy "Users view and mark read their own notifications"
  on public.notifications for select
  using (user_id = auth.uid());

create policy "Users can mark own notifications read"
  on public.notifications for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- VERIFICATION RECORDS
create policy "Verification records visible to involved parties"
  on public.verification_records for select
  using (
    public.current_user_role() = 'municipal_officer'
    or citizen_id = auth.uid()
    or exists (select 1 from public.complaints c where c.id = complaint_id and c.officer_id = auth.uid())
  );

create policy "Citizens can insert level 2 verification for own complaint"
  on public.verification_records for insert
  with check (
    citizen_id = auth.uid()
    and level = 2
    and exists (select 1 from public.complaints c where c.id = complaint_id and c.citizen_id = auth.uid())
  );

-- COMPLAINT DRAFTS
create policy "Users manage only their own drafts"
  on public.complaint_drafts for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ESCALATION RECORDS
create policy "Officers can view escalations"
  on public.escalation_records for select
  using (
    public.current_user_role() in ('municipal_officer', 'field_officer')
  );

-- STORAGE BUCKET & POLICIES
insert into storage.buckets (id, name, public)
values ('complaint-photos', 'complaint-photos', true)
on conflict (id) do nothing;

create policy "Public read access for complaint photos"
  on storage.objects for select
  using (bucket_id = 'complaint-photos');

create policy "Authenticated users can upload complaint photos"
  on storage.objects for insert
  with check (
    bucket_id = 'complaint-photos'
    and auth.uid() is not null
  );
