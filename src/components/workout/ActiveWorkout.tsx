'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useWorkoutStore } from '@/store/useWorkoutStore';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Exercise, Gym, WorkoutSet } from '@/types/workout';
import { Plus, Check, MapPin, Save, Wifi, Activity, Users, Loader2, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from "@/components/ui/sheet";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { useGyms, useExercises } from '@/hooks/use-queries';
import { createClient } from '@/lib/supabase/client';
import { toast } from 'sonner';
import { useSearchParams, useRouter } from 'next/navigation';

// HELPERS
const formatTime = (seconds: number) => {
    if (!seconds) return '';
    const m = Math.floor(seconds / 60);
    const s = Math.round(seconds % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
};

const parseTime = (timeStr: string) => {
    if (!timeStr) return 0;
    const parts = timeStr.split(':');
    if (parts.length === 1) return Number(parts[0]) * 60; // Assume minutes if no colon? Or seconds? Let's assume M:S or M.
    // Actually standard input for pace "5:00".
    if (parts.length === 2) {
        return Number(parts[0]) * 60 + Number(parts[1]);
    }
    return 0;
};


export default function ActiveWorkout() {
    const {
        workoutId, gym, exercises, sets, coopContext,
        startWorkout, joinWorkout, addExercise, addSet, updateSet, toggleSetComplete, resetWorkout
    } = useWorkoutStore();

    const { data: gyms, isLoading: isLoadingGyms } = useGyms();
    const { data: allExercises, isLoading: isLoadingExercises } = useExercises();
    const supabase = createClient();

    const searchParams = useSearchParams();
    const router = useRouter();

    const urlCoopMode = searchParams.get('coop');
    const urlLobbyId = searchParams.get('lobbyId');
    const urlRemoteWorkoutId = searchParams.get('workoutId');

    const [isCoop, setIsCoop] = useState(false);
    const [activeLobbyId, setActiveLobbyId] = useState<string | null>(null);
    const [isConnected, setIsConnected] = useState(false);
    const [isFinishing, setIsFinishing] = useState(false);

    useEffect(() => {
        if (urlCoopMode === 'host' && urlLobbyId) {
            setIsCoop(true);
            setActiveLobbyId(urlLobbyId);
        } else if (urlCoopMode === 'join' && urlRemoteWorkoutId) {
            setIsCoop(true);
        } else if (coopContext?.mode) {
            // Restore from store
            setIsCoop(true);
            setActiveLobbyId(coopContext.lobbyId || null);
        }
    }, [urlCoopMode, urlLobbyId, urlRemoteWorkoutId, coopContext]);

    const currentWorkoutId = workoutId || (isCoop ? (urlRemoteWorkoutId || coopContext?.remoteWorkoutId) : null);

    const gymList = gyms || [];

    const [selectedGymId, setSelectedGymId] = useState<string>('');
    const [isExerciseDialogOpen, setIsExerciseDialogOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [newExerciseType, setNewExerciseType] = useState<'strength' | 'cardio'>('strength');

    // MAPPING SEARCH
    const [mappingSearchQuery, setMappingSearchQuery] = useState('');


    // REMOTE STATE
    const [remoteSets, setRemoteSets] = useState<WorkoutSet[]>([]);
    const [userNames, setUserNames] = useState<Record<string, string>>({});

    // MAPPING STATE
    const [exerciseMapping, setExerciseMapping] = useState<Record<string, string>>({});
    const [pendingMappings, setPendingMappings] = useState<any[]>([]);
    const [isMappingDialogOpen, setIsMappingDialogOpen] = useState(false);

    // IDENTITY
    const [isIdentityDialogOpen, setIsIdentityDialogOpen] = useState(false);
    const [identityName, setIdentityName] = useState('');

    useEffect(() => {
        const checkIdentity = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                const { data } = await supabase.from('profiles').select('full_name').eq('id', user.id).single();
                if (!data || !data.full_name || data.full_name === 'Guest') {
                    setIdentityName(user.email?.split('@')[0] || '');
                    setIsIdentityDialogOpen(true);
                }
            }
        };
        if (isCoop || urlCoopMode) checkIdentity();
    }, [isCoop, urlCoopMode]);



    // Mounted check to prevent hydration errors
    const [mounted, setMounted] = useState(false);
    useEffect(() => {
        setMounted(true);
    }, []);





    const handleSaveIdentity = async () => {
        if (!identityName.trim()) return;
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
            await supabase.from('profiles').upsert({ id: user.id, full_name: identityName, updated_at: new Date().toISOString() });
            setIsIdentityDialogOpen(false);
            toast.success('Identity saved!');
        }
    };


    useEffect(() => {
        if (pendingMappings.length > 0 && !isMappingDialogOpen) {
            setIsMappingDialogOpen(true);
        }
    }, [pendingMappings, isMappingDialogOpen]);

    // FETCH NAME HELPER (Batch Version)
    useEffect(() => {
        const fetchMissingProfiles = async () => {
            if (remoteSets.length === 0) return;

            // Identify IDs we don't have names for yet (or are failed/loading)
            const uniqueIds = Array.from(new Set(remoteSets.map(s => s.user_id).filter((id): id is string => !!id)));
            const missingIds = uniqueIds.filter(id => !userNames[id] || userNames[id] === 'Partner' || userNames[id] === 'Loading...');

            if (missingIds.length === 0) return;

            try {
                // Batch fetch
                const { data, error } = await supabase.from('profiles').select('id, full_name, email').in('id', missingIds);

                if (error) {
                    console.error('Batch profile fetch error:', error);
                    return;
                }

                if (data) {
                    const newNames: Record<string, string> = {};
                    data.forEach(p => {
                        newNames[p.id] = p.full_name || p.email?.split('@')[0] || 'Guest';
                    });

                    // Fill in "Partner" for any we missed (e.g. deleted users)
                    missingIds.forEach(id => {
                        if (!newNames[id]) newNames[id] = 'Partner';
                    });

                    setUserNames(prev => ({ ...prev, ...newNames }));
                }
            } catch (e) {
                console.error('Batch fetch exception:', e);
            }
        };

        fetchMissingProfiles();
    }, [remoteSets, supabase]);

    // Legacy single fetcher (safe fallback or for other uses)
    const fetchProfileName = async (userId: string) => {
        // No-op now as batch handles it, but kept to prevent breakages if called elsewhere
    };

    // Add safeguard effect to retry fetching if userNames are missing
    useEffect(() => {
        if (remoteSets.length > 0) {
            const uniqueIds = Array.from(new Set(remoteSets.map(s => s.user_id).filter((id): id is string => !!id)));
            uniqueIds.forEach(id => {
                if (!userNames[id]) fetchProfileName(id);
            });
        }
    }, [remoteSets.length]); // Depend on length changes mostly

    const processRemoteExercise = (remoteEx: any, localLibrary: Exercise[]) => {
        if (exerciseMapping[remoteEx.id]) return;

        const exactIdMatch = localLibrary.find(e => e.id === remoteEx.id);
        if (exactIdMatch) {
            if (!useWorkoutStore.getState().exercises.find(e => e.id === exactIdMatch.id)) {
                addExercise(exactIdMatch);
            }
            setExerciseMapping(prev => ({ ...prev, [remoteEx.id]: exactIdMatch.id }));
            return;
        }

        const nameMatch = localLibrary.find(e => e.name.toLowerCase() === remoteEx.name.toLowerCase());
        if (nameMatch) {
            if (!useWorkoutStore.getState().exercises.find(e => e.id === nameMatch.id)) {
                addExercise(nameMatch);
            }
            setExerciseMapping(prev => ({ ...prev, [remoteEx.id]: nameMatch.id }));
            toast.success(`Synced "${remoteEx.name}" to your "${nameMatch.name}"`);
            return;
        }

        setPendingMappings(prev => {
            if (prev.find(p => p.id === remoteEx.id)) return prev;
            return [...prev, remoteEx];
        });
    };

    useEffect(() => {
        if (!isCoop || !currentWorkoutId) return;

        const channel = supabase.channel(`workout:${currentWorkoutId}`)
            .on('postgres_changes', {
                event: 'INSERT', schema: 'public', table: 'workout_sets',
                filter: `workout_id=eq.${currentWorkoutId}`
            }, (payload) => handleIncomingSet(payload.new as WorkoutSet))
            .on('postgres_changes', {
                event: 'UPDATE', schema: 'public', table: 'workout_sets',
                filter: `workout_id=eq.${currentWorkoutId}`
            }, (payload) => handleIncomingUpdate(payload.new as WorkoutSet))
            .on('postgres_changes', {
                event: 'INSERT', schema: 'public', table: 'workout_exercises',
                filter: `workout_id=eq.${currentWorkoutId}`
            }, (payload) => {
                handleRemoteExerciseInsert(payload.new as any);
            })
            .subscribe((status) => {
                if (status === 'SUBSCRIBED') setIsConnected(true);
            });

        const syncState = async () => {
            const { data: allSets } = await supabase.from('workout_sets').select('*').eq('workout_id', currentWorkoutId);
            if (allSets) {
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    const others = allSets.filter((s: any) => s.user_id !== user.id);
                    setRemoteSets(others);
                    others.forEach((s: any) => fetchProfileName(s.user_id));
                }
            }

            const { data: remoteExs } = await supabase.from('workout_exercises').select('*, exercise:exercises(*)').eq('workout_id', currentWorkoutId);
            if (remoteExs && allExercises) {
                remoteExs.forEach((row: any) => {
                    if (!row.exercise) return;
                    processRemoteExercise(row.exercise, allExercises);
                });
            }
        };

        if (allExercises) {
            syncState();
        }

        return () => {
            supabase.removeChannel(channel);
            setIsConnected(false);
        };
    }, [isCoop, currentWorkoutId, supabase, allExercises]);


    const handleRemoteExerciseInsert = async (payload: { exercise_id: string }) => {
        const { data } = await supabase.from('exercises').select('*').eq('id', payload.exercise_id).single();
        if (data && allExercises) {
            processRemoteExercise(data, allExercises);
        }
    };

    const handleIncomingSet = async (newSet: WorkoutSet) => {
        const { data: { user } } = await supabase.auth.getUser();
        if (user && newSet.user_id === user.id) return;

        setRemoteSets(prev => [...prev, newSet]);
        fetchProfileName(newSet.user_id || ''); // Add fallback empty string if undefined

        const localId = exerciseMapping[newSet.exercise_id];
        // If exact ID (no mapping found), it implies direct match or unmapped
        const finalLocalId = localId || newSet.exercise_id;

        const exName = exercises.find(e => e.id === finalLocalId)?.name || 'New Exercise';
        // Need to be careful accessing state directly in async handler
        const userName = userNames[newSet.user_id || ''] || 'Partner';
        toast.info(`${userName} did set: ${exName} (${newSet.weight}kg)`);
    };

    const handleIncomingUpdate = async (updatedSet: WorkoutSet) => {
        setRemoteSets(prev => prev.map(s => s.id === updatedSet.id ? updatedSet : s));
    };

    // ACTIONS

    const resolveMapping = (remoteEx: any, localEx: Exercise) => {
        setExerciseMapping(prev => ({ ...prev, [remoteEx.id]: localEx.id }));
        if (!exercises.find(e => e.id === localEx.id)) {
            addExercise(localEx);
        }
        setPendingMappings(prev => prev.filter(p => p.id !== remoteEx.id));
        if (pendingMappings.length <= 1) setIsMappingDialogOpen(false);
    };

    const handleCreateAndMap = async (remoteEx: any, isLocalCreation = false) => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { data: newEx } = await supabase.from('exercises').insert({
            user_id: user.id,
            name: remoteEx.name,
            muscle_group: remoteEx.muscle_group || 'Uncategorized',
            type: remoteEx.type || 'strength',
            notes: remoteEx.notes || (isLocalCreation ? '' : 'Imported from Co-op')
        }).select().single();

        if (newEx) {
            if (!isLocalCreation) resolveMapping(remoteEx, newEx);
            else handleAddExercise(newEx);
            toast.success(`Created "${newEx.name}"`);
            setIsExerciseDialogOpen(false);
        } else {
            toast.error('Failed to create exercise');
        }
    };


    const handleStartSession = async (gym: Gym) => {
        if (isCoop) {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            if (urlCoopMode === 'host') {
                try {
                    const { data: w, error } = await supabase.from('workouts').insert({
                        user_id: user.id,
                        gym_id: gym.id,
                        name: `${gym.name} Co-op`,
                        status: 'active',
                        started_at: new Date().toISOString()
                    }).select().single();
                    if (error || !w) throw error;
                    if (activeLobbyId) await supabase.from('lobbies').update({ active_workout_id: w.id }).eq('id', activeLobbyId);

                    joinWorkout(w.id, gym, { mode: 'host', lobbyId: activeLobbyId || undefined });
                } catch (e) { console.error(e); alert('Failed to start'); }
            } else {
                if (urlRemoteWorkoutId) {
                    joinWorkout(urlRemoteWorkoutId, gym, {
                        mode: 'join',
                        remoteWorkoutId: urlRemoteWorkoutId
                    });
                }
            }

        } else {
            startWorkout(gym);
        }
    };

    const getCanonicalId = (localId: string) => {
        // Reverse Look-up: Find RemoteID (Key) where Value === localId
        const remoteId = Object.keys(exerciseMapping).find(key => exerciseMapping[key] === localId);
        return remoteId || localId;
    }

    const syncSetToSupabase = async (set: WorkoutSet) => {
        if (!isCoop) return;
        const { user } = (await supabase.auth.getUser()).data;

        // REVERSE MAP: Send "Shared ID" not "Local ID"
        const remoteExerciseId = getCanonicalId(set.exercise_id);

        await supabase.from('workout_sets').upsert({
            ...set,
            exercise_id: remoteExerciseId,
            user_id: user?.id,
            created_at: new Date().toISOString()
        });
    };

    const handleAddExercise = async (ex: Exercise) => {
        addExercise(ex);
        setIsExerciseDialogOpen(false);

        // Auto-add first set
        handleAddSet(ex.id);

        if (isCoop && currentWorkoutId) {
            await supabase.from('workout_exercises').insert({
                workout_id: currentWorkoutId,
                exercise_id: ex.id
            });
        }
    }

    const handleAddSet = (exerciseId: string) => {
        addSet(exerciseId);
        setTimeout(() => {
            const sets = useWorkoutStore.getState().sets;
            const newSet = sets[sets.length - 1];
            if (newSet && newSet.exercise_id === exerciseId && isCoop) {
                syncSetToSupabase(newSet);
            }
        }, 50);
    };

    const handleFinish = async () => {
        if (isFinishing) return;
        setIsFinishing(true);

        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        // COLLECT PARTNERS
        // Use a Set to unique-ify, filter out self
        const uniquePartnerIds = Array.from(new Set(remoteSets.map(s => s.user_id).filter(id => id && id !== user.id)));
        const partnerNames: string[] = [];
        for (const id of uniquePartnerIds) {
            // Ensure we have the name
            if (id && !userNames[id]) await fetchProfileName(id);
            if (id && userNames[id] && userNames[id] !== 'Partner' && userNames[id] !== 'Loading...') {
                partnerNames.push(userNames[id]);
            }
        }

        const partnersArray = partnerNames.length > 0 ? partnerNames : null;

        if (isCoop && currentWorkoutId) {
            if (coopContext?.mode === 'host' || urlCoopMode === 'host') {
                // Host Closes - Update the main record
                await supabase.from('workouts').update({
                    status: 'completed',
                    ended_at: new Date().toISOString(),
                    partners: partnersArray
                }).eq('id', currentWorkoutId);
            } else {
                // Guest Clones - Create new record
                const { data: newPersonalWorkout } = await supabase.from('workouts').insert({
                    user_id: user.id,
                    gym_id: gym?.id,
                    name: `${gym?.name} Co-op Session`,
                    status: 'completed',
                    started_at: new Date().toISOString(),
                    ended_at: new Date().toISOString(),
                    partners: partnersArray
                }).select().single();

                if (newPersonalWorkout && sets.length > 0) {
                    const mySets = sets.map(s => ({
                        workout_id: newPersonalWorkout.id,
                        user_id: user.id,
                        exercise_id: s.exercise_id,
                        gym_id: gym?.id,
                        set_number: s.set_number,
                        weight: s.weight,
                        reps: s.reps,
                        distance: s.distance || 0,
                        duration: s.duration || 0,
                        completed_at: s.completed_at
                    }));
                    await supabase.from('workout_sets').insert(mySets);
                }
            }
            resetWorkout();
            router.push('/history');
        } else {
            if (!workoutId || !gym) return;
            try {
                const { data: w } = await supabase.from('workouts').insert({
                    user_id: user.id,
                    gym_id: gym.id,
                    name: `${gym.name} Session`,
                    status: 'completed',
                    started_at: new Date().toISOString(),
                    ended_at: new Date().toISOString(),
                }).select().single();

                if (w && sets.length > 0) {
                    const setsToInsert = sets.map(s => ({
                        workout_id: w.id,
                        user_id: user.id,
                        exercise_id: s.exercise_id,
                        gym_id: gym.id,
                        set_number: s.set_number,
                        weight: s.weight || 0,
                        reps: s.reps || 0,
                        distance: s.distance || 0,
                        duration: s.duration || 0,
                        completed_at: s.completed_at
                    }));
                    await supabase.from('workout_sets').insert(setsToInsert);
                }
                resetWorkout();
                router.push('/history');
            } catch (e) { console.error(e); alert('Error saving'); }
        }
        setIsFinishing(false);
    }

    useEffect(() => {
        if (gymList.length > 0 && !selectedGymId) {
            setSelectedGymId(gymList[0].id);
        }
    }, [gymList, selectedGymId]);

    const availableExercises = (allExercises || []).filter(
        (e) => !exercises.find((active) => active.id === e.id)
    ).filter((e) =>
        e.name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    // --- RENDER ---

    if (!workoutId) {
        if (isLoadingGyms) return <div className="flex h-screen items-center justify-center"><Loader2 className="animate-spin" /></div>;
        return (
            <div className="flex flex-col items-center justify-center min-h-screen p-4 space-y-6 bg-background">
                <h1 className="text-3xl font-bold tracking-tight">
                    {isCoop ? 'Start Co-op Session' : 'Start Workout'}
                </h1>
                {isCoop && <div className="text-blue-500 flex items-center gap-1 font-mono text-sm"><Wifi className="h-4 w-4" /> Co-op Mode Enabled</div>}

                {/* IDENTITY CHECK FOR HOST/STARTER */}
                <div className="w-full max-w-sm space-y-4">
                    {gymList.length === 0 ? (
                        <div className="text-center p-6 border border-dashed rounded-lg bg-secondary/50">
                            <p className="text-muted-foreground mb-4">No gyms found.</p>
                        </div>
                    ) : (
                        <>
                            <label className="text-sm font-medium text-muted-foreground">Select Gym Context</label>
                            <div className="grid grid-cols-1 gap-3">
                                {gymList.map((g) => (
                                    <Button
                                        key={g.id}
                                        variant={selectedGymId === g.id ? 'default' : 'outline'}
                                        className="justify-start h-14 text-lg"
                                        onClick={() => setSelectedGymId(g.id)}
                                    >
                                        <MapPin className="mr-2 h-5 w-5" />
                                        {g.name}
                                    </Button>
                                ))}
                            </div>
                            <Button
                                size="lg" className="w-full text-xl mt-8" disabled={!selectedGymId}
                                onClick={() => handleStartSession(gymList.find(g => g.id === selectedGymId)!)}
                            >
                                {isCoop && (urlCoopMode === 'join' || coopContext?.mode === 'join') ? 'Join Session' : 'Start Session'}
                            </Button>
                        </>
                    )}
                </div>



                {/* IDENTITY DIALOG */}
                <Dialog open={isIdentityDialogOpen} onOpenChange={setIsIdentityDialogOpen}>
                    <DialogContent>
                        <DialogHeader><DialogTitle>Enter Your Name</DialogTitle></DialogHeader>
                        <p className="text-sm text-muted-foreground">We need a name to display to your partners.</p>
                        <Input value={identityName} onChange={e => setIdentityName(e.target.value)} placeholder="Display Name (e.g. Lukas)" />
                        <Button onClick={handleSaveIdentity} disabled={!identityName.trim()}>Save & Continue</Button>
                    </DialogContent>
                </Dialog>
            </div>
        );
    }

    const currentMapping = pendingMappings[0];

    return (
        <div className="pb-32 pt-4 px-4 max-w-md mx-auto space-y-6">
            <div className="flex items-center justify-between sticky top-0 z-10 bg-background/80 backdrop-blur-md py-2 -mx-4 px-4 border-b">
                <div>
                    <h2 className="text-xl font-bold flex items-center gap-2">
                        Active Session
                        {isCoop && isConnected && <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />}
                    </h2>
                    <div className="flex items-center text-muted-foreground text-xs">
                        <MapPin className="w-3 h-3 mr-1" />
                        {gym?.name}
                    </div>
                </div>
                <div className="flex gap-2">
                    <Button size="sm" variant="destructive" className="text-xs h-8" onClick={() => {
                        if (confirm('Discard session?')) {
                            resetWorkout();
                            router.push('/');
                        }
                    }}>Stop</Button>
                    <Button size="sm" variant="default" className="text-xs h-8" onClick={handleFinish} disabled={isFinishing}>
                        {isFinishing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3 mr-1" />} Finish
                    </Button>
                </div>
            </div>

            <Dialog open={isIdentityDialogOpen} onOpenChange={setIsIdentityDialogOpen}>
                <DialogContent>
                    <DialogHeader><DialogTitle>Enter Your Name</DialogTitle></DialogHeader>
                    <p className="text-sm text-muted-foreground">We need a name to display to your partners.</p>
                    <Input value={identityName} onChange={e => setIdentityName(e.target.value)} placeholder="Display Name (e.g. Lukas)" />
                    <Button onClick={handleSaveIdentity} disabled={!identityName.trim()}>Save & Continue</Button>
                </DialogContent>
            </Dialog>


            {/* MAPPING DIALOG */}
            <Dialog open={isMappingDialogOpen} onOpenChange={(open) => {
                if (!open && currentMapping) setPendingMappings(prev => prev.slice(1));
                setIsMappingDialogOpen(open);
                setMappingSearchQuery(''); // Reset search
            }}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>New Partner Exercise</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                        <div className="p-4 bg-secondary/30 rounded-lg">
                            <p className="font-semibold text-lg text-center">{currentMapping?.name}</p>
                            <p className="text-xs text-center text-muted-foreground">{currentMapping?.muscle_group || 'Uncategorized'}</p>
                        </div>
                        <p className="text-sm text-muted-foreground text-center">
                            Map to your library or create new.
                        </p>

                        {/* SEARCH BAR (NEW) */}
                        <Input
                            placeholder="Search your exercises..."
                            value={mappingSearchQuery}
                            onChange={(e) => setMappingSearchQuery(e.target.value)}
                        />

                        <div className="space-y-2 max-h-[30vh] overflow-y-auto">
                            {(allExercises || []).filter(e => e.name.toLowerCase().includes(mappingSearchQuery.toLowerCase())).map(e => (
                                <Button key={e.id} variant="outline" className="w-full justify-between" onClick={() => resolveMapping(currentMapping, e)}>
                                    {e.name}
                                    <span className="text-xs text-muted-foreground ml-2">Map</span>
                                </Button>
                            ))}
                        </div>
                        <div className="pt-2 border-t">
                            <Button className="w-full" onClick={() => handleCreateAndMap(currentMapping)}>
                                <Plus className="mr-2 h-4 w-4" />
                                Create New "{currentMapping?.name}"
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            <AnimatePresence mode="popLayout">
                {exercises.map((exercise) => (
                    <motion.div key={exercise.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -100 }} layout>
                        <ExerciseCard
                            exercise={exercise}
                            sets={sets.filter(s => s.exercise_id === exercise.id)}
                            // FILTER CHECK:
                            // Check if current card (exercise.id) matches the Mapped Local ID of the remote set.
                            // OR if the set's ID is the exercise ID directly (e.g. host).
                            // ALSO: userNames is passed to show identity.
                            remoteSets={remoteSets.filter(s =>
                                exerciseMapping[s.exercise_id] === exercise.id || s.exercise_id === exercise.id
                            )}
                            userNames={userNames}
                            isCoop={isCoop}
                            onAddSet={() => handleAddSet(exercise.id)}
                            onUpdateSet={(id: string, updates: any) => {
                                updateSet(id, updates);
                                if (isCoop) {
                                    const fullSet = sets.find(s => s.id === id);
                                    if (fullSet) syncSetToSupabase({ ...fullSet, ...updates });
                                }
                            }}
                            onToggleSet={(id: string) => {
                                toggleSetComplete(id);

                                if (isCoop) {
                                    setTimeout(() => {
                                        const updated = useWorkoutStore.getState().sets.find(s => s.id === id);
                                        if (updated) syncSetToSupabase(updated);
                                    }, 50);
                                }
                            }}
                        />
                    </motion.div>
                ))}
            </AnimatePresence>

            <Dialog open={isExerciseDialogOpen} onOpenChange={setIsExerciseDialogOpen}>
                <DialogTrigger asChild>
                    <Button variant="outline" className="w-full h-14 border-dashed text-lg font-medium">
                        <Plus className="mr-2 h-5 w-5" /> Add Exercise
                    </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-md top-[20%] translate-y-0">
                    <DialogHeader><DialogTitle>Add Exercise</DialogTitle></DialogHeader>
                    <div className="grid gap-2 pt-4">
                        <Input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Search..." />

                        {/* TYPE FILTER / SWITCHER (Always Visible) */}
                        <div className="flex gap-2">
                            <Button
                                size="sm"
                                variant={newExerciseType === 'strength' ? 'default' : 'outline'}
                                onClick={() => setNewExerciseType('strength')}
                                className="flex-1"
                            >
                                Strength
                            </Button>
                            <Button
                                size="sm"
                                variant={newExerciseType === 'cardio' ? 'default' : 'outline'}
                                onClick={() => setNewExerciseType('cardio')}
                                className="flex-1"
                            >
                                Cardio / Run
                            </Button>
                        </div>

                        <div className="max-h-[50vh] overflow-y-auto space-y-1">
                            {/* CREATE NEW BUTTON */}
                            {searchQuery && (
                                <Button variant="secondary" className="w-full mb-3 justify-start border-l-4 border-primary" onClick={() => handleCreateAndMap({ name: searchQuery, muscle_group: 'Uncategorized', type: newExerciseType }, true)}>
                                    <Plus className="mr-2 h-4 w-4" />
                                    Create "{searchQuery}" as {newExerciseType === 'cardio' ? 'Cardio' : 'Strength'}
                                </Button>
                            )}

                            {/* FILTERED LIST */}
                            {availableExercises
                                .filter(e => (e.type || 'strength') === newExerciseType)
                                .map(e => (
                                    <Button key={e.id} variant="ghost" className="w-full justify-start" onClick={() => handleAddExercise(e)}>
                                        <span className="flex-1 text-left">{e.name}</span>
                                        <span className="text-xs text-muted-foreground">{e.muscle_group}</span>
                                    </Button>
                                ))}

                            {availableExercises.filter(e => (e.type || 'strength') === newExerciseType).length === 0 && !searchQuery && (
                                <p className="text-sm text-center text-muted-foreground py-8">No {newExerciseType} exercises found.</p>
                            )}
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}

function ExerciseCard({ exercise, sets, remoteSets, userNames, isCoop, onAddSet, onUpdateSet, onToggleSet }: any) {
    // 1. GROUP SETS BY USER
    const groupedSets = React.useMemo(() => {
        if (!remoteSets) return {};
        const groups: Record<string, any[]> = {};
        remoteSets.forEach((s: any) => {
            if (!groups[s.user_id]) groups[s.user_id] = [];
            groups[s.user_id].push(s);
        });
        return groups;
    }, [remoteSets]);

    return (
        <Card className="mb-4 overflow-hidden border-0 shadow-sm bg-card/50">
            <CardHeader className="pb-2 bg-gradient-to-r from-secondary/50 to-transparent flex flex-row justify-between items-center">
                <CardTitle className="text-lg">{exercise.name}</CardTitle>
                {isCoop && remoteSets && remoteSets.length > 0 && (
                    <Sheet>
                        <SheetTrigger asChild>
                            <Button size="icon" variant="ghost" className="h-8 w-8 text-blue-500 relative">
                                <Activity className="h-5 w-5" />
                                <span className="absolute -top-1 -right-1 flex h-3 w-3">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-3 w-3 bg-blue-500"></span>
                                </span>
                            </Button>
                        </SheetTrigger>
                        <SheetContent side="bottom" className="h-[60vh] overflow-y-auto">
                            <SheetHeader className="mb-4 text-left">
                                <SheetTitle>Partner Activity: {exercise.name}</SheetTitle>
                            </SheetHeader>
                            <div className="space-y-6">
                                {Object.keys(groupedSets).map((userId) => (
                                    <div key={userId} className="space-y-2">
                                        <h3 className="text-sm font-semibold text-blue-500 flex items-center gap-2">
                                            <Users className="w-4 h-4" />
                                            {userNames[userId] || 'Loading Partner...'}
                                        </h3>
                                        <div className="grid gap-2">
                                            {groupedSets[userId].sort((a: any, b: any) => a.set_number - b.set_number).map((s: any, i: number) => (
                                                <div key={i} className="flex justify-between items-center bg-secondary/20 p-3 rounded-md border border-transparent hover:border-blue-500/20 transition-colors">
                                                    <div className="flex items-center gap-3">
                                                        <span className="font-mono text-sm text-muted-foreground w-6">#{s.set_number}</span>
                                                        <span className="font-bold text-lg">{s.weight}<span className="text-xs font-normal text-muted-foreground ml-0.5">kg</span></span>
                                                    </div>
                                                    <div className="flex items-center gap-4">
                                                        <span className="font-medium">{s.reps} <span className="text-xs text-muted-foreground">reps</span></span>
                                                        {s.completed_at ? <Check className="h-4 w-4 text-green-500" /> : <div className="w-4" />}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </SheetContent>
                    </Sheet>
                )}
            </CardHeader>
            <CardContent className="pt-4 space-y-1">
                {/* Header Row */}
                <div className="grid grid-cols-[1.5rem_2rem_1fr_1fr_2rem] gap-2 mb-2 text-xs font-semibold text-muted-foreground px-2">
                    <div className="text-center"></div>
                    <div className="text-center">#</div>
                    <div className="text-center">{exercise.type === 'cardio' ? 'KM' : 'KG'}</div>
                    <div className="text-center">{exercise.type === 'cardio' ? 'PACE' : 'REPS'}</div>
                    <div className="text-center">✓</div>
                </div>

                <div className="space-y-2">
                    {sets.map((set: any, idx: number) => {
                        // Styling based on Set Type
                        let rowBg = set.completed_at ? "bg-green-500/10" : "bg-secondary/20";
                        let borderColor = "border-transparent";
                        let typeIndicator = null;

                        switch (set.set_type) {
                            case 'warmup':
                                rowBg = set.completed_at ? "bg-yellow-500/10" : "bg-yellow-500/5";
                                borderColor = "border-yellow-500/30";
                                typeIndicator = <span className="text-[10px] font-bold text-yellow-500 uppercase rotate-[-90deg]">W</span>;
                                break;
                            case 'dropset':
                                rowBg = set.completed_at ? "bg-orange-500/10" : "bg-orange-500/5";
                                borderColor = "border-orange-500/30";
                                typeIndicator = <span className="text-[10px] font-bold text-orange-500 uppercase rotate-[-90deg]">D</span>;
                                break;
                            case 'failure':
                                rowBg = set.completed_at ? "bg-red-500/10" : "bg-red-500/5";
                                borderColor = "border-red-500/30";
                                typeIndicator = <span className="text-[10px] font-bold text-red-500 uppercase rotate-[-90deg]">F</span>;
                                break;
                        }

                        // CARDIO LOGIC
                        const isCardio = exercise.type === 'cardio';

                        // Calculate Pace for display: Duration (s) / Distance (km) = Pace (s/km)
                        const paceVal = (isCardio && set.duration && set.distance)
                            ? formatTime(set.duration / set.distance)
                            : '';

                        return (
                            <div key={set.id} className={cn("grid grid-cols-[1.5rem_2rem_1fr_1fr_2rem] gap-2 items-center p-2 rounded-md border transition-colors", rowBg, borderColor)}>

                                {/* Set Type Selector Trigger */}
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <button className="h-full w-full flex items-center justify-center hover:bg-black/5 rounded cursor-pointer outline-none">
                                            {typeIndicator || <div className="w-1 h-1 rounded-full bg-muted-foreground/30" />}
                                        </button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="start">
                                        <DropdownMenuItem onClick={() => onUpdateSet(set.id, { set_type: 'normal' })}>Normal</DropdownMenuItem>
                                        <DropdownMenuItem onClick={() => onUpdateSet(set.id, { set_type: 'warmup' })} className="text-yellow-500 focus:text-yellow-500">Warmup</DropdownMenuItem>
                                        <DropdownMenuItem onClick={() => onUpdateSet(set.id, { set_type: 'dropset' })} className="text-orange-500 focus:text-orange-500">Dropset</DropdownMenuItem>
                                        <DropdownMenuItem onClick={() => onUpdateSet(set.id, { set_type: 'failure' })} className="text-red-500 focus:text-red-500">Failure</DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>

                                <div className="text-center font-bold text-sm text-muted-foreground">{set.set_number || idx + 1}</div>

                                {isCardio ? (
                                    <>
                                        {/* DISTANCE INPUT */}
                                        <input type="number" className="bg-transparent text-center font-mono text-lg font-bold w-full border-b border-transparent focus:border-primary focus:outline-none"
                                            value={set.distance || ''}
                                            onChange={(e) => {
                                                const newDist = Number(e.target.value);
                                                // If we have a pace (derived), keep it? 
                                                // Actually let's assume if they change distance, they want to recalculate duration based on existing pace (if any) or just reset?
                                                // Ideally: Duration = NewDist * OldPace.
                                                // Current Pace = set.duration / set.distance
                                                let newDuration = set.duration;
                                                if (set.distance && set.duration) {
                                                    const currentPace = set.duration / set.distance;
                                                    newDuration = currentPace * newDist;
                                                }
                                                onUpdateSet(set.id, { distance: newDist, duration: newDuration });
                                            }}
                                            placeholder="km" />

                                        {/* PACE INPUT (MM:SS) */}
                                        <input type="text" className="bg-transparent text-center font-mono text-lg font-bold w-full border-b border-transparent focus:border-primary focus:outline-none"
                                            value={paceVal}
                                            onChange={(e) => {
                                                const paceSecs = parseTime(e.target.value);
                                                // Duration = Pace * Distance
                                                const dist = set.distance || 0;
                                                onUpdateSet(set.id, { duration: paceSecs * dist });
                                            }}
                                            placeholder="min/km" />
                                    </>
                                ) : (
                                    <>
                                        {/* WEIGHT INPUT */}
                                        <input type="number" className="bg-transparent text-center font-mono text-lg font-bold w-full border-b border-transparent focus:border-primary focus:outline-none"
                                            value={set.weight || ''} onChange={(e) => onUpdateSet(set.id, { weight: Number(e.target.value) })} placeholder="-" />
                                        {/* REPS INPUT */}
                                        <input type="number" className="bg-transparent text-center font-mono text-lg font-bold w-full border-b border-transparent focus:border-primary focus:outline-none"
                                            value={set.reps || ''} onChange={(e) => onUpdateSet(set.id, { reps: Number(e.target.value) })} placeholder="-" />
                                    </>
                                )}

                                <div className="flex justify-center">
                                    <Button size="icon" variant={set.completed_at ? "default" : "secondary"} className={cn("h-8 w-8 rounded-full shadow-sm", set.completed_at && "bg-green-600 hover:bg-green-700")}
                                        onClick={() => onToggleSet(set.id)}><Check className="w-4 h-4" /></Button>
                                </div>
                            </div>
                        );
                    })}
                </div>
                <Button variant="ghost" size="sm" className="w-full mt-2" onClick={onAddSet}><Plus className="w-4 h-4 mr-1" /> Add Set</Button>
            </CardContent>
        </Card>
    )
}
