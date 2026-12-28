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
                        ментального здоровʼя. Наша платформа допоможе знайти потрібну підтримку.
                    </p>
                    <div className="flex gap-4 justify-center">
                        <Button asChild size="lg">
                            <Link to={routes.login}>Почати</Link>
                        </Button>
                    </div>
                </div>
            </section>

            {/* Features Section */}
            <section className="py-20 px-4 bg-white">
                <div className="max-w-6xl mx-auto">
                    <h2 className="text-3xl font-bold text-center mb-12">
                        Чому варто обрати нашу платформу
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                        <Card>
                            <CardHeader>
                                <CardTitle>Професійна спільнота</CardTitle>
                                <CardDescription>
                                    Доступ до сертифікованих психологів
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <p className="text-gray-600">
                                    Працюйте з досвідченими фахівцями, які допоможуть вам досягти
                                    ваших цілей добробуту.
                                </p>
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader>
                                <CardTitle>Безпека та конфіденційність</CardTitle>
                                <CardDescription>Ваша приватність — наш пріоритет</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <p className="text-gray-600">
                                    Усі сесії проходять у захищеному конфіденційному середовищі зі
                                    наскрізним шифруванням для захисту вашої приватності.
                                </p>
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader>
                                <CardTitle>Гнучкий розклад</CardTitle>
                                <CardDescription>
                                    Плануйте сесії у зручний для вас час
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <p className="text-gray-600">
                                    Обирайте час сесій, що підходить до вашого ритму життя, у
                                    зручній системі запису.
                                </p>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </section>

            {/* CTA Section */}
            <section className="py-20 px-4 bg-gray-50">
                <div className="max-w-4xl mx-auto text-center space-y-6">
                    <h2 className="text-3xl font-bold">Готові розпочати свій шлях?</h2>
                    <p className="text-xl text-gray-600">
                        Приєднуйтеся до людей, які вже дбають про своє ментальне здоровʼя разом з
                        нашою платформою.
                    </p>
                    <Button asChild size="lg">
                        <Link to={routes.login}>Почати сьогодні</Link>
                    </Button>
                </div>
            </section>
        </div>
    )
}
