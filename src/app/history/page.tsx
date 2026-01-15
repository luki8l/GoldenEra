'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { format } from 'date-fns';
import BottomNav from '@/components/layout/BottomNav';
import { Loader2, Users } from 'lucide-react';

type HistoryWorkout = {
    id: string;
    name: string;
    started_at: string;
    ended_at: string;
    partners?: string[];
    sets: {
        user_id: string;
        set_number: number;
        weight: number;
        reps: number;
        distance?: number;
        duration?: number;
        exercise: { name: string; muscle_group: string; type?: string };
    }[]
}

const fetchHistory = async () => {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return [];

    const { data: workouts } = await supabase
        .from('workouts')
        .select(`
            *,
            sets:workout_sets (
                user_id,
                set_number, weight, reps, distance, duration,
                exercise:exercises (name, muscle_group, type)
            )
        `)
        .eq('user_id', user.id)
        .eq('status', 'completed')
        .order('ended_at', { ascending: false });

    if (!workouts) return [];

    const filteredWorkouts = workouts.map(w => ({
        ...w,
        sets: w.sets.filter((s: any) => s.user_id === user.id)
    }));

    return filteredWorkouts as unknown as HistoryWorkout[];
}

export default function HistoryPage() {
    const { data: history, isLoading } = useQuery({
        queryKey: ['history'],
        queryFn: fetchHistory
    });

    if (isLoading) return <div className="flex justify-center p-8"><Loader2 className="animate-spin" /></div>;

    return (
        <div className="pb-32 pt-8 px-4 max-w-md mx-auto space-y-6">
            <h1 className="text-3xl font-bold">History</h1>
            <div className="space-y-4">
                {history?.map((w) => (
                    <Card key={w.id}>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-lg flex justify-between">
                                <span>{w.name}</span>
                                <span className="text-sm text-muted-foreground font-normal">
                                    {format(new Date(w.ended_at), 'MMM d, h:mm a')}
                                </span>
                            </CardTitle>
                            {w.partners && w.partners.length > 0 && (
                                <div className="flex items-center gap-1 text-xs text-blue-500 font-medium">
                                    <Users className="w-3 h-3" />
                                    <span>With: {w.partners.join(', ')}</span>
                                </div>
                            )}
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-4">
                                {Object.entries(w.sets.reduce((acc: any, s) => {
                                    if (!acc[s.exercise.name]) acc[s.exercise.name] = [];
                                    acc[s.exercise.name].push(s);
                                    return acc;
                                }, {})).map(([exerciseName, sets]: [string, any]) => (
                                    <div key={exerciseName} className="text-sm">
                                        <div className="font-semibold text-foreground mb-1">{exerciseName}</div>
                                        <div className="text-muted-foreground flex flex-wrap gap-2">
                                            {sets.sort((a: any, b: any) => a.set_number - b.set_number).map((s: any, i: number) => {
                                                // Check for cardio data or type
                                                const isCardio = s.exercise?.type === 'cardio' || (s.distance && s.distance > 0);

                                                if (isCardio) {
                                                    // Pace Calculation
                                                    let pace = '';
                                                    if (s.duration && s.distance) {
                                                        const paceSecs = s.duration / s.distance;
                                                        const m = Math.floor(paceSecs / 60);
                                                        const sec = Math.round(paceSecs % 60);
                                                        pace = `${m}:${sec < 10 ? '0' : ''}${sec}`;
                                                    }

                                                    const badgeClass = "bg-secondary/30 text-foreground px-1.5 py-0.5 rounded text-xs font-mono border border-border/50";

                                                    return (
                                                        <span key={i} className={badgeClass}>
                                                            {s.distance || 0}km {pace && `@ ${pace}/km`}
                                                        </span>
                                                    )
                                                }

                                                const badgeClass = "bg-secondary/30 text-foreground px-1.5 py-0.5 rounded text-xs font-mono border border-border/50";
                                                return (
                                                    <span key={i} className={badgeClass}>
                                                        {s.weight}kg x {s.reps}
                                                    </span>
                                                )
                                            })}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>
            <BottomNav />
        </div>
    );
}
