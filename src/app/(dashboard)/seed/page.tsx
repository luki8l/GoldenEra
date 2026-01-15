'use client'

import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { useState } from 'react'

export default function SeedPage() {
    const [status, setStatus] = useState('Idle')
    const supabase = createClient()

    async function seed() {
        setStatus('Seeding...')

        // Get current user
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) {
            setStatus('Error: Not logged in')
            return
        }

        // Insert Gyms
        const gyms = [
            { name: 'Iron Paradise', location: 'Venice Beach', user_id: user.id },
            { name: 'Home Gym', location: 'Garage', user_id: user.id },
        ]
        const { error: gymError } = await supabase.from('gyms').insert(gyms)
        if (gymError) {
            setStatus('Error seeding gyms: ' + gymError.message)
            return
        }

        // Insert Exercises
        const exercises = [
            { name: 'Bench Press', muscle_group: 'Chest', user_id: user.id },
            { name: 'Squat', muscle_group: 'Legs', user_id: user.id },
            { name: 'Deadlift', muscle_group: 'Back', user_id: user.id },
            { name: 'Overhead Press', muscle_group: 'Shoulders', user_id: user.id },
            { name: 'Pull Ups', muscle_group: 'Back', user_id: user.id },
        ]
        const { error: exError } = await supabase.from('exercises').insert(exercises)
        if (exError) {
            setStatus('Error seeding exercises: ' + exError.message)
            return
        }

        setStatus('Success! Data seeded.')
    }

    return (
        <div className="p-8 flex flex-col items-center gap-4">
            <h1 className="text-2xl font-bold">Database Seeder</h1>
            <p>Click below to add default Gyms and Exercises to your account.</p>
            <Button onClick={seed} disabled={status === 'Seeding...'}>
                Run Seeder
            </Button>
            <div className="font-mono">{status}</div>
        </div>
    )
}
