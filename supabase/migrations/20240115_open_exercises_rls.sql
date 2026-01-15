-- RELAX EXERCISES RLS FOR CO-OP
-- Guest needs to read Host's exercise names to display them

begin;

drop policy if exists "Users can see own exercises" on exercises;
create policy "Authenticated can see all exercises" on exercises for select to authenticated using (true);

-- Insert/Update/Delete still restricted to owner for safety
drop policy if exists "Users can insert own exercises" on exercises;
create policy "Users can insert own exercises" on exercises for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update own exercises" on exercises;
create policy "Users can update own exercises" on exercises for update using (auth.uid() = user_id);

drop policy if exists "Users can delete own exercises" on exercises;
create policy "Users can delete own exercises" on exercises for delete using (auth.uid() = user_id);

commit;
