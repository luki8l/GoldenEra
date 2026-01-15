import { useQuery } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { Exercise, Gym, WorkoutWithDetails } from '@/types/workout'

export function useGyms() {
    const supabase = createClient()

    return useQuery({
        queryKey: ['gyms'],
        queryFn: async () => {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return []

            const { data, error } = await supabase
                .from('gyms')
                .select('*')
                .eq('user_id', user.id)
                .order('created_at', { ascending: false })

            if (error) throw error
            return data as Gym[]
        }
    })
}

export function useExercises() {
    const supabase = createClient()

    return useQuery({
        queryKey: ['exercises'],
        queryFn: async () => {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return []

            const { data, error } = await supabase
                .from('exercises')
                .select('*')
                .eq('user_id', user.id)
                .order('name', { ascending: true })

            if (error) throw error
            return data as Exercise[]
        }
    })
}

export function useWorkouts() {
    const supabase = createClient()

    return useQuery({
        queryKey: ['workouts'],
        queryFn: async () => {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return []

            const { data, error } = await supabase
                .from('workouts')
                .select(`
          *,
          gym:gyms (id, name),
          workout_sets (
            *,
            exercise:exercises (id, name, muscle_group)
          )
        `)
                .eq('user_id', user.id)
                .eq('status', 'completed')
                .order('ended_at', { ascending: false })

            if (error) throw error
            return data as unknown as WorkoutWithDetails[]
        }
    })
}
