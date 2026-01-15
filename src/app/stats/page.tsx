'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import BottomNav from '@/components/layout/BottomNav';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Loader2, Trophy, Activity, Calendar } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { format, subDays, eachDayOfInterval, startOfToday } from 'date-fns';

const fetchStats = async () => {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    const { data: workouts } = await supabase
        .from('workouts')
        .select(`
            *,
            sets:workout_sets (
                weight, reps, distance,
                exercise:exercises (name, muscle_group)
            )
        `)
        .eq('user_id', user.id)
        .eq('status', 'completed')
        .order('ended_at', { ascending: false });

    if (!workouts) return null;

    // 2. Calculate Stats
    // Formula: Weight / (1.0278 - 0.0278 * Reps)
    const prMap = new Map<string, { weight: number, reps: number, est1rm: number, date: string }>();
    const volumeMap = new Map<string, number>();
    const thirtyDaysAgo = subDays(new Date(), 30);
    let totalRunningDistance = 0;

    workouts.forEach(w => {
        const workoutDate = new Date(w.ended_at);
        const isRecent = workoutDate > thirtyDaysAgo;

        w.sets.forEach((s: any) => {
            // Safety Checks: Ensure numbers
            const weight = Number(s.weight) || 0;
            const reps = Number(s.reps) || 0;
            const distance = Number(s.distance) || 0;
            const exName = s.exercise?.name || 'Unknown';

            // Cardio Logic (If distance exists)
            if (isRecent && distance > 0) {
                totalRunningDistance += distance;
            }

            // Skip invalid sets (must have weight and reps OR distance)
            if ((weight <= 0 || reps <= 0) && distance <= 0) return;

            // PR Logic (Brzycki Formula) - Only for weight/reps
            if (reps <= 10 && weight > 0) {
                const est1rm = weight / (1.0278 - 0.0278 * reps);

                const currentBest = prMap.get(exName)?.est1rm || 0;
                if (est1rm > currentBest) {
                    prMap.set(exName, { weight, reps, est1rm, date: w.ended_at });
                }
            }

            // Volume Logic
            if (isRecent && weight > 0 && reps > 0) {
                const muscle = s.exercise?.muscle_group || 'Other';
                const vol = weight * reps;
                volumeMap.set(muscle, (volumeMap.get(muscle) || 0) + vol);
            }
        });
    });

    // Formatting for Charts
    const volumeData = Array.from(volumeMap.entries())
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value);

    const prs = Array.from(prMap.entries())
        .map(([name, data]) => ({ name, ...data }))
        .sort((a, b) => b.est1rm - a.est1rm)
        .slice(0, 5);

    // Consistency
    const days = eachDayOfInterval({ start: subDays(startOfToday(), 27), end: startOfToday() });
    const userDays = new Set(workouts.map(w => format(new Date(w.ended_at), 'yyyy-MM-dd')));
    const consistencyData = days.map(day => ({
        date: day,
        active: userDays.has(format(day, 'yyyy-MM-dd'))
    }));

    return { volumeData, prs, consistencyData, totalRunningDistance };
};

export default function StatsPage() {
    const { data: stats, isLoading } = useQuery({
        queryKey: ['stats'],
        queryFn: fetchStats
    });

    if (isLoading) return <div className="flex justify-center p-8"><Loader2 className="animate-spin" /></div>;

    if (!stats) return <div className="p-8 text-center">No workouts recorded yet.</div>;

    return (
        <div className="pb-32 pt-8 px-4 max-w-md mx-auto space-y-6">
            <h1 className="text-3xl font-bold">Progress</h1>

            {/* CONSISTENCY */}
            <Card>
                <CardHeader className="pb-2">
                    <CardTitle className="text-lg flex items-center gap-2">
                        <Calendar className="w-5 h-5 text-blue-500" />
                        Consistency <span className="text-xs text-muted-foreground font-normal ml-auto">Last 4 Weeks</span>
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-7 gap-2">
                        {stats.consistencyData.map((d, i) => (
                            <div key={i} className="flex flex-col items-center gap-1">
                                <div
                                    className={`w-8 h-8 rounded-md flex items-center justify-center text-[10px] font-bold transition-all
                                        ${d.active ? 'bg-green-500 text-white shadow-md scale-105' : 'bg-secondary/30 text-muted-foreground'}
                                    `}
                                >
                                    {format(d.date, 'd')}
                                </div>
                                <span className="text-[9px] uppercase text-muted-foreground">{format(d.date, 'EEEEE')}</span>
                            </div>
                        ))}
                    </div>
                </CardContent>
            </Card>

            {/* CARDIO STATS */}
            {stats.totalRunningDistance > 0 && (
                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg flex items-center gap-2">
                            <Activity className="w-5 h-5 text-green-500" />
                            Cardio
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">
                            {Math.round(stats.totalRunningDistance * 10) / 10} <span className="text-sm font-normal text-muted-foreground">km (Last 30 Days)</span>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* VOLUME */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                        <Activity className="w-5 h-5 text-indigo-500" />
                        30-Day Volume
                    </CardTitle>
                </CardHeader>
                <CardContent className="h-[250px] w-full">
                    {stats.volumeData.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={stats.volumeData} layout="vertical" margin={{ left: 10, right: 10, top: 10, bottom: 10 }}>
                                <XAxis type="number" hide />
                                <YAxis type="category" dataKey="name" width={80} tick={{ fontSize: 12 }} />
                                <Tooltip cursor={{ fill: 'transparent' }} contentStyle={{ borderRadius: '8px', border: 'none', background: '#333', color: '#fff' }} />
                                <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                                    {stats.volumeData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={['#6366f1', '#8b5cf6', '#d946ef', '#f43f5e'][index % 4]} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    ) : (
                        <div className="flex items-center justify-center h-full text-muted-foreground text-sm">Not enough data</div>
                    )}
                </CardContent>
            </Card>

            {/* PRs */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                        <Trophy className="w-5 h-5 text-yellow-500" />
                        Personal Records
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="space-y-3">
                        {stats.prs.map((pr, i) => (
                            <div key={i} className="flex items-center justify-between border-b border-border/50 last:border-0 pb-2 last:pb-0">
                                <div>
                                    <div className="font-medium">{pr.name}</div>
                                    <div className="text-xs text-muted-foreground">
                                        {format(new Date(pr.date), 'MMM d')} • {pr.weight}kg x {pr.reps}
                                    </div>
                                </div>
                                <div className="text-right">
                                    <div className="text-xl font-bold font-mono text-primary">
                                        {Math.round(pr.est1rm)}<span className="text-xs font-normal text-muted-foreground ml-0.5">kg</span>
                                    </div>
                                    <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Est. 1RM</div>
                                </div>
                            </div>
                        ))}
                        {stats.prs.length === 0 && <div className="text-center text-muted-foreground">No records yet.</div>}
                    </div>
                </CardContent>
            </Card>

            <BottomNav />
        </div>
    );
}
