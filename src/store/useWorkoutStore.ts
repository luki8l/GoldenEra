import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { ActiveWorkoutState, WorkoutSet, Gym, Exercise } from '@/types/workout';
import { v4 as uuidv4 } from 'uuid';

const generateId = () => uuidv4();

interface WorkoutActions {
    startWorkout: (gym: Gym, coopContext?: ActiveWorkoutState['coopContext']) => void;
    joinWorkout: (workoutId: string, gym: Gym, coopContext?: ActiveWorkoutState['coopContext']) => void;
    addExercise: (exercise: Exercise) => void;
    addSet: (exerciseId: string, initialValues?: { weight: number, reps: number }) => void;
    updateSet: (setId: string, updates: Partial<WorkoutSet>) => void;
    toggleSetComplete: (setId: string) => void;
    resetWorkout: () => void;
    loadHistorySets: (exerciseId: string, historySets: WorkoutSet[]) => void;
    startWorkoutFromRoutine: (routine: any, historyWorkouts: any[], gym: Gym) => void;
}

type WorkoutStore = ActiveWorkoutState & WorkoutActions;

export const useWorkoutStore = create<WorkoutStore>()(
    persist(
        (set, get) => ({
            workoutId: null,
            gym: null,
            exercises: [],
            sets: [],
            status: 'active',
            coopContext: undefined,

            startWorkout: (gym, coopContext) => set({
                workoutId: generateId(),
                gym,
                exercises: [],
                sets: [],
                status: 'active',
                coopContext // Persist host/guest context
            }),

            joinWorkout: (workoutId, gym, coopContext) => set({
                workoutId: workoutId,
                gym,
                exercises: [],
                sets: [],
                status: 'active',
                coopContext
            }),

            addExercise: (exercise) => set((state) => {
                if (state.exercises.find((e) => e.id === exercise.id)) return state;
                return { exercises: [...state.exercises, exercise] };
            }),

            addSet: (exerciseId, initialValues) => set((state) => {
                const existingSets = state.sets.filter(s => s.exercise_id === exerciseId);
                const nextSetNumber = existingSets.length + 1;

                let weight = 0;
                let reps = 0;
                if (initialValues) {
                    weight = initialValues.weight;
                    reps = initialValues.reps;
                } else if (existingSets.length > 0) {
                    const lastSet = existingSets[existingSets.length - 1];
                    weight = lastSet.weight;
                    reps = lastSet.reps;
                }

                const newSet: WorkoutSet = {
                    id: generateId(),
                    workout_id: state.workoutId!,
                    exercise_id: exerciseId,
                    gym_id: state.gym?.id!,
                    set_number: nextSetNumber,
                    weight,
                    reps,
                    completed_at: null,
                    set_type: 'normal' as const,
                };
                return { sets: [...state.sets, newSet] };
            }),

            updateSet: (setId, updates) => set((state) => ({
                sets: state.sets.map((s) => s.id === setId ? { ...s, ...updates } : s)
            })),

            toggleSetComplete: (setId) => set((state) => ({
                sets: state.sets.map((s) =>
                    s.id === setId
                        ? { ...s, completed_at: s.completed_at ? null : new Date().toISOString() }
                        : s
                )
            })),

            resetWorkout: () => set({
                workoutId: null,
                gym: null,
                exercises: [],
                sets: [],
                status: 'completed',
                coopContext: undefined
            }),

            loadHistorySets: (exerciseId, historySets) => set((state) => {
                if (state.sets.some(s => s.exercise_id === exerciseId)) return state;
                const newSets = historySets.map((h, idx) => ({
                    id: generateId(),
                    workout_id: state.workoutId!,
                    exercise_id: exerciseId,
                    gym_id: state.gym?.id!,
                    set_number: idx + 1,
                    weight: h.weight,
                    reps: h.reps,
                    completed_at: null,
                    set_type: 'normal' as const,
                }));
                return { sets: [...state.sets, ...newSets] };
            }),

            startWorkoutFromRoutine: (routine, historyWorkouts, gym) => set((state) => {
                const newExercises: Exercise[] = [];
                const newSets: WorkoutSet[] = [];
                const workoutId = generateId();

                // 1. Sort and process routine exercises
                const sortedRoutineExercises = (routine.routine_exercises || []).sort((a: any, b: any) => a.order - b.order);

                sortedRoutineExercises.forEach((re: any) => {
                    const exerciseId = re.exercise_id;
                    const exercise = re.exercise;
                    if (!exercise) return;

                    // Add to exercises list if not exists
                    if (!newExercises.find(e => e.id === exerciseId)) {
                        newExercises.push(exercise);
                    }

                    // 2. Smart Progression Logic
                    // Find the last time this user did this exercise
                    let lastWeight = 0;
                    let lastReps = 0;

                    // Find most recent set for this exercise in history
                    // historyWorkouts is expected to be descending by date
                    // We scan workouts -> sets
                    for (const w of historyWorkouts) {
                        const matchingSet = w.sets?.find((s: any) => s.exercise_id === exerciseId);
                        if (matchingSet) {
                            // Found the most recent session with this exercise. 
                            // Take the heaviest set? Or the last set? Usually last "working" set.
                            // Let's take the first set found in that workout (assuming somewhat representative) or max weight.
                            // Let's take specific sets if we can match them 1:1, but for now, just taking the "best" known values as a default.
                            lastWeight = matchingSet.weight;
                            lastReps = matchingSet.reps;
                            break;
                        }
                    }

                    // 3. Generate Sets
                    // Check if we have detailed sets in the routine
                    let specificSets = Array.isArray(re.sets) && re.sets.length > 0 ? re.sets : null;

                    if (specificSets) {
                        // Use the specific definitions from the builder
                        specificSets.forEach((s: any, idx: number) => {
                            newSets.push({
                                id: generateId(),
                                workout_id: workoutId,
                                exercise_id: exerciseId,
                                gym_id: gym.id,
                                set_number: idx + 1,
                                weight: lastWeight, // Still pre-fill weight from history if available
                                reps: parseInt(s.reps) || lastReps || 0, // Use target reps from builder, fallback to history
                                completed_at: null,
                                set_type: s.type || 'normal', // Warmup, etc.
                            });
                        });
                    } else {
                        // Fallback to default 3 sets if no details
                        [1, 2, 3].forEach((_, idx) => {
                            newSets.push({
                                id: generateId(),
                                workout_id: workoutId,
                                exercise_id: exerciseId,
                                gym_id: gym.id,
                                set_number: idx + 1,
                                weight: lastWeight,
                                reps: lastReps,
                                completed_at: null,
                                set_type: 'normal',
                            });
                        });
                    }
                });

                return {
                    workoutId,
                    exercises: newExercises,
                    sets: newSets,
                    status: 'active',
                    gym, // Set the active gym
                    coopContext: undefined
                };
            }),
        }),
        {
            name: 'ironlog-active-workout',
        }
    )
);
