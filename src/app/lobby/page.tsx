'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Loader2, Users, ArrowRight, Copy } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useWorkoutStore } from '@/store/useWorkoutStore';

export default function LobbyPage() {
    const [status, setStatus] = useState<'menu' | 'hosting' | 'joining' | 'waiting'>('menu');
    const [lobbyCode, setLobbyCode] = useState('');
    const [lobbyId, setLobbyId] = useState('');
    const [members, setMembers] = useState<any[]>([]);
    const [userId, setUserId] = useState('');
    const [isHost, setIsHost] = useState(false);

    const supabase = createClient();
    const router = useRouter();
    const { startWorkout } = useWorkoutStore();

    // Get current user on mount
    useEffect(() => {
        supabase.auth.getUser().then(({ data }) => {
            if (data.user) setUserId(data.user.id);
        });
    }, []);

    // --- Realtime Subscription ---
    useEffect(() => {
        if (status !== 'waiting' || !lobbyId) return;

        // 1. Subscribe to Lobby Changes (e.g. Host starts workout)
        const lobbyChannel = supabase.channel(`lobby:${lobbyId}`)
            .on('postgres_changes', {
                event: 'UPDATE',
                schema: 'public',
                table: 'lobbies',
                filter: `id=eq.${lobbyId}`
            }, (payload) => {
                console.log('Lobby updated:', payload);
                const newData = payload.new as any;
                if (newData.active_workout_id) {
                    // Workout Started! 
                    handleGameStart(newData.active_workout_id);
                }
            })
            .subscribe();

        // 2. Subscribe to Members (Join/Leave) -> Simplified: Poll or just presence? 
        // For now let's just use Presence or polling. 
        // Let's use simple polling for members list for MVP robustness, 
        // or PostgreSQL changes on lobby_members.
        const memberChannel = supabase.channel(`members:${lobbyId}`)
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'lobby_members',
                filter: `lobby_id=eq.${lobbyId}`
            }, () => {
                fetchMembers();
            })
            .subscribe();

        fetchMembers();

        return () => {
            supabase.removeChannel(lobbyChannel);
            supabase.removeChannel(memberChannel);
        };
    }, [status, lobbyId]);

    const fetchMembers = async () => {
        const { data } = await supabase
            .from('lobby_members')
            .select('user_id') // We ideally want profiles(username)
            .eq('lobby_id', lobbyId);

        // For MVP just showing count or IDs. 
        // Ideally we join profiles.
        if (data) setMembers(data);
    };

    const handleCreateLobby = async () => {
        // Generate 4 digit code
        const code = Math.floor(1000 + Math.random() * 9000).toString();

        const { data: lobby, error } = await supabase
            .from('lobbies')
            .insert({
                host_id: userId,
                code,
                is_active: true
            })
            .select()
            .single();

        if (error) {
            alert('Error creating lobby: ' + error.message);
            return;
        }

        // Join as member
        await joinLobbyAsMember(lobby.id);

        setLobbyId(lobby.id);
        setLobbyCode(code);
        setIsHost(true);
        setStatus('waiting');
    };

    const handleJoinLobby = async () => {
        if (!lobbyCode) return;

        // Find lobby
        const { data: lobby, error } = await supabase
            .from('lobbies')
            .select('id, host_id')
            .eq('code', lobbyCode)
            .eq('is_active', true)
            .single();

        if (error || !lobby) {
            alert('Lobby not found or inactive.');
            return;
        }

        await joinLobbyAsMember(lobby.id);

        setLobbyId(lobby.id);
        setIsHost(lobby.host_id === userId);
        setStatus('waiting');
    };

    const joinLobbyAsMember = async (lId: string) => {
        // Check if already member
        const { error } = await supabase.from('lobby_members').insert({
            lobby_id: lId,
            user_id: userId
        });
        // Ignore duplicate key error (already joined)
    };

    const handleGameStart = async (remoteWorkoutId: string) => {
        // 1. Fetch workout details (to get gym)
        const { data: bgWorkout } = await supabase
            .from('workouts')
            .select('*, gym:gyms(*)')
            .eq('id', remoteWorkoutId)
            .single();

        if (!bgWorkout) return;

        // 2. Hydrate local store
        // We need a way to "Join" a workout in store without creating a new ID.
        // I'll assume startWorkout can accept an ID or we manually set state.
        // Need to update useWorkoutStore to accept existing session.

        // Hack for now: Manually set state via store (need to expose a join action?)
        // Actually startWorkout generates a new ID.
        // We will perform a "Join" action.
        // For now, let's just alert.
        alert(`Starting Co-op Session: ${bgWorkout.name}`);
        router.push(`/workout?coop=join&workoutId=${remoteWorkoutId}`);

        // Ideally: 
        // joinWorkout(bgWorkout.id, bgWorkout.gym);
    };

    const onHostStartWrapper = async () => {
        // Host Logic:
        // 1. Create Workout (like normally) or select one?
        // Let's say we create a new one "Co-op Session".
        router.push('/workout?coop=host&lobbyId=' + lobbyId);
        // The ActiveWorkout component will handle the actual DB creation and update the lobby.
    };

    if (status === 'waiting') {
        return (
            <div className="flex flex-col items-center justify-center min-h-screen p-4 space-y-8 bg-background">
                <div className="text-center space-y-2">
                    <h1 className="text-4xl font-black tracking-tighter">{lobbyCode}</h1>
                    <p className="text-muted-foreground">Share this code with your gym bros</p>
                </div>

                <Card className="w-full max-w-sm">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Users className="w-5 h-5" /> Members ({members.length})
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ul className="space-y-2">
                            {members.map((m, i) => (
                                <li key={i} className="flex items-center gap-2 text-sm">
                                    <div className="w-2 h-2 rounded-full bg-green-500" />
                                    User {m.user_id.slice(0, 4)}...
                                </li>
                            ))}
                        </ul>
                    </CardContent>
                </Card>

                {isHost ? (
                    <Button size="lg" className="w-full max-w-sm text-lg animate-pulse" onClick={onHostStartWrapper}>
                        Start Workout <ArrowRight className="ml-2" />
                    </Button>
                ) : (
                    <div className="flex items-center gap-2 text-muted-foreground animate-pulse">
                        <Loader2 className="animate-spin" /> Waiting for host...
                    </div>
                )}
            </div>
        );
    }

    return (
        <div className="flex flex-col items-center justify-center min-h-screen p-4 space-y-6 bg-background">
            <h1 className="text-3xl font-bold">Lobby</h1>

            <div className="w-full max-w-sm grid gap-4">
                <Button size="lg" className="h-20 text-xl" onClick={handleCreateLobby}>
                    Create Lobby
                </Button>

                <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                        <span className="w-full border-t" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                        <span className="bg-background px-2 text-muted-foreground">Or join with code</span>
                    </div>
                </div>

                <div className="flex gap-2">
                    <Input
                        placeholder="1234"
                        className="h-14 text-center text-lg tracking-widest"
                        maxLength={4}
                        value={lobbyCode}
                        onChange={(e) => setLobbyCode(e.target.value)}
                    />
                    <Button size="lg" className="h-14" onClick={handleJoinLobby}>
                        Join
                    </Button>
                </div>
            </div>
        </div>
    );
}
