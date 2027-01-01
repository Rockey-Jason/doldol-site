begin;

-- Store login IDs canonically so lookup is consistent regardless of letter case.
update public.users
set login_id = pg_catalog.lower(pg_catalog.btrim(login_id))
where login_id is not null
  and login_id is distinct from pg_catalog.lower(pg_catalog.btrim(login_id));

-- Enforce case-insensitive uniqueness for all future signups and profile writes.
create unique index if not exists users_login_id_casefold_key
  on public.users (pg_catalog.lower(pg_catalog.btrim(login_id)))
  where login_id is not null and pg_catalog.btrim(login_id) <> '';

-- A duplicate login ID must reject Auth signup instead of silently creating
-- a profile with NULL login_id (which leaves the account unable to use ID login).
create or replace function public.ensure_dori_site_user_profile(p_auth_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_meta jsonb;
  v_email text;
  v_name text;
  v_login_id text;
begin
  if p_auth_user_id is null then
    return;
  end if;

  select a.raw_user_meta_data, a.email
    into v_meta, v_email
  from auth.users a
  where a.id = p_auth_user_id;

  if not found then
    return;
  end if;

  if exists (
    select 1 from public.users u
    where u.user_id = p_auth_user_id::text
  ) then
    return;
  end if;

  v_name := coalesce(
    nullif(pg_catalog.btrim(coalesce(v_meta->>'name','')), ''),
    nullif(pg_catalog.split_part(coalesce(v_email,''),'@',1), ''),
    '돌이 사용자'
  );
  v_login_id := nullif(
    pg_catalog.lower(pg_catalog.btrim(coalesce(v_meta->>'login_id',''))),
    ''
  );

  if v_email is not null and pg_catalog.length(v_email) < 10 then
    v_email := null;
  end if;

  insert into public.users(
    user_id, name, email, login_id, user_level, doldolcoin, exp, exp_level
  )
  values (
    p_auth_user_id::text, v_name, v_email, v_login_id, 1, 0, 0, 1
  )
  on conflict (user_id) do nothing;
end;
$function$;

commit;
