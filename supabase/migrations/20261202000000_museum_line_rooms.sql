-- Museum Line online play: one row per game room.
-- Row level security is on with no policies, so browsers cannot read or write this table
-- directly. Only the museum-line Edge Function (service role) touches it.
create table if not exists public.museum_line_rooms (
  code        text primary key,
  version     integer not null default 1,
  room        jsonb   not null,            -- what every player may see
  seats       jsonb   not null,            -- private: one secret token per seat
  updated_at  timestamptz not null default now()
);
create index if not exists museum_line_rooms_updated_at on public.museum_line_rooms (updated_at);
alter table public.museum_line_rooms enable row level security;
revoke all on public.museum_line_rooms from anon, authenticated;
