-- LOBBY MEMBERS & RLS
-- Run in Supabase SQL Editor

create table lobby_members (
  id uuid default uuid_generate_v4() primary key,
  lobby_id uuid references lobbies on delete cascade not null,
  user_id uuid references auth.users not null,
  joined_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(lobby_id, user_id)
);

alter table lobby_members enable row level security;

-- POLICIES

-- Lobbies: Everyone can create. Everyone can read (to join by ID found via code).
create policy "Anyone can insert lobby" on lobbies for insert with check (auth.uid() = host_id);
create policy "Anyone can read lobbies" on lobbies for select using (true); -- Public read needed to lookup by code? Or specific function? Public read is easier for prototype.
create policy "Host can update lobby" on lobbies for update using (auth.uid() = host_id);

-- Lobby Members
create policy "Members can see other members" on lobby_members for select using (
  exists (
    select 1 from lobby_members lm 
    where lm.lobby_id = lobby_members.lobby_id 
    and lm.user_id = auth.uid()
  )
  or
  exists (
      select 1 from lobbies l
      where l.id = lobby_members.lobby_id
      and l.host_id = auth.uid()
  )
);
create policy "Users can join (insert themselves)" on lobby_members for insert with check (auth.uid() = user_id);
create policy "Users can leave (delete themselves)" on lobby_members for delete using (auth.uid() = user_id);
