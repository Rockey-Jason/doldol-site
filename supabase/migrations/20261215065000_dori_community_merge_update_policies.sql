-- Combine author and verified-admin update rules to avoid duplicate permissive RLS evaluation.

drop policy if exists dori_community_posts_update_own on public.dori_community_posts;
drop policy if exists dori_community_posts_admin_update on public.dori_community_posts;
create policy dori_community_posts_update_owner_or_admin
on public.dori_community_posts
for update to authenticated
using (
  (author_id=(select auth.uid()) and status='published')
  or (select public.admin_is_authorized())
)
with check (
  (author_id=(select auth.uid()) and status='published')
  or (select public.admin_is_authorized())
);

drop policy if exists dori_community_comments_update_own on public.dori_community_comments;
drop policy if exists dori_community_comments_admin_update on public.dori_community_comments;
create policy dori_community_comments_update_owner_or_admin
on public.dori_community_comments
for update to authenticated
using (
  (author_id=(select auth.uid()) and status='published')
  or (select public.admin_is_authorized())
)
with check (
  (author_id=(select auth.uid()) and status='published')
  or (select public.admin_is_authorized())
);
