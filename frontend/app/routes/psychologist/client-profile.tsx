import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
    Phone,
    MessageSquare,
    Instagram,
    Mail,
    Calendar,
    History,
    TrendingUp,
    ArrowRight,
    ArrowLeft,
    UserMinus,
} from 'lucide-react'
import { toast } from 'sonner'
import { useNavigate } from 'react-router'
import { SessionForm } from '@/components/SessionForm'
import { ActionsSection, ActionItem } from '@/components/ActionsSection'
import { ConfirmAction } from '~/components/common/ConfirmAction'
import { ContactItem } from '~/components/common/ContactItem'
import { Loading } from '~/components/common/Loading'
import { formatAppDate } from '~/utils/utils'
import { clientService } from '~/services/client.service'
import { useCreateAppointment } from '~/hooks/useCreateAppointment'
import { useCurrentClient } from '~/hooks/useCurrentClient'
import { nextSameWeekdayOccurrence } from '~/utils/next-occurrence'
import { routes } from '~/lib/routes'

type ClientProfileProps = {
    params: {
        clientId: string
    }
}

export default function ClientProfile({ params }: ClientProfileProps) {
    const navigate = useNavigate()
    const { handleCreate: handleAddSession, isCreating: isCreatingAppointment } =
        useCreateAppointment()
    const client = useCurrentClient()

    if (!client) return <Loading />

    const copyToClipboard = (text: string, label: string) => {
        navigator.clipboard.writeText(text)
        toast.success(`${label}: скопійовано в буфер обміну.`)
    }

    const handleRemoveClient = async () => {
        try {
            await clientService.deleteForPsycho(client.id)
            navigate(routes.psycho.clients)
        } catch {
            toast.error('Не вдалося видалити клієнта. Спробуйте ще раз.')
        }
    }

    return (
        <>
            <div className="grid gap-4 md:grid-cols-3">
                <Card>
                    <CardHeader>
                        <CardTitle>Дані облікового запису</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-4">
                            <div>
                                <span className="font-medium">Імʼя користувача:</span>{' '}
                                {client.username ?? '-'}
                            </div>
                            <div>
                                <span className="font-medium">Імʼя:</span> {client.name}
                            </div>
                            <div>
                                <span className="font-medium">Дата реєстрації:</span>{' '}
                                {formatAppDate(client.registrationDate)}
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Контактні дані</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <ContactItem
                            icon={<Phone className="h-4 w-4 text-muted-foreground" />}
                            label="Телефон"
                            value={client.phone}
                            type="phone"
                            onCopy={() => copyToClipboard(client.phone ?? '', 'Номер телефону')}
                        />

                        <ContactItem
                            icon={<MessageSquare className="h-4 w-4 text-muted-foreground" />}
                            label="Telegram"
                            value={client.telegram}
                            type="telegram"
                            onCopy={() =>
                                copyToClipboard(client.telegram ?? '', 'Імʼя користувача Telegram')
                            }
                        />

                        <ContactItem
                            icon={<Instagram className="h-4 w-4 text-muted-foreground" />}
                            label="Instagram"
                            value={client.instagram}
                            type="instagram"
                            onCopy={() =>
                                copyToClipboard(
                                    client.instagram ?? '',
                                    'Імʼя користувача Instagram',
                                )
                            }
                        />

                        <ContactItem
                            icon={<Mail className="h-4 w-4 text-muted-foreground" />}
                            label="Електронна пошта"
                            value={client.email}
                            type="email"
                            onCopy={() => copyToClipboard(client.email, 'Адреса електронної пошти')}
                        />
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Статистика сесій</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-4">
                            <div>
                                <span className="font-medium">Усього сесій:</span>{' '}
                                {client.sessionsCount}
                            </div>
                            <div>
                                <span className="font-medium">Остання сесія:</span>{' '}
                                {client.lastAppointment
                                    ? formatAppDate(client.lastAppointment.startTime)
                                    : '-'}
                            </div>
                            <div>
                                <span className="font-medium">Наступна сесія:</span>{' '}
                                {client.nextAppointment
                                    ? formatAppDate(client.nextAppointment.startTime)
                                    : '-'}
                            </div>
                            <div>
                                <span className="font-medium">Усього вражень:</span>{' '}
                                {client.impressionsCount}
                            </div>
                            <div>
                                <span className="font-medium">Усього рекомендацій:</span>{' '}
                                {client.recommendationsCount}
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            <ActionsSection title="Дії">
                <SessionForm
                    mode="add"
                    trigger={
                        <ActionItem
                            icon={<Calendar className="h-6 w-6" />}
                            label="Запланувати сесію"
                        />
                    }
                    initialData={{
                        clientId: params.clientId,
                        ...(client.lastAppointment
                            ? nextSameWeekdayOccurrence(client.lastAppointment)
                            : {}),
                    }}
                    isLoading={isCreatingAppointment}
                    onSubmit={handleAddSession}
                />

                <ActionItem
                    icon={<TrendingUp className="h-6 w-6" />}
                    label="Переглянути прогрес"
                    to={routes.psycho.clientProgress(client.id)}
                />

                {client.lastAppointment && (
                    <ActionItem
                        icon={<ArrowLeft className="h-6 w-6" />}
                        label="Переглянути останню сесію"
                        to={routes.psycho.appointment(client.id, client.lastAppointment.id)}
                        subtext={formatAppDate(client.lastAppointment.startTime)}
                    />
                )}

                <ActionItem
                    icon={<History className="h-6 w-6" />}
                    label="Переглянути історію сесій"
                    to={routes.psycho.clientAppointments(client.id)}
                />

                {client.nextAppointment && (
                    <ActionItem
                        icon={<ArrowRight className="h-6 w-6" />}
                        label="Переглянути наступну сесію"
                        to={routes.psycho.appointment(client.id, client.nextAppointment.id)}
                        subtext={formatAppDate(client.nextAppointment.startTime)}
                    />
                )}

                <ConfirmAction
                    trigger={
                        <ActionItem
                            icon={<UserMinus className="h-6 w-6" />}
                            label="Видалити клієнта"
                            variant="destructive"
                        />
                    }
                    title="Видалити клієнта"
                    description="Клієнта буде видалено з вашого списку. Усі минулі сесії, враження та рекомендації збережуться й залишаться доступними. Після видалення створювати нові сесії для клієнта не можна."
                    confirmText="Видалити"
                    onConfirm={handleRemoveClient}
                />
            </ActionsSection>
        </>
    )
}
