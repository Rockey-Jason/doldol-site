-- DORI PLATFORM EXPANSION (20261215063048)
-- Additive schema. Applied to Supabase project scttowfhygcpdirrekqm.
-- Existing users, economy, achievements, titles, inventory and character cosmetics are untouched.

create table public.dori_platform_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null default '돌이 회원',
 avatar_emoji text not null default '🐾',
 theme_key text not null default 'ocean',
 bio text not null default '',
 is_public boolean not null default true,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint dori_platform_profiles_display_name_check check(char_length(btrim(display_name)) between 2 and 24),
 constraint dori_platform_profiles_avatar_check check(avatar_emoji=any(array['🐾','🐶','🌟','🌙','☁️','🌈','🍀','💎','🎨','📚','🎮','🦊']::text[])),
 constraint dori_platform_profiles_theme_check check(theme_key=any(array['ocean','royal','aurora','forest','sunset','mono']::text[])),
 constraint dori_platform_profiles_bio_check check(char_length(bio)<=140)
);
create table public.dori_membership_accounts (
 user_id uuid primary key references auth.users(id) on delete cascade,
 membership_xp bigint not null default 0 check(membership_xp>=0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table public.dori_membership_events (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 source_type text not null check(source_type in('community_post','community_comment')),
 source_id uuid not null,
 xp_awarded integer not null check(xp_awarded between 1 and 3),
 created_at timestamptz not null default now(),
 constraint dori_membership_events_source_unique unique(user_id,source_type,source_id)
);
create table public.dori_community_posts (
 id uuid primary key default gen_random_uuid(),
 author_id uuid not null references auth.users(id) on delete cascade,
 category text not null check(category in('general','questions','information','games','creative','suggestions')),
 title text not null check(char_length(btrim(title)) between 5 and 120),
 body text not null check(char_length(btrim(body)) between 20 and 5000),
 status text not null default 'published' check(status in('published','hidden','removed')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table public.dori_community_comments (
 id uuid primary key default gen_random_uuid(),
 post_id uuid not null references public.dori_community_posts(id) on delete cascade,
 author_id uuid not null references auth.users(id) on delete cascade,
 body text not null check(char_length(btrim(body)) between 2 and 1200),
 status text not null default 'published' check(status in('published','hidden','removed')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table public.dori_community_likes (
 post_id uuid not null references public.dori_community_posts(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(post_id,user_id)
);
create table public.dori_community_bookmarks (
 post_id uuid not null references public.dori_community_posts(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(post_id,user_id)
);
create table public.dori_community_reports (
 id uuid primary key default gen_random_uuid(),
 reporter_id uuid not null references auth.users(id) on delete cascade,
 target_type text not null check(target_type in('post','comment')),
 target_id uuid not null,
 reason text not null check(reason in('spam','harassment','personal_information','unsafe_link','other')),
 details text not null default '' check(char_length(details)<=1000),
 status text not null default 'pending' check(status in('pending','reviewing','resolved','dismissed')),
 reviewed_by uuid references auth.users(id) on delete set null,
 reviewed_at timestamptz,
 created_at timestamptz not null default now(),
 constraint dori_community_reports_once unique(reporter_id,target_type,target_id)
);
create table public.dori_community_moderation_logs (
 id bigint generated always as identity primary key,
 actor_id uuid references auth.users(id) on delete set null,
 target_type text not null check(target_type in('post','comment','report')),
 target_id uuid not null,
 action text not null,
 old_status text,
 new_status text,
 created_at timestamptz not null default now()
);
create table public.dori_feedback_replies (
 id uuid primary key default gen_random_uuid(),
 feedback_id uuid not null references public.dori_feedback(id) on delete cascade,
 author_id uuid not null references auth.users(id) on delete cascade,
 is_admin boolean not null default false,
 message text not null check(char_length(btrim(message)) between 1 and 4000),
 created_at timestamptz not null default now()
);
create index dori_community_posts_feed_idx on public.dori_community_posts(status,created_at desc);
create index dori_community_posts_author_idx on public.dori_community_posts(author_id,created_at desc);
create index dori_community_comments_post_idx on public.dori_community_comments(post_id,created_at asc);
create index dori_community_comments_author_idx on public.dori_community_comments(author_id,created_at desc);
create index dori_community_reports_queue_idx on public.dori_community_reports(status,created_at desc);
create index dori_feedback_replies_ticket_idx on public.dori_feedback_replies(feedback_id,created_at asc);
create index dori_membership_events_user_date_idx on public.dori_membership_events(user_id,created_at desc);

alter table public.dori_platform_profiles enable row level security;
alter table public.dori_membership_accounts enable row level security;
alter table public.dori_membership_events enable row level security;
alter table public.dori_community_posts enable row level security;
alter table public.dori_community_comments enable row level security;
alter table public.dori_community_likes enable row level security;
alter table public.dori_community_bookmarks enable row level security;
alter table public.dori_community_reports enable row level security;
alter table public.dori_community_moderation_logs enable row level security;
alter table public.dori_feedback_replies enable row level security;

grant select,insert,update on public.dori_platform_profiles to authenticated;
grant select,insert on public.dori_membership_accounts to authenticated;
grant select on public.dori_membership_events to authenticated;
grant select,insert,update,delete on public.dori_community_posts to authenticated;
grant select,insert,update,delete on public.dori_community_comments to authenticated;
grant select,insert,delete on public.dori_community_likes to authenticated;
grant select,insert,delete on public.dori_community_bookmarks to authenticated;
grant select,insert on public.dori_community_reports to authenticated;
grant select on public.dori_community_moderation_logs to authenticated;
grant select,insert on public.dori_feedback_replies to authenticated;

create policy dori_platform_profiles_read_visible on public.dori_platform_profiles for select to authenticated using(is_public or user_id=(select auth.uid()));
create policy dori_platform_profiles_insert_own on public.dori_platform_profiles for insert to authenticated with check(user_id=(select auth.uid()));
create policy dori_platform_profiles_update_own on public.dori_platform_profiles for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy dori_membership_accounts_read_own on public.dori_membership_accounts for select to authenticated using(user_id=(select auth.uid()));
create policy dori_membership_accounts_create_zeroed on public.dori_membership_accounts for insert to authenticated with check(user_id=(select auth.uid()) and membership_xp=0);
create policy dori_membership_events_read_own on public.dori_membership_events for select to authenticated using(user_id=(select auth.uid()));
create policy dori_community_posts_read_published on public.dori_community_posts for select to authenticated using(status='published' or author_id=(select auth.uid()) or (select public.admin_is_authorized()));
create policy dori_community_posts_insert_own on public.dori_community_posts for insert to authenticated with check(author_id=(select auth.uid()) and status='published');
create policy dori_community_posts_update_own on public.dori_community_posts for update to authenticated using(author_id=(select auth.uid()) and status='published') with check(author_id=(select auth.uid()) and status='published');
create policy dori_community_posts_admin_update on public.dori_community_posts for update to authenticated using((select public.admin_is_authorized())) with check((select public.admin_is_authorized()));
create policy dori_community_posts_delete_own on public.dori_community_posts for delete to authenticated using(author_id=(select auth.uid()) or (select public.admin_is_authorized()));
create policy dori_community_comments_read_visible on public.dori_community_comments for select to authenticated using(author_id=(select auth.uid()) or (select public.admin_is_authorized()) or (status='published' and exists(select 1 from public.dori_community_posts p where p.id=post_id and p.status='published')));
create policy dori_community_comments_insert_own on public.dori_community_comments for insert to authenticated with check(author_id=(select auth.uid()) and status='published' and exists(select 1 from public.dori_community_posts p where p.id=post_id and p.status='published'));
create policy dori_community_comments_update_own on public.dori_community_comments for update to authenticated using(author_id=(select auth.uid()) and status='published') with check(author_id=(select auth.uid()) and status='published');
create policy dori_community_comments_admin_update on public.dori_community_comments for update to authenticated using((select public.admin_is_authorized())) with check((select public.admin_is_authorized()));
create policy dori_community_comments_delete_own on public.dori_community_comments for delete to authenticated using(author_id=(select auth.uid()) or (select public.admin_is_authorized()));
create policy dori_community_likes_read_authenticated on public.dori_community_likes for select to authenticated using(true);
create policy dori_community_likes_insert_own on public.dori_community_likes for insert to authenticated with check(user_id=(select auth.uid()));
create policy dori_community_likes_delete_own on public.dori_community_likes for delete to authenticated using(user_id=(select auth.uid()));
create policy dori_community_bookmarks_read_own on public.dori_community_bookmarks for select to authenticated using(user_id=(select auth.uid()));
create policy dori_community_bookmarks_insert_own on public.dori_community_bookmarks for insert to authenticated with check(user_id=(select auth.uid()));
create policy dori_community_bookmarks_delete_own on public.dori_community_bookmarks for delete to authenticated using(user_id=(select auth.uid()));
create policy dori_community_reports_insert_own on public.dori_community_reports for insert to authenticated with check(reporter_id=(select auth.uid()) and not((target_type='post' and not exists(select 1 from public.dori_community_posts p where p.id=target_id)) or (target_type='comment' and not exists(select 1 from public.dori_community_comments c where c.id=target_id))));
create policy dori_community_reports_admin_read on public.dori_community_reports for select to authenticated using((select public.admin_is_authorized()));
create policy dori_community_reports_admin_update on public.dori_community_reports for update to authenticated using((select public.admin_is_authorized())) with check((select public.admin_is_authorized()));
create policy dori_community_moderation_logs_admin_read on public.dori_community_moderation_logs for select to authenticated using((select public.admin_is_authorized()));
create policy dori_feedback_replies_read_ticket_owner_or_admin on public.dori_feedback_replies for select to authenticated using((select public.admin_is_authorized()) or exists(select 1 from public.dori_feedback f where f.id=feedback_id and f.user_id=(select auth.uid())));
create policy dori_feedback_replies_insert_owner_or_verified_admin on public.dori_feedback_replies for insert to authenticated with check(author_id=(select auth.uid()) and ((is_admin=false and exists(select 1 from public.dori_feedback f where f.id=feedback_id and f.user_id=(select auth.uid()) and f.status not in('resolved','declined'))) or (is_admin=true and (select public.admin_is_authorized()))));

create or replace function public.dori_platform_touch_updated_at() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at:=pg_catalog.now();return new;end;$$;
create trigger dori_platform_profiles_touch_updated_at before update on public.dori_platform_profiles for each row execute function public.dori_platform_touch_updated_at();
create trigger dori_community_posts_touch_updated_at before update on public.dori_community_posts for each row execute function public.dori_platform_touch_updated_at();
create trigger dori_community_comments_touch_updated_at before update on public.dori_community_comments for each row execute function public.dori_platform_touch_updated_at();

create or replace function public.dori_community_enforce_rate_limit() returns trigger language plpgsql security definer set search_path='' as $$
declare v_count integer;
begin
 if new.author_id is distinct from auth.uid() then raise exception '작성자 계정을 확인할 수 없습니다.' using errcode='42501';end if;
 if tg_table_name='dori_community_posts' then
  select pg_catalog.count(*) into v_count from public.dori_community_posts p where p.author_id=new.author_id and p.created_at>pg_catalog.now()-interval '24 hours';
  if v_count>=6 then raise exception '게시글은 24시간에 최대 6개까지 작성할 수 있습니다.' using errcode='P0001';end if;
 else
  select pg_catalog.count(*) into v_count from public.dori_community_comments c where c.author_id=new.author_id and c.created_at>pg_catalog.now()-interval '24 hours';
  if v_count>=25 then raise exception '댓글은 24시간에 최대 25개까지 작성할 수 있습니다.' using errcode='P0001';end if;
 end if;return new;
end;$$;
create trigger dori_community_posts_rate_limit before insert on public.dori_community_posts for each row execute function public.dori_community_enforce_rate_limit();
create trigger dori_community_comments_rate_limit before insert on public.dori_community_comments for each row execute function public.dori_community_enforce_rate_limit();

create or replace function public.dori_award_membership_activity() returns trigger language plpgsql security definer set search_path='' as $$
declare v_type text;v_base integer;v_daily integer;v_award integer;v_day_start timestamptz;
begin
 if new.author_id is null then return new;end if;
 if tg_table_name='dori_community_posts' then v_type:='community_post';v_base:=3;else v_type:='community_comment';v_base:=1;end if;
 insert into public.dori_membership_accounts(user_id) values(new.author_id) on conflict(user_id) do nothing;
 perform 1 from public.dori_membership_accounts a where a.user_id=new.author_id for update;
 v_day_start:=pg_catalog.date_trunc('day',pg_catalog.timezone('Asia/Seoul',pg_catalog.now())) at time zone 'Asia/Seoul';
 select coalesce(pg_catalog.sum(e.xp_awarded),0)::integer into v_daily from public.dori_membership_events e where e.user_id=new.author_id and e.created_at>=v_day_start;
 v_award:=pg_catalog.least(v_base,pg_catalog.greatest(0,10-v_daily));if v_award<=0 then return new;end if;
 insert into public.dori_membership_events(user_id,source_type,source_id,xp_awarded) values(new.author_id,v_type,new.id,v_award) on conflict(user_id,source_type,source_id) do nothing;
 if found then update public.dori_membership_accounts set membership_xp=membership_xp+v_award,updated_at=pg_catalog.now() where user_id=new.author_id;end if;
 return new;
end;$$;
create trigger dori_community_posts_membership_award after insert on public.dori_community_posts for each row execute function public.dori_award_membership_activity();
create trigger dori_community_comments_membership_award after insert on public.dori_community_comments for each row execute function public.dori_award_membership_activity();

create or replace function public.dori_log_community_moderation() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.status is distinct from new.status and public.admin_is_authorized() then
  insert into public.dori_community_moderation_logs(actor_id,target_type,target_id,action,old_status,new_status) values(auth.uid(),case when tg_table_name='dori_community_posts' then 'post' else 'comment' end,new.id,'status_changed',old.status,new.status);
 end if;return new;
end;$$;
create trigger dori_community_posts_moderation_log after update of status on public.dori_community_posts for each row execute function public.dori_log_community_moderation();
create trigger dori_community_comments_moderation_log after update of status on public.dori_community_comments for each row execute function public.dori_log_community_moderation();

create or replace function public.dori_notify_support_reply() returns trigger language plpgsql security definer set search_path='' as $$
declare v_owner uuid;
begin
 if new.is_admin is not true then return new;end if;
 select f.user_id into v_owner from public.dori_feedback f where f.id=new.feedback_id;
 if v_owner is null or v_owner=new.author_id then return new;end if;
 insert into public.dori_notifications(user_id,category,title,body,target_url,metadata) values(v_owner,'system','고객센터 답변이 도착했어요',pg_catalog.left(new.message,600),'./dori-platform.html',pg_catalog.jsonb_build_object('ticket_id',new.feedback_id));
 return new;
end;$$;
create trigger dori_feedback_replies_notify_owner after insert on public.dori_feedback_replies for each row execute function public.dori_notify_support_reply();

revoke all on function public.dori_platform_touch_updated_at() from public,anon,authenticated;
revoke all on function public.dori_community_enforce_rate_limit() from public,anon,authenticated;
revoke all on function public.dori_award_membership_activity() from public,anon,authenticated;
revoke all on function public.dori_log_community_moderation() from public,anon,authenticated;
revoke all on function public.dori_notify_support_reply() from public,anon,authenticated;
comment on table public.dori_platform_profiles is 'Dori public-facing profile customization, separate from existing character customization and profile frames.';
comment on table public.dori_membership_accounts is 'Free activity-based Dori membership progression; independent from user_level and economy balances.';
comment on table public.dori_community_posts is 'Text-only Dori community posts with server-enforced rate limits and moderation.';
comment on table public.dori_feedback_replies is 'Private threaded replies for existing Dori feedback tickets.';