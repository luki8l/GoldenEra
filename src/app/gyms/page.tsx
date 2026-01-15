'use client';

import { useState } from 'react';
import { useGyms } from '@/hooks/use-queries';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Loader2, Plus, MapPin, Trash2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { createClient } from '@/lib/supabase/client';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default function GymsPage() {
    const { data: gyms, isLoading } = useGyms();
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [newGymName, setNewGymName] = useState('');
    const [newGymLocation, setNewGymLocation] = useState('');
    const [isCreating, setIsCreating] = useState(false);

    const queryClient = useQueryClient();
    const supabase = createClient();

    const handleCreateGym = async () => {
        if (!newGymName) return;
        setIsCreating(true);

        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            const { error } = await supabase.from('gyms').insert({
                name: newGymName,
                location: newGymLocation || 'Unknown',
                user_id: user.id
            });

            if (error) throw error;

            // Reset and refresh
            setNewGymName('');
            setNewGymLocation('');
            setIsDialogOpen(false);
            queryClient.invalidateQueries({ queryKey: ['gyms'] });
        } catch (err: any) {
            alert('Failed to create gym: ' + err.message);
        } finally {
            setIsCreating(false);
        }
    };

    const handleDeleteGym = async (id: string) => {
        // Very basic delete with confirm
        if (!confirm('Delete this gym? This will hide it from new workouts.')) return;

        const { error } = await supabase.from('gyms').delete().eq('id', id);
        if (error) {
            alert('Could not delete gym (it may have associated workouts).');
        } else {
            queryClient.invalidateQueries({ queryKey: ['gyms'] });
        }
    }

    return (
        <main className="min-h-screen pb-24 p-4 space-y-6">
            <header className="flex items-center gap-4">
                <Link href="/">
                    <Button variant="ghost" size="icon"><ArrowLeft className="w-5 h-5" /></Button>
                </Link>
                <h1 className="text-3xl font-bold">Gym Contexts</h1>
            </header>

            <div className="grid gap-4">
                {/* Create Button */}
                <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                    <DialogTrigger asChild>
                        <Button className="w-full h-12 text-lg border-dashed" variant="outline">
                            <Plus className="mr-2 h-5 w-5" /> Add New Gym
                        </Button>
                    </DialogTrigger>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Add Gym Context</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4 pt-4">
                            <div className="space-y-2">
                                <label className="text-sm font-medium">Gym Name</label>
                                <Input
                                    placeholder="e.g. Iron Paradise"
                                    value={newGymName}
                                    onChange={(e) => setNewGymName(e.target.value)}
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-medium">Location (Optional)</label>
                                <Input
                                    placeholder="e.g. Venice Beach"
                                    value={newGymLocation}
                                    onChange={(e) => setNewGymLocation(e.target.value)}
                                />
                            </div>
                            <Button
                                className="w-full mt-4"
                                onClick={handleCreateGym}
                                disabled={isCreating || !newGymName}
                            >
                                {isCreating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Create Gym
                            </Button>
                        </div>
                    </DialogContent>
                </Dialog>

                {/* List */}
                {isLoading ? (
                    <div className="flex justify-center p-8"><Loader2 className="animate-spin text-primary" /></div>
                ) : gyms?.length === 0 ? (
                    <div className="text-center text-muted-foreground py-10">No gyms yet. Add one!</div>
                ) : (
                    gyms?.map((gym) => (
                        <Card key={gym.id} className="bg-card/50">
                            <CardContent className="p-4 flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="bg-primary/10 p-2 rounded-full text-primary">
                                        <MapPin className="h-5 w-5" />
                                    </div>
                                    <span className="font-semibold text-lg">{gym.name}</span>
                                </div>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="text-muted-foreground hover:text-destructive"
                                    onClick={() => handleDeleteGym(gym.id)}
                                >
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </CardContent>
                        </Card>
                    ))
                )}
            </div>
        </main>
    );
}
