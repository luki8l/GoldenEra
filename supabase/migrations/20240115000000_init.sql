-- ENABLE EXTENSIONS
create extension if not exists "uuid-ossp";

-- PROFILES (Public user data)
create table profiles (
  id uuid references auth.users not null primary key,
  username text unique,
  avatar_url text,
  updated_at timestamp with time zone
);

-- GYMS (User defined gym profiles)
create table gyms (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  name text not null, -- e.g., "McFit Berlin", "Home Gym"
  location text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- EXERCISES (User defined library)
create table exercises (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  name text not null, -- e.g., "Chest Press"
  muscle_group text, -- e.g., "Chest", "Legs"
  notes text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- WORKOUTS (Templates or History headers)
create table workouts (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  gym_id uuid references gyms, -- The gym where this workout happened/is happening
  name text, -- e.g., "Push Day"
  started_at timestamp with time zone default timezone('utc'::text, now()) not null,
  ended_at timestamp with time zone,
  status text default 'active' check (status in ('active', 'completed', 'discarded'))
);

-- LOBBIES (For Co-op Mode)
create table lobbies (
  id uuid default uuid_generate_v4() primary key,
  code text unique not null, -- e.g. "XY92"
  host_id uuid references auth.users not null,
  active_workout_id uuid references workouts, -- The shared plan (optional design choice, or just sync state)
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  is_active boolean default true
);

-- WORKOUT_SETS (The core log data)
create table workout_sets (
  id uuid default uuid_generate_v4() primary key,
  workout_id uuid references workouts on delete cascade not null,
  user_id uuid references auth.users not null, -- Who actually did the set (important for co-op)
  exercise_id uuid references exercises not null,
  gym_id uuid references gyms, -- Denormalized for easier history lookups per gym
  
  set_number integer not null,
  weight numeric, -- kg/lbs
  reps integer,
  rpe numeric check (rpe >= 1 and rpe <= 10),
  
  note text, -- "Seat height: 4"
  completed_at timestamp with time zone, -- If null, not done yet
  
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- RLS POLICIES (Basic examples)
alter table profiles enable row level security;
alter table gyms enable row level security;
alter table exercises enable row level security;
alter table workouts enable row level security;
alter table lobbies enable row level security;
alter table workout_sets enable row level security;

-- Example: Users can read/write their own data
create policy "Users can see own gyms" on gyms for select using (auth.uid() = user_id);
create policy "Users can insert own gyms" on gyms for insert with check (auth.uid() = user_id);
-- (Add similar policies for others)
