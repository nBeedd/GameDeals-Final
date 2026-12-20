
create table public.gamedeals_wishlist (
  visitor_id uuid not null,
  game_id integer not null check (game_id > 0),
  title text not null check (length(title) between 1 and 300),
  price_at_save numeric(10, 2) check (price_at_save >= 0),
  saved_at timestamptz not null default now(),
  --prevents game from being saved time
  primary key (visitor_id, game_id)
);

alter table public.gamedeals_wishlist enable row level security;

-- Express sends the browser's random list ID as a header on each request.
-- Without a matching ID, the Data API cannot read or change these rows.
create policy "Only the current wishlist"
on public.gamedeals_wishlist for all to anon
using (visitor_id::text = (select current_setting('request.headers', true)::json ->> 'x-wishlist-id'))
with check (visitor_id::text = (select current_setting('request.headers', true)::json ->> 'x-wishlist-id'));

grant select, insert, delete on public.gamedeals_wishlist to anon;
