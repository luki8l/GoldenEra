'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { Home, History, Dumbbell, PlayCircle, Activity } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function BottomNav() {
    const pathname = usePathname();

    // Hide on auth pages
    if (pathname.includes('/login')) return null;

    const navItems = [
        { name: 'Home', href: '/', icon: Home },
        { name: 'History', href: '/history', icon: History },
        { name: 'Workout', href: '/workout', icon: PlayCircle }, // Highlight if active?
        { name: 'Exercises', href: '/exercises', icon: Dumbbell },
        { name: 'Stats', href: '/stats', icon: Activity },
    ];

    return (
        <nav className="fixed bottom-0 left-0 right-0 border-t bg-background/95 backdrop-blur z-50 pb-safe">
            <div className="flex justify-around items-center h-16">
                {navItems.map((item) => {
                    const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={cn(
                                "flex flex-col items-center justify-center w-full h-full space-y-1 transition-colors",
                                isActive ? "text-primary" : "text-muted-foreground hover:text-primary/70"
                            )}
                        >
                            <item.icon className={cn("w-6 h-6", isActive && "fill-current/10")} />
                            <span className="text-[10px] font-medium">{item.name}</span>
                        </Link>
                    );
                })}
            </div>
        </nav>
    );
}
