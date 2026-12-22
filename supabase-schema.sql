
-- NEXORA Supabase schema. Run in Supabase SQL Editor.
create extension if not exists pgcrypto;
create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 email text,
 display_name text,
 avatar_url text,
 role text not null default 'user' check (role in ('user','admin')),
 created_at timestamptz not null default now()
);
create table if not exists public.user_settings (
 user_id uuid primary key references auth.users(id) on delete cascade,
 theme text not null default 'dark' check(theme in ('dark','light','system')),
 accent_color text not null default 'purple',
 language text not null default 'id',
 notify_resources boolean not null default true,
 notify_updates boolean not null default true,
 notify_announcements boolean not null default true,
 updated_at timestamptz not null default now()
);
create table if not exists public.resources (
 id text primary key,
 title text not null,
 description text default '',
 category text default 'General',
 icon text default '◇',
 access_level text not null default 'public' check(access_level in ('public','account_required','restricted')),
 allowed_roles text[] not null default array['admin']::text[],
 source_url text,
 version text,
 updated_at timestamptz not null default now(),
 is_active boolean not null default true
);
create table if not exists public.favorites (
 user_id uuid not null references auth.users(id) on delete cascade,
 resource_id text not null references public.resources(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(user_id,resource_id)
);
create table if not exists public.activity_history (
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 resource_id text references public.resources(id) on delete set null,
 action text not null default 'opened',
 created_at timestamptz not null default now()
);
create index if not exists activity_user_created_idx on public.activity_history(user_id,created_at desc);


-- Access decision runs on the server. Unauthorized clients receive no protected resource URL.
create or replace function public.check_resource_access(resource_id text)
returns jsonb
language plpgsql
stable
security definer
set search_path=public
as $$
declare r public.resources%rowtype; current_role text;
begin
 select * into r from public.resources where id=resource_id and is_active=true;
 if not found then return jsonb_build_object('allowed',false,'reason','unavailable'); end if;
 if r.access_level='public' then
   return jsonb_build_object('allowed',true,'resource',jsonb_build_object('id',r.id,'title',r.title,'description',r.description,'category',r.category,'icon',r.icon,'access_level',r.access_level,'source_url',r.source_url,'version',r.version,'updated_at',r.updated_at));
 end if;
 if auth.uid() is null then return jsonb_build_object('allowed',false,'reason','login'); end if;
 if r.access_level='account_required' then
   return jsonb_build_object('allowed',true,'resource',jsonb_build_object('id',r.id,'title',r.title,'description',r.description,'category',r.category,'icon',r.icon,'access_level',r.access_level,'source_url',r.source_url,'version',r.version,'updated_at',r.updated_at));
 end if;
 select role into current_role from public.profiles where id=auth.uid();
 if current_role is not null and current_role=any(r.allowed_roles) then
   return jsonb_build_object('allowed',true,'resource',jsonb_build_object('id',r.id,'title',r.title,'description',r.description,'category',r.category,'icon',r.icon,'access_level',r.access_level,'source_url',r.source_url,'version',r.version,'updated_at',r.updated_at));
 end if;
 return jsonb_build_object('allowed',false,'reason','restricted');
end; $$;
revoke all on function public.check_resource_access(text) from public;
grant execute on function public.check_resource_access(text) to anon, authenticated;

-- Create profile + default settings automatically on signup.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 insert into public.profiles(id,email,display_name)
 values(new.id,new.email,coalesce(new.raw_user_meta_data->>'display_name',split_part(new.email,'@',1)));
 insert into public.user_settings(user_id) values(new.id);
 return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.resources enable row level security;
alter table public.favorites enable row level security;
alter table public.activity_history enable row level security;

-- A user can read/update only their own profile. Admin role must be granted manually by project owner.
create policy "profile read self" on public.profiles for select to authenticated using(id=auth.uid());
create policy "profile update self" on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid() and role='user');
create policy "settings self all" on public.user_settings for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy "resources public read" on public.resources for select to anon,authenticated using(is_active=true and access_level='public');
create policy "resources logged in read" on public.resources for select to authenticated using(is_active=true and access_level in ('public','account_required'));
create policy "resources restricted read" on public.resources for select to authenticated using(is_active=true and access_level='restricted' and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role=any(resources.allowed_roles)));
create policy "resources admin manage" on public.resources for all to authenticated using(exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin')) with check(exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));
create policy "favorites own" on public.favorites for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy "activity own" on public.activity_history for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());

grant select on public.resources to anon,authenticated;
grant all on public.profiles,public.user_settings,public.favorites,public.activity_history to authenticated;
grant all on public.resources to authenticated;
grant usage,select on sequence public.activity_history_id_seq to authenticated;

insert into public.resources(id,title,description,category,icon,access_level,source_url,version) values
('1','Hyper Island','Konsep aplikasi bergaya Dynamic Island untuk notifikasi dan aktivitas Android.','Customization','🏝️','account_required',null,'Initial listing'),
('2','Aplikasi Android Pilihan','Kumpulan aplikasi Android untuk produktivitas dan kustomisasi.','Aplikasi','📲','public',null,'Initial listing'),
('3','Panduan Customization HP','Panduan mengubah tampilan ponsel.','Tutorial','🎨','public',null,'Initial listing'),
('4','Tools Produktivitas','Tools untuk aktivitas digital.','Aplikasi','⚡','public',null,'Initial listing'),
('5','Tips Android','Tips dan penjelasan fitur Android.','Tutorial','🤖','public',null,'Initial listing'),
('6','Minecraft Resources','Tips, panduan, dan resource Minecraft.','Game','⛏️','public',null,'Initial listing')
on conflict(id) do nothing;

-- After confirming your own account UUID, grant admin manually:
-- update public.profiles set role='admin' where id='YOUR_AUTH_USER_UUID';
