import { Button } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { Link } from 'react-router'
import { routes } from '~/lib/routes'

import type { Route } from './+types/home'

export function meta(_: Route.MetaArgs) {
    return [
        { title: 'Helpsycho — платформа психологічної підтримки' },
        {
            name: 'description',
            content:
                'Спілкуйтеся з професійними психологами та піклуйтеся про своє ментальне здоровʼя.',
        },
    ]
}

export default function Home() {
    return (
        <div className="flex flex-col min-h-screen">
            {/* Hero Section */}
            <section className="flex flex-col items-center justify-center py-20 px-4 bg-gradient-to-b from-gray-50 to-white">
                <div className="max-w-4xl text-center space-y-6">
                    <h1 className="text-5xl font-bold tracking-tight text-gray-900">
                        Ваш шлях до ментального здоровʼя починається тут
                    </h1>
                    <p className="text-xl text-gray-600 max-w-2xl mx-auto">
                        Зверніться до професійних психологів і зробіть перший крок до кращого
                        ментального здоровʼя.
                    </p>
                    <div className="flex gap-4 justify-center">
                        <Button asChild size="lg">
                            <Link to={routes.login}>Почати</Link>
                        </Button>
                    </div>
                </div>
            </section>
        </div>
    )
}
