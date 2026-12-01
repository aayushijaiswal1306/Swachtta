-- Swachtta Triggers & Server Functions

-- 1. Auto-create profile on auth.users signup (always defaults to 'citizen'; officer roles cannot be self-assigned)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, email, phone, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.email,
    new.raw_user_meta_data->>'phone',
    'citizen'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Auto-generate unique SW-#### complaint code on insert
create or replace function public.generate_complaint_code()
returns trigger
language plpgsql
as $$
declare
  next_val bigint;
begin
  if new.code is null or new.code = '' then
    next_val := nextval('complaint_code_seq');
    new.code := 'SW-' || lpad(next_val::text, 4, '0');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_generate_complaint_code on public.complaints;
create trigger trg_generate_complaint_code
  before insert on public.complaints
  for each row execute function public.generate_complaint_code();

-- 3. Notify on complaint insert (submitted)
create or replace function public.notify_on_complaint_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  mo record;
begin
  -- Notify citizen
  insert into public.notifications (user_id, complaint_id, type, message)
  values (
    new.citizen_id,
    new.id,
    'submitted',
    'Complaint ' || new.code || ' ("' || new.title || '") has been submitted and is awaiting Municipal Officer review.'
  );

  -- Notify all municipal officers
  for mo in select id from public.profiles where role = 'municipal_officer' loop
    insert into public.notifications (user_id, complaint_id, type, message)
    values (
      mo.id,
      new.id,
      'submitted',
      'New complaint ' || new.code || ' submitted in ' || new.area || ': "' || new.title || '".'
    );
  end loop;

  return new;
end;
$$;

drop trigger if exists trg_notify_complaint_insert on public.complaints;
create trigger trg_notify_complaint_insert
  after insert on public.complaints
  for each row execute function public.notify_on_complaint_insert();

-- 4. Notify on relevant status changes (approved, assigned, resolved, reopened, closed, rejected)
create or replace function public.notify_on_complaint_status_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.status is distinct from new.status then
    if new.status = 'APPROVED' then
      insert into public.notifications (user_id, complaint_id, type, message)
      values (new.citizen_id, new.id, 'approved', 'Your complaint ' || new.code || ' was approved by the Municipal Officer.');

    elsif new.status = 'REJECTED' then
      insert into public.notifications (user_id, complaint_id, type, message)
      values (new.citizen_id, new.id, 'rejected', 'Your complaint ' || new.code || ' was rejected: ' || coalesce(new.rejection_reason, 'Does not meet municipal criteria.'));

    elsif new.status = 'ASSIGNED' then
      insert into public.notifications (user_id, complaint_id, type, message)
      values (new.citizen_id, new.id, 'assigned', 'Complaint ' || new.code || ' has been assigned to a Field Officer.');
      if new.officer_id is not null then
        insert into public.notifications (user_id, complaint_id, type, message)
        values (new.officer_id, new.id, 'assigned', 'You have been assigned complaint ' || new.code || ' (' || new.priority || ' priority).');
      end if;

    elsif new.status = 'AWAITING_VERIFICATION' then
      insert into public.notifications (user_id, complaint_id, type, message)
      values (new.citizen_id, new.id, 'resolved', 'Complaint ' || new.code || ' has been resolved by the Field Officer. Please verify the fix.');

    elsif new.status = 'REOPENED' then
      insert into public.notifications (user_id, complaint_id, type, message)
      values (new.citizen_id, new.id, 'reopened', 'Complaint ' || new.code || ' was reopened and returned to the Field Officer.');
      if new.officer_id is not null then
        insert into public.notifications (user_id, complaint_id, type, message)
        values (new.officer_id, new.id, 'reopened', 'Complaint ' || new.code || ' was marked "Not Fixed" by the citizen and reopened.');
      end if;

    elsif new.status = 'CLOSED' then
      insert into public.notifications (user_id, complaint_id, type, message)
      values (new.citizen_id, new.id, 'closed', 'Complaint ' || new.code || ' is now CLOSED. Thank you for helping keep the city clean!');
      if new.officer_id is not null then
        insert into public.notifications (user_id, complaint_id, type, message)
        values (new.officer_id, new.id, 'closed', 'Citizen verified and closed complaint ' || new.code || '.');
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_notify_complaint_status on public.complaints;
create trigger trg_notify_complaint_status
  after update on public.complaints
  for each row execute function public.notify_on_complaint_status_change();

-- 5. Elevate priority when community votes cross thresholds
create or replace function public.boost_priority_on_vote()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  total_votes integer;
begin
  select count(*) into total_votes from public.community_votes where complaint_id = new.complaint_id;
  if total_votes >= 25 then
    update public.complaints set priority = 'critical' where id = new.complaint_id and priority <> 'critical';
  elsif total_votes >= 10 then
    update public.complaints set priority = 'high' where id = new.complaint_id and priority in ('low', 'medium');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_boost_priority_on_vote on public.community_votes;
create trigger trg_boost_priority_on_vote
  after insert on public.community_votes
  for each row execute function public.boost_priority_on_vote();
