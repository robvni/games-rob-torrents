begin;
alter table public.torrents add column if not exists wallpaper_url text;
grant select (wallpaper_url) on public.torrents to anon;
commit;
