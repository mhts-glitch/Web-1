-- 0009 — "Spin for an extra %" reward wheel for WhatsApp subscribers.
-- Safe to run more than once.

alter table profiles add column if not exists spin_percent numeric(5, 2);
alter table profiles add column if not exists spin_at timestamptz;
alter table profiles add column if not exists spin_expires_at timestamptz;
alter table profiles add column if not exists spin_used_at timestamptz;

-- Spin results are written by the server only. Extend the privilege guard so a
-- signed-in customer cannot give themselves a bonus through the REST API.
create or replace function protect_profile_privileges()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  actor_role user_role;
begin
  if auth.uid() is null then
    return new; -- service role / SQL editor
  end if;
  select role into actor_role from profiles where id = auth.uid();
  if new.role is distinct from old.role and coalesce(actor_role::text, '') <> 'admin' then
    raise exception 'Only an administrator can change roles';
  end if;
  if (new.blocked is distinct from old.blocked or new.blocked_reason is distinct from old.blocked_reason)
     and coalesce(actor_role::text, '') <> 'admin' then
    raise exception 'Only an administrator can block or unblock accounts';
  end if;
  if (new.spin_percent is distinct from old.spin_percent
      or new.spin_at is distinct from old.spin_at
      or new.spin_expires_at is distinct from old.spin_expires_at
      or new.spin_used_at is distinct from old.spin_used_at)
     and coalesce(actor_role::text, '') <> 'admin' then
    raise exception 'Spin rewards can only be set by the store';
  end if;
  return new;
end;
$$;

-- Wheel settings, editable from Admin → Offers & discounts.
insert into store_settings (key, value)
values ('spin_wheel', '{"enabled": true, "segments": [2, 3, 4, 5], "validDays": 7}'::jsonb)
on conflict (key) do nothing;
