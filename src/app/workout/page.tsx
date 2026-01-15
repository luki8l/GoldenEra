import { Suspense } from 'react';
import ActiveWorkout from '@/components/workout/ActiveWorkout';

export default function WorkoutPage() {
    return (
        <main className="min-h-screen bg-background">
            <Suspense fallback={<div>Loading...</div>}>
                <ActiveWorkout />
            </Suspense>
        </main>
    );
}
