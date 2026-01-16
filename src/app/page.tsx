'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import Link from 'next/link';
import { ArrowRight, Trophy, Flame, Calendar, Dumbbell, LogOut, Loader2, Play, Plus } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useWorkoutStore } from '@/store/useWorkoutStore';
import { formatDistanceToNow, subDays, isSameDay, parseISO, startOfDay, differenceInDays } from 'date-fns';
import { useRouter } from 'next/navigation';
import RoutineList from '@/components/routines/RoutineList';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function DashboardPage() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalWorkouts: 0,
    streak: 0,
    lastSession: 'Never',
    volume7d: 0,
    activityData: [] as number[], // last 7 days volume normalized 0-100
    userName: ''
  });

  const supabase = createClient();
  const router = useRouter();

  // Store state for Resume button
  const workoutStatus = useWorkoutStore(s => s.status);
  const activeWorkoutId = useWorkoutStore(s => s.workoutId);

  const [isDiscardDialogOpen, setIsDiscardDialogOpen] = useState(false);

  useEffect(() => {
    async function loadDashboardData() {
      setLoading(true);
      try {
        // 1. Get User
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        // 2. Get Profile Name
        const { data: profile } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('id', user.id)
          .single();

        // 3. Get Workouts (Completed)
        // Fetching last 365 days for streak/volume context
        const { data: workouts } = await supabase
          .from('workouts')
          .select(`
                        id, 
                        ended_at, 
                        sets:workout_sets(weight, reps, completed_at)
                    `)
          .not('ended_at', 'is', null)
          .order('ended_at', { ascending: false });

        if (!workouts) {
          setLoading(false);
          return;
        }

        // --- Calculate Stats ---
        const totalWorkouts = workouts.length;

        // Last Session
        const lastWorkoutDate = workouts[0]?.ended_at ? new Date(workouts[0].ended_at) : null;
        const lastSession = lastWorkoutDate
          ? formatDistanceToNow(lastWorkoutDate, { addSuffix: true })
          : 'Never';

        // Streak Logic
        let streak = 0;
        if (workouts.length > 0) {
          const sortedDates = [...new Set(workouts.map((w: any) => startOfDay(new Date(w.ended_at)).toISOString()))]
            .map(d => new Date(d))
            .sort((a, b) => b.getTime() - a.getTime());

          const today = startOfDay(new Date());
          const lastDate = sortedDates[0];

          // Streak stays alive if last workout was today or yesterday
          if (differenceInDays(today, lastDate) <= 1) {
            streak = 1;
            for (let i = 0; i < sortedDates.length - 1; i++) {
              if (differenceInDays(sortedDates[i], sortedDates[i + 1]) === 1) {
                streak++;
              } else {
                break;
              }
            }
          }
        }

        // Volume 7 Days & Activity Chart (Today + 6 days prior)
        const activityBuckets = new Array(7).fill(0);
        let vol7d = 0;

        const todayStart = startOfDay(new Date());

        workouts.forEach((w: any) => {
          const wDate = startOfDay(new Date(w.ended_at));
          const daysDiff = differenceInDays(todayStart, wDate);

          // Include if within last 6 days + today (0..6)
          if (daysDiff >= 0 && daysDiff < 7) {
            const wVol = w.sets?.reduce((acc: number, s: any) => acc + (s.weight || 0) * (s.reps || 0), 0) || 0;
            vol7d += wVol;

            // Chart: Index 0 = 6 days ago, Index 6 = Today
            // daysDiff 0 (Today) -> Index 6
            // daysDiff 6 (6 days ago) -> Index 0
            const bucketIndex = 6 - daysDiff;
            activityBuckets[bucketIndex] += wVol;
          }
        });

        // Normalize activity for chart (max height 100%)
        const maxDailyVol = Math.max(...activityBuckets, 1);
        const activityData = activityBuckets.map(v => Math.round((v / maxDailyVol) * 100));

        setStats({
          totalWorkouts,
          streak,
          lastSession,
          volume7d: Math.round(vol7d / 1000), // in tons (kinda, actually just kgs/1000)
          activityData,
          userName: profile?.full_name?.split(' ')[0] || 'Athlete'
        });

      } catch (error) {
        console.error('Error loading dashboard:', error);
      } finally {
        setLoading(false);
      }
    }

    loadDashboardData();
  }, [supabase]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.refresh();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <main className="min-h-screen pb-24 p-4 space-y-6">
      <header className="flex justify-between items-center pt-4">
        <div>
          <h1 className="text-2xl font-bold">IronLog</h1>
          <p className="text-muted-foreground text-sm">Welcome back, {stats.userName}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" size="icon" onClick={handleSignOut}>
            <LogOut className="h-5 w-5 text-muted-foreground" />
          </Button>
          <div className="h-10 w-10 bg-primary/10 rounded-full flex items-center justify-center">
            <span className="font-bold text-primary">IL</span>
          </div>
        </div>
      </header>

      {/* Quick Start / Resume Card */}
      <Card className={`border-0 shadow-sm ${workoutStatus === 'active' ? 'bg-gradient-to-br from-orange-500/20 to-red-600/20 border-l-4 border-l-orange-500' : 'bg-gradient-to-br from-primary/20 to-secondary/20'}`}>
        <CardContent className="p-6 space-y-4">
          <div>
            <h2 className="text-xl font-bold mb-1 flex items-center gap-2">
              {workoutStatus === 'active' ? (
                <>
                  <span className="relative flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-orange-500"></span>
                  </span>
                  Session Active
                </>
              ) : 'Ready to crush it?'}
            </h2>
            <p className="text-muted-foreground text-sm">
              {workoutStatus === 'active'
                ? 'You have a workout in progress. Get back in there!'
                : 'Start a workout or manage your contexts.'}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Link href="/workout" className="col-span-2">
              <Button
                size="lg"
                className={`w-full text-lg ${workoutStatus === 'active' ? 'bg-orange-600 hover:bg-orange-700 text-white' : ''}`}
              >
                {workoutStatus === 'active' ? (
                  <>Resume Workout <Play className="ml-2 h-5 w-5 fill-current" /></>
                ) : (
                  <>Start Workout <ArrowRight className="ml-2 h-5 w-5" /></>
                )}
              </Button>
            </Link>
            {workoutStatus === 'active' && (
              <Button
                variant="ghost"
                size="sm"
                className="col-span-2 text-muted-foreground w-full h-8"
                onClick={() => setIsDiscardDialogOpen(true)}
              >
                Discard Active Session
              </Button>
            )}
            <Link href="/gyms">
              <Button variant="outline" className="w-full">
                Manage Gyms
              </Button>
            </Link>
            <Link href="/seed">
              <Button variant="secondary" className="w-full">
                Dev Seed
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>

      <Dialog open={isDiscardDialogOpen} onOpenChange={setIsDiscardDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Discard Active Session?</DialogTitle>
            <DialogDescription>
              This will permanently delete the current tracking session. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDiscardDialogOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={() => {
              useWorkoutStore.getState().resetWorkout();
              setIsDiscardDialogOpen(false);
            }}>Yes, Discard</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>



      <Dialog open={isDiscardDialogOpen} onOpenChange={setIsDiscardDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Discard Active Session?</DialogTitle>
            <DialogDescription>
              This will permanently delete the current tracking session. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDiscardDialogOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={() => {
              useWorkoutStore.getState().resetWorkout();
              setIsDiscardDialogOpen(false);
            }}>Yes, Discard</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="grid w-full grid-cols-2 mb-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="routines">Routines</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {/* Stats Overview */}
          <div className="grid grid-cols-2 gap-4">
            <StatsCard icon={Trophy} label="Workouts" value={stats.totalWorkouts.toString()} />
            <StatsCard icon={Flame} label="Streak" value={`${stats.streak} Days`} />
            <StatsCard icon={Calendar} label="Last Session" value={stats.lastSession} />
            <StatsCard icon={Dumbbell} label="Vol (7d)" value={`${stats.volume7d}k`} />
          </div>

          {/* Recent Activity Chart */}
          <div className="bg-card border rounded-lg p-5">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-semibold">Activity (Last 7 Days)</h3>
              <span className="text-xs text-muted-foreground bg-secondary px-2 py-1 rounded">Volume Load</span>
            </div>
            <div className="h-32 flex items-end gap-2">
              {stats.activityData.map((h, i) => (
                <div key={i} className="flex-1 flex flex-col justify-end group relative">
                  <div className="opacity-0 group-hover:opacity-100 absolute -top-8 left-1/2 -translate-x-1/2 bg-popover text-popover-foreground text-[10px] px-2 py-1 rounded shadow-sm whitespace-nowrap transition-opacity">
                    {h}% Max
                  </div>
                  <div
                    className={`w-full rounded-t-sm transition-all duration-500 ease-out ${h > 0 ? 'bg-primary' : 'bg-primary/10'}`}
                    style={{ height: `${Math.max(h, 4)}%` }}
                  ></div>
                </div>
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="routines" className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold">My Routines</h3>
            <Link href="/routines/new">
              <Button size="sm">
                <Plus className="w-4 h-4 mr-2" /> New Routine
              </Button>
            </Link>
          </div>
          <RoutineList onStart={async (routine, gym) => {
            // Fetch history for smart progression
            // This is a bit heavy, we might want to optimize or let the store handle fetching
            // ideally we pass the ENTIRE workout history to the store, but that's already loaded in stats?
            // No, stats only has summary.
            // Let's do a quick fetch of last 50 workouts for context.
            const { data: history } = await supabase.from('workouts').select('*, sets:workout_sets(*)').order('ended_at', { ascending: false }).limit(50);

            useWorkoutStore.getState().startWorkoutFromRoutine(routine, history || [], gym);
            router.push('/workout');
          }} />
        </TabsContent>
      </Tabs>

    </main>
  );
}

function StatsCard({ icon: Icon, label, value }: { icon: any, label: string, value: string }) {
  return (
    <Card>
      <CardContent className="p-4 flex flex-col items-center justify-center text-center space-y-2">
        <Icon className="w-6 h-6 text-muted-foreground" />
        <div className="text-2xl font-bold">{value}</div>
        <div className="text-xs text-muted-foreground uppercase tracking-wider">{label}</div>
      </CardContent>
    </Card>
  )
}
