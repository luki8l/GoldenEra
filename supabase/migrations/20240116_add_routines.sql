-- Create routines table
create table public.routines (
    id uuid not null default gen_random_uuid(),
    user_id uuid not null default auth.uid(),
    name text not null,
    notes text null,
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone not null default now(),
    constraint routines_pkey primary key (id),
    constraint routines_user_id_fkey foreign key (user_id) references auth.users (id) on delete cascade
);

-- Create routine_exercises join table
create table public.routine_exercises (
    id uuid not null default gen_random_uuid(),
    routine_id uuid not null,
    exercise_id uuid not null,
    "order" integer not null default 0,
    sets jsonb not null default '[]'::jsonb, -- Array of target sets e.g. [{reps: 10, weight: 100}, ...] or just count
    created_at timestamp with time zone not null default now(),
    constraint routine_exercises_pkey primary key (id),
    constraint routine_exercises_routine_id_fkey foreign key (routine_id) references public.routines (id) on delete cascade,
    constraint routine_exercises_exercise_id_fkey foreign key (exercise_id) references public.exercises (id) on delete cascade
);

-- Enable RLS
alter table public.routines enable row level security;
alter table public.routine_exercises enable row level security;

-- Policies for routines
create policy "Users can view their own routines" on public.routines
    for select using (auth.uid() = user_id);

create policy "Users can create their own routines" on public.routines
    for insert with check (auth.uid() = user_id);

create policy "Users can update their own routines" on public.routines
    for update using (auth.uid() = user_id);

create policy "Users can delete their own routines" on public.routines
    for delete using (auth.uid() = user_id);

-- Policies for routine_exercises
-- Only accessible if the parent routine belongs to the user
create policy "Users can view routine exercises for own routines" on public.routine_exercises
    for select using (
        exists (
            select 1 from public.routines
            where routines.id = routine_exercises.routine_id
            and routines.user_id = auth.uid()
        )
    );

create policy "Users can modify routine exercises for own routines" on public.routine_exercises
    for all using (
        exists (
            select 1 from public.routines
            where routines.id = routine_exercises.routine_id
            and routines.user_id = auth.uid()
        )
    );
