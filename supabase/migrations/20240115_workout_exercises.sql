-- WORKOUT EXERCISES (For Syncing the List)

create table workout_exercises (
  id uuid default uuid_generate_v4() primary key,
  workout_id uuid references workouts on delete cascade not null,
  exercise_id uuid references exercises not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(workout_id, exercise_id)
);

alter table workout_exercises enable row level security;
alter publication supabase_realtime add table workout_exercises;

-- POLICIES (Open for Co-op)
create policy "Authenticated can see all workout_exercises" on workout_exercises for select to authenticated using (true);
create policy "Authenticated can insert workout_exercises" on workout_exercises for insert with check (true);
-- Simple delete for now
create policy "Authenticated can delete workout_exercises" on workout_exercises for delete using (true);
