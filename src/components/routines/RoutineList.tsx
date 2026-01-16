'use client';

import { useEffect, useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Plus, Play, Trash2, Edit2, Loader2, Dumbbell } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Gym, Routine, RoutineExercise } from '@/types/workout';
import { useWorkoutStore } from '@/store/useWorkoutStore';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useGyms } from '@/hooks/use-queries';

interface RoutineListProps {
    onStart: (routine: Routine, gym: Gym) => void;
}

export default function RoutineList({ onStart }: RoutineListProps) {
    // Supabase returns joined data, so we need to extend the type locally or cast
    const [routines, setRoutines] = useState<(Routine & { routine_exercises?: (RoutineExercise & { exercise?: any })[] })[]>([]);
    const [loading, setLoading] = useState(true);
    const supabase = createClient();

    const fetchRoutines = async () => {
        setLoading(true);
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { data, error } = await supabase
            .from('routines')
            .select(`
                *,
                routine_exercises (
                    *,
                    exercise:exercises(*)
                )
            `)
            .eq('user_id', user.id)
            .order('created_at', { ascending: false });

        if (error) {
            console.error(error);
            toast.error('Failed to load routines');
        } else {
            setRoutines(data || []);
        }
        setLoading(false);
    };

    useEffect(() => {
        fetchRoutines();
    }, []);

    const [selectedRoutine, setSelectedRoutine] = useState<Routine | null>(null);
    const [selectedGymId, setSelectedGymId] = useState('');
    const { data: gyms } = useGyms(); // Assuming useGyms hook exists or we fetch manually

    // ... existing handleDelete ...
    const handleDelete = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        if (!confirm('Delete this routine?')) return;

        const { error } = await supabase.from('routines').delete().eq('id', id);
        if (error) toast.error('Failed to delete');
        else {
            toast.success('Deleted');
            setRoutines(prev => prev.filter(r => r.id !== id));
        }
    }

    const handleStartClick = (routine: Routine) => {
        // Find default or first gym if available to pre-select
        if (gyms && gyms.length > 0) {
            setSelectedGymId(gyms[0].id);
        }
        setSelectedRoutine(routine); // Opens dialog
    };

    const confirmStart = () => {
        if (!selectedRoutine) return;
        if (!selectedGymId) {
            toast.error('Please select a gym');
            return;
        }
        const gym = gyms?.find(g => g.id === selectedGymId);
        if (!gym) return;

        onStart(selectedRoutine, gym);
        setSelectedRoutine(null);
    }

    if (loading) return <div className="flex justify-center p-8"><Loader2 className="animate-spin text-muted-foreground" /></div>;

    if (routines.length === 0) {
        return (
            <div className="text-center py-12 border-2 border-dashed rounded-xl bg-secondary/10">
                <Dumbbell className="w-12 h-12 mx-auto text-muted-foreground mb-4 opacity-50" />
                <h3 className="text-lg font-semibold mb-1">No Routines Yet</h3>
                <p className="text-sm text-muted-foreground max-w-xs mx-auto mb-6">
                    Create a routine to save your favorite workouts and track progress easily.
                </p>
                {/* Trigger Create Dialog from Parent usually, but we can emit event or handle here */}
            </div>
        );
    }

    return (
        <div className="grid gap-4">
            {routines.map((routine) => (
                <Card key={routine.id} className="group relative overflow-hidden transition-all hover:shadow-md border-primary/10">
                    <CardHeader className="pb-2">
                        <div className="flex justify-between items-start">
                            <div>
                                <CardTitle className="text-lg">{routine.name}</CardTitle>
                                {routine.notes && <p className="text-xs text-muted-foreground mt-1 max-w-[250px] truncate">{routine.notes}</p>}
                            </div>
                            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={(e) => handleDelete(routine.id, e)}>
                                    <Trash2 className="w-4 h-4" />
                                </Button>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="pb-4">
                        <div className="space-y-1">
                            {(routine.routine_exercises || [])
                                .sort((a, b) => a.order - b.order)
                                .slice(0, 3)
                                .map((re) => (
                                    <div key={re.id} className="text-sm text-muted-foreground flex items-center gap-2">
                                        <div className="w-1 h-1 rounded-full bg-primary/50" />
                                        {re.exercise?.name}
                                    </div>
                                ))}
                            {(routine.routine_exercises?.length || 0) > 3 && (
                                <div className="text-xs text-muted-foreground/50 pl-3">
                                    + {(routine.routine_exercises?.length || 0) - 3} more
                                </div>
                            )}
                        </div>
                    </CardContent>
                    <CardFooter className="bg-secondary/20 pt-3">
                        <Button className="w-full" size="sm" onClick={() => handleStartClick(routine)}>
                            <Play className="w-4 h-4 mr-2" /> Start Routine
                        </Button>
                    </CardFooter>
                </Card>
            ))}

            <Dialog open={!!selectedRoutine} onOpenChange={(open) => !open && setSelectedRoutine(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Start {selectedRoutine?.name}</DialogTitle>
                        <DialogDescription>Select which gym you are training at.</DialogDescription>
                    </DialogHeader>
                    <div className="py-4">
                        <label className="text-sm font-medium mb-1 block">Gym</label>
                        <Select value={selectedGymId} onValueChange={setSelectedGymId}>
                            <SelectTrigger>
                                <SelectValue placeholder="Select a gym" />
                            </SelectTrigger>
                            <SelectContent>
                                {gyms?.map(g => (
                                    <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setSelectedRoutine(null)}>Cancel</Button>
                        <Button onClick={confirmStart}>Start Workout</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
