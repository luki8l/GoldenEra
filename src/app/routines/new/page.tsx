'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ArrowLeft, Plus, Save, Search, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { toast } from 'sonner';
import { useExercises } from '@/hooks/use-queries';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import RoutineBuilderExerciseCard, { TargetSet } from '@/components/routines/RoutineBuilderExerciseCard';
import { Exercise } from '@/types/workout';

type BuilderExercise = {
    id: string; // unique ID for the builder list (since same exercise can be added twice conceptually, though rare)
    exercise: Exercise;
    sets: TargetSet[];
};

export default function CreateRoutinePage() {
    const router = useRouter();
    const supabase = createClient();
    const { data: allExercises } = useExercises();

    const [name, setName] = useState('');
    const [notes, setNotes] = useState('');
    const [exercises, setExercises] = useState<BuilderExercise[]>([]);

    // Exercise Search
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    const addExercise = (exercise: Exercise) => {
        setExercises(prev => [...prev, {
            id: crypto.randomUUID(),
            exercise,
            sets: [
                { type: 'warmup', reps: '10' },
                { type: 'normal', reps: '10' },
                { type: 'normal', reps: '10' },
            ]
        }]);
        setIsSearchOpen(false);
        setSearchQuery('');
    };

    const updateExerciseSets = (builderId: string, newSets: TargetSet[]) => {
        setExercises(prev => prev.map(e => e.id === builderId ? { ...e, sets: newSets } : e));
    };

    const removeExercise = (builderId: string) => {
        setExercises(prev => prev.filter(e => e.id !== builderId));
    };

    const handleSave = async () => {
        if (!name.trim()) return toast.error('Routine name is required');
        if (exercises.length === 0) return toast.error('Add at least one exercise');

        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        try {
            // 1. Create Routine
            const { data: routine, error: rError } = await supabase
                .from('routines')
                .insert({
                    user_id: user.id,
                    name: name,
                    notes: notes
                })
                .select()
                .single();

            if (rError) throw rError;

            // 2. Create Routine Exercises
            const routineExercises = exercises.map((ex, idx) => ({
                routine_id: routine.id,
                exercise_id: ex.exercise.id,
                order: idx + 1,
                sets: ex.sets // Saving the JSON structure of target sets
            }));

            const { error: reError } = await supabase.from('routine_exercises').insert(routineExercises);
            if (reError) throw reError;

            toast.success('Routine created!');
            router.push('/');

        } catch (e) {
            console.error(e);
            toast.error('Failed to save routine');
        }
    };

    const filteredExercises = (allExercises || []).filter(e =>
        e.name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <main className="min-h-screen pb-24 p-4 space-y-6">
            <header className="flex items-center gap-4 pt-4">
                <Button variant="ghost" size="icon" onClick={() => router.back()}>
                    <ArrowLeft className="w-5 h-5" />
                </Button>
                <h1 className="text-xl font-bold">New Routine</h1>
            </header>

            <div className="space-y-4">
                <div className="space-y-2">
                    <label className="text-sm font-medium">Routine Name</label>
                    <Input
                        placeholder="e.g. Pull Day"
                        value={name}
                        onChange={e => setName(e.target.value)}
                        className="text-lg font-semibold"
                    />
                </div>
                <div className="space-y-2">
                    <label className="text-sm font-medium">Notes</label>
                    <Input
                        placeholder="Focus, warmup, etc."
                        value={notes}
                        onChange={e => setNotes(e.target.value)}
                    />
                </div>
            </div>

            <div className="space-y-4">
                <div className="flex justify-between items-center">
                    <h2 className="font-semibold text-lg">Exercises</h2>
                    <Dialog open={isSearchOpen} onOpenChange={setIsSearchOpen}>
                        <DialogTrigger asChild>
                            <Button size="sm" variant="outline">
                                <Plus className="w-4 h-4 mr-2" /> Add Exercise
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="h-[80vh] flex flex-col p-4">
                            <div className="relative mb-2">
                                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Search exercises..."
                                    className="pl-8"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    autoFocus
                                />
                            </div>
                            <div className="flex-1 overflow-y-auto space-y-1">
                                {filteredExercises.map(ex => (
                                    <Button
                                        key={ex.id}
                                        variant="ghost"
                                        className="w-full justify-start text-left"
                                        onClick={() => addExercise(ex)}
                                    >
                                        <div className="flex flex-col items-start">
                                            <span className="font-medium">{ex.name}</span>
                                            <span className="text-xs text-muted-foreground">{ex.muscle_group}</span>
                                        </div>
                                    </Button>
                                ))}
                            </div>
                        </DialogContent>
                    </Dialog>
                </div>

                <div className="space-y-4">
                    {exercises.length === 0 && (
                        <div className="text-center py-8 border-2 border-dashed rounded-lg bg-secondary/10 text-muted-foreground text-sm">
                            No exercises added yet.
                        </div>
                    )}
                    {exercises.map((ex, idx) => (
                        <RoutineBuilderExerciseCard
                            key={ex.id}
                            index={idx}
                            exercise={ex.exercise}
                            sets={ex.sets}
                            onSetsChange={(newSets) => updateExerciseSets(ex.id, newSets)}
                            onRemove={() => removeExercise(ex.id)}
                        />
                    ))}
                </div>
            </div>

            <div className="fixed bottom-0 left-0 right-0 p-4 bg-background border-t">
                <Button className="w-full" size="lg" onClick={handleSave}>
                    <Save className="w-4 h-4 mr-2" /> Save Routine
                </Button>
            </div>
        </main>
    );
}
