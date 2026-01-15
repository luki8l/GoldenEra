'use client';

import { useState } from 'react';
import { useExercises } from '@/hooks/use-queries';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Loader2, Search, Plus, Dumbbell, Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useQueryClient } from '@tanstack/react-query';

export default function ExercisesPage() {
    const { data: exercises, isLoading } = useExercises();
    const [searchQuery, setSearchQuery] = useState('');

    // Create/Edit State
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingExercise, setEditingExercise] = useState<any>(null); // If set, we are editing
    const [newName, setNewName] = useState('');
    const [newMuscle, setNewMuscle] = useState('');
    const [newType, setNewType] = useState<'strength' | 'cardio'>('strength');
    const [isSaving, setIsSaving] = useState(false);

    const queryClient = useQueryClient();
    const supabase = createClient();

    // Filter
    const filteredExercises = (exercises || []).filter(e =>
        e.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        e.muscle_group.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const openCreate = () => {
        setEditingExercise(null);
        setNewName('');
        setNewMuscle('');
        setNewType('strength');
        setIsDialogOpen(true);
    };

    const openEdit = (ex: any) => {
        setEditingExercise(ex);
        setNewName(ex.name);
        setNewMuscle(ex.muscle_group);
        setNewType(ex.type || 'strength');
        setIsDialogOpen(true);
    };

    const handleSave = async () => {
        if (!newName) return;
        setIsSaving(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            if (editingExercise) {
                // UPDATE
                const { error } = await supabase.from('exercises').update({
                    name: newName,
                    muscle_group: newMuscle || 'Other',
                    type: newType
                }).eq('id', editingExercise.id);
                if (error) throw error;
            } else {
                // CREATE
                const { error } = await supabase.from('exercises').insert({
                    name: newName,
                    muscle_group: newMuscle || 'Other',
                    type: newType,
                    user_id: user.id
                });
                if (error) throw error;
            }

            setNewName('');
            setNewMuscle('');
            setIsDialogOpen(false);
            queryClient.invalidateQueries({ queryKey: ['exercises'] });
        } catch (e: any) {
            alert('Error: ' + e.message);
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm('Delete this exercise?')) return;
        const { error } = await supabase.from('exercises').delete().eq('id', id);
        if (error) {
            alert('Cannot delete exercise (it is probably used in past workouts). Archive it instead?');
        } else {
            queryClient.invalidateQueries({ queryKey: ['exercises'] });
        }
    }

    return (
        <main className="min-h-screen pb-24 p-4 space-y-6">
            <header className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold">Exercises</h1>
                    <p className="text-muted-foreground">Library</p>
                </div>

                <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                    <DialogTrigger asChild>
                        <Button size="icon" className="rounded-full h-12 w-12 shadow-lg" onClick={openCreate}>
                            <Plus className="h-6 w-6" />
                        </Button>
                    </DialogTrigger>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>{editingExercise ? 'Edit Exercise' : 'New Exercise'}</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4 pt-4">
                            <Input
                                placeholder="Exercise Name"
                                value={newName}
                                onChange={e => setNewName(e.target.value)}
                            />
                            <Input
                                placeholder="Muscle Group (e.g. Legs)"
                                value={newMuscle}
                                onChange={e => setNewMuscle(e.target.value)}
                            />

                            <div className="flex gap-2">
                                <Button
                                    className="flex-1"
                                    variant={newType === 'strength' ? 'default' : 'outline'}
                                    onClick={() => setNewType('strength')}
                                >Strength</Button>
                                <Button
                                    className="flex-1"
                                    variant={newType === 'cardio' ? 'default' : 'outline'}
                                    onClick={() => setNewType('cardio')}
                                >Cardio</Button>
                            </div>

                            <Button
                                className="w-full"
                                onClick={handleSave}
                                disabled={!newName || isSaving}
                            >
                                {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                {editingExercise ? 'Save Changes' : 'Create'}
                            </Button>
                        </div>
                    </DialogContent>
                </Dialog>
            </header>

            {/* Search */}
            <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="Search..."
                    className="pl-9 h-12 text-lg"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                />
            </div>

            {/* List */}
            <div className="grid gap-3">
                {isLoading ? (
                    <div className="flex justify-center py-10"><Loader2 className="animate-spin text-primary" /></div>
                ) : filteredExercises.length === 0 ? (
                    <div className="text-center text-muted-foreground py-10">
                        No exercises found.
                    </div>
                ) : (
                    filteredExercises.map((ex) => (
                        <Card key={ex.id} className="bg-card/50">
                            <CardContent className="p-4 flex items-center justify-between">
                                <div className="flex items-center gap-4">
                                    <div className="bg-secondary p-2.5 rounded-xl text-primary">
                                        <Dumbbell className="h-5 w-5" />
                                    </div>
                                    <div className="cursor-pointer" onClick={() => openEdit(ex)}>
                                        <h3 className="font-semibold">{ex.name}</h3>
                                        <div className="flex gap-2 text-xs text-muted-foreground">
                                            <span>{ex.muscle_group}</span>
                                            <span>•</span>
                                            <span className="capitalize">{ex.type || 'Strength'}</span>
                                        </div>
                                    </div>
                                </div>
                                <div className="flex gap-1">
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => openEdit(ex)}
                                    >
                                        Edit
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="text-muted-foreground/50 hover:text-destructive"
                                        onClick={() => handleDelete(ex.id)}
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    ))
                )}
            </div>
        </main>
    );
}
