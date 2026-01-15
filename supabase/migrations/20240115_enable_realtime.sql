-- ENABLE REALTIME REPLICATION
-- This is strictly required for the client subscriptions to work!

begin;
  -- Remove if already exists to avoid errors, or just add
  -- The default publication is 'supabase_realtime'
  
  -- Add tables to publication
  alter publication supabase_realtime add table lobbies;
  alter publication supabase_realtime add table lobby_members;
  alter publication supabase_realtime add table workout_sets;
  alter publication supabase_realtime add table workouts; -- Maybe needed if we listen to workouts?

commit;
