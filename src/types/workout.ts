export type Gym = {
  id: string;
  name: string;
};

export type Exercise = {
  id: string;
  name: string;
  muscle_group: string;
  type?: 'strength' | 'cardio';
};

export type Workout = {
  id: string;
  user_id: string;
  gym_id: string;
  name: string;
  started_at: string;
  ended_at: string | null;
  status: 'active' | 'completed';
};

export type WorkoutSet = {
  id: string;
  workout_id: string;
  exercise_id: string;
  gym_id: string;
  set_number: number;
  weight: number;
  reps: number;
  rpe?: number;
  distance?: number;
  duration?: number;
  note?: string;
  completed_at?: string | null;
  set_type: 'normal' | 'warmup' | 'dropset' | 'failure';
  user_id?: string; // For co-op sets
};

// Joined types for History
export type WorkoutSetWithExercise = WorkoutSet & {
  exercise: Exercise;
}

export type WorkoutWithDetails = Workout & {
  gym: Gym;
  workout_sets: WorkoutSetWithExercise[];
};

export type ActiveWorkoutState = {
  workoutId: string | null;
  gym: Gym | null;
  exercises: Exercise[];
  sets: WorkoutSet[];
  status: 'active' | 'paused' | 'completed';
  coopContext?: {
    mode: 'host' | 'join';
    lobbyId?: string;
    remoteWorkoutId?: string;
  };
};

export type Routine = {
  id: string;
  user_id: string;
  name: string;
  notes?: string;
};

export type RoutineExercise = {
  id: string;
  routine_id: string;
  exercise_id: string;
  order: number;
  sets: any[]; // JSONB
  exercise?: Exercise; // Joined
};
