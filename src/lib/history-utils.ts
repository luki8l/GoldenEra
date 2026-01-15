import { createClient } from '@/lib/supabase/client';
import { WorkoutSet } from '@/types/workout';

export async function fetchLastWorkoutSets(exerciseId: string, gymId: string) {
    const supabase = createClient();

    // 1. Find the ID of the last workout where this exercise was performed at this gym
    // We use `workout_sets` directly since it has gym_id (denormalized) and created_at
    const { data: lastSet, error: findError } = await supabase
        .from('workout_sets')
        .select('workout_id, created_at')
        .eq('exercise_id', exerciseId)
        .eq('gym_id', gymId)
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

    if (findError || !lastSet) {
        return []; // No history found
    }

    const lastWorkoutId = lastSet.workout_id;

    // 2. Fetch all sets for that exercise from that workout
    const { data: sets, error: fetchError } = await supabase
        .from('workout_sets')
        .select('*')
        .eq('workout_id', lastWorkoutId)
        .eq('exercise_id', exerciseId)
        .order('set_number', { ascending: true });

    if (fetchError) {
        console.error('Error fetching history:', fetchError);
        return [];
    }

    return sets as WorkoutSet[];
}
