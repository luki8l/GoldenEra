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

        }),
        {
            name: 'ironlog-active-workout',
        }
    )
);
