import {
    HomeIcon,
    UsersIcon,
    CalendarIcon,
    ImageIcon,
    UserIcon,
    MailIcon,
    ActivityIcon,
} from 'lucide-react'
import { useRoleGuard } from './useRoleGuard'
import { routes } from '~/lib/routes'

export type SidebarItem = {
    title: string
    icon: typeof HomeIcon
    href: string
    availableTo: 'client' | 'psycho'
}

export function useSidebarItems(): SidebarItem[] {
    const { userRole } = useRoleGuard(['client', 'psycho'])

    const allItems: SidebarItem[] = [
        {
            title: 'Панель керування',
            icon: HomeIcon,
            href: routes.psycho.root,
            availableTo: 'psycho',
        },
        {
            title: 'Панель керування',
            icon: HomeIcon,
            href: routes.client.root,
            availableTo: 'client',
        },
        {
            title: 'Клієнти',
            icon: UsersIcon,
            href: routes.psycho.clients,
            availableTo: 'psycho',
        },
        {
            title: 'Запрошення',
            icon: MailIcon,
            href: routes.psycho.invitations,
            availableTo: 'psycho',
        },
        {
            title: 'Сесії',
            icon: CalendarIcon,
            href: routes.psycho.appointments,
            availableTo: 'psycho',
        },
        {
            title: 'Асоціативні зображення',
            icon: ImageIcon,
            href: routes.psycho.associativeImages,
            availableTo: 'psycho',
        },
        {
            title: 'Мій профіль',
            icon: UserIcon,
            href: routes.me,
            availableTo: 'client',
        },
        {
            title: 'Сесії',
            icon: CalendarIcon,
            href: routes.client.appointments,
            availableTo: 'client',
        },
        {
            title: 'Прогрес',
            icon: ActivityIcon,
            href: routes.client.progress,
            availableTo: 'client',
        },
    ]

    return allItems.filter((item) => item.availableTo === userRole)
}
