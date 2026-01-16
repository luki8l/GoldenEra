'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Trash2, Plus, GripVertical, Copy } from 'lucide-react';
import { Exercise } from '@/types/workout';

export type TargetSet = {
    type: 'normal' | 'warmup' | 'failure' | 'dropset';
    reps?: string; // string input for ease
    weight?: string; // optional percentage or target
};

interface RoutineBuilderExerciseCardProps {
    exercise: Exercise;
    sets: TargetSet[];
    onSetsChange: (sets: TargetSet[]) => void;
    onRemove: () => void;
    index: number;
}

export default function RoutineBuilderExerciseCard({ exercise, sets, onSetsChange, onRemove, index }: RoutineBuilderExerciseCardProps) {

    const addSet = (type: TargetSet['type'] = 'normal') => {
        onSetsChange([...sets, { type, reps: '' }]);
    };

    const updateSet = (idx: number, field: keyof TargetSet, value: string) => {
        const newSets = [...sets];
        newSets[idx] = { ...newSets[idx], [field]: value };
        onSetsChange(newSets);
    };

    const removeSet = (idx: number) => {
        onSetsChange(sets.filter((_, i) => i !== idx));
    };

    const duplicateSet = (idx: number) => {
        const newSets = [...sets];
        newSets.splice(idx + 1, 0, { ...sets[idx] });
        onSetsChange(newSets);
    };

    return (
        <Card className="relative group">
            <CardHeader className="py-3 flex flex-row items-center gap-3">
                <GripVertical className="text-muted-foreground w-5 h-5 cursor-grab active:cursor-grabbing" />
                <CardTitle className="text-base flex-1">{exercise.name}</CardTitle>
                <Button variant="ghost" size="icon" onClick={onRemove} className="text-muted-foreground hover:text-destructive">
                    <Trash2 className="w-4 h-4" />
                </Button>
            </CardHeader>
            <CardContent className="pb-4 space-y-2">
                {sets.map((set, idx) => (
                    <div key={idx} className="flex gap-2 items-center">
                        <span className="text-xs font-mono text-muted-foreground w-4 text-right">{idx + 1}</span>

                        <Select value={set.type} onValueChange={(v) => updateSet(idx, 'type', v)}>
                            <SelectTrigger className="w-[110px] h-8 text-xs">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="warmup">Warmup</SelectItem>
                                <SelectItem value="normal">Working</SelectItem>
                                <SelectItem value="failure">Failure</SelectItem>
                                <SelectItem value="dropset">Drop Set</SelectItem>
                            </SelectContent>
                        </Select>

                        <div className="flex items-center gap-1 flex-1">
                            <span className="text-xs text-muted-foreground">x</span>
                            <Input
                                className="h-8 w-16 text-xs"
                                placeholder="Reps"
                                value={set.reps}
                                onChange={e => updateSet(idx, 'reps', e.target.value)}
                            />
                        </div>

                        <div className="flex gap-1">
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => duplicateSet(idx)}>
                                <Copy className="w-3 h-3" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={() => removeSet(idx)}>
                                <Trash2 className="w-3 h-3" />
                            </Button>
                        </div>
                    </div>
                ))}

                <div className="flex gap-2 mt-2 pt-2 border-t border-dashed">
                    <Button variant="secondary" size="sm" className="w-full h-7 text-xs" onClick={() => addSet('normal')}>
                        <Plus className="w-3 h-3 mr-1" /> Add Set
                    </Button>
                </div>
            </CardContent>
        </Card>
    );
}
