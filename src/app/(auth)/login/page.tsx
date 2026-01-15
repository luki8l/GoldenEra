'use client'

import { useState } from 'react'
import { login, signup } from '../actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from '@/components/ui/card'
import { Dumbbell, Loader2 } from 'lucide-react'
import { useFormStatus } from 'react-dom'

export default function LoginPage() {
    const [isLogin, setIsLogin] = useState(true)
    const [error, setError] = useState<string | null>(null)

    async function handleSubmit(formData: FormData) {
        setError(null)
        const action = isLogin ? login : signup
        const result = await action(formData)
        if (result?.error) {
            setError(result.error)
        }
    }

    return (
        <div className="flex min-h-screen items-center justify-center p-4 bg-background">
            <Card className="w-full max-w-sm border-0 shadow-lg bg-card/80 backdrop-blur-sm">
                <CardHeader className="text-center space-y-2">
                    <div className="mx-auto bg-primary/10 p-3 rounded-full w-fit">
                        <Dumbbell className="w-8 h-8 text-primary" />
                    </div>
                    <CardTitle className="text-2xl font-bold">IronLog</CardTitle>
                    <CardDescription>
                        {isLogin ? 'Welcome back, lifter.' : 'Start your journey.'}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form action={handleSubmit} className="space-y-4">
                        <div className="space-y-2">
                            <Input
                                name="email"
                                type="email"
                                placeholder="Email"
                                required
                                className="h-12 text-lg bg-background/50"
                            />
                        </div>
                        <div className="space-y-2">
                            <Input
                                name="password"
                                type="password"
                                placeholder="Password"
                                required
                                minLength={6}
                                className="h-12 text-lg bg-background/50"
                            />
                        </div>

                        {error && (
                            <div className="text-sm text-red-500 font-medium text-center">
                                {error}
                            </div>
                        )}

                        <SubmitButton isLogin={isLogin} />
                    </form>
                </CardContent>
                <CardFooter className="justify-center">
                    <Button
                        variant="link"
                        onClick={() => {
                            setIsLogin(!isLogin)
                            setError(null)
                        }}
                        className="text-muted-foreground"
                    >
                        {isLogin ? "Need an account? Sign up" : "Have an account? Login"}
                    </Button>
                </CardFooter>
            </Card>
        </div>
    )
}

function SubmitButton({ isLogin }: { isLogin: boolean }) {
    const { pending } = useFormStatus()

    return (
        <Button
            type="submit"
            className="w-full h-12 text-lg font-bold"
            disabled={pending}
        >
            {pending ? <Loader2 className="animate-spin mr-2" /> : null}
            {isLogin ? 'Enter Gym' : 'Create Profile'}
        </Button>
    )
}
