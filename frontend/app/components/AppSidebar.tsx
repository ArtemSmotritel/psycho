import { Link, useLocation, useNavigate } from 'react-router'
import {
    Sidebar,
    SidebarContent,
    SidebarMenu,
    SidebarMenuItem,
    SidebarMenuButton,
    SidebarFooter,
} from '../components/ui/sidebar'
import { useSidebarItems } from '../hooks/useSidebarItems'
import { useAuth } from '../contexts/auth-context'
import { useHasActiveAppointment } from '../hooks/useHasActiveAppointment'
import { Tooltip, TooltipTrigger, TooltipContent } from '../components/ui/tooltip'
import { ConfirmAction } from './common/ConfirmAction'
import { ArrowLeftRight, LogOut } from 'lucide-react'
import { routes } from '~/lib/routes'

export function AppSidebar() {
    const sidebarItems = useSidebarItems()
    const { activeRole, setActiveRole, isAuthenticated, logout } = useAuth()
    const { hasActiveAppointment } = useHasActiveAppointment()
    const navigate = useNavigate()
    const location = useLocation()

    const isOnLiveSession = location.pathname.endsWith('/live')

    const otherRole = activeRole === 'psycho' ? 'client' : 'psycho'
    const otherRoleLabel = activeRole === 'psycho' ? 'Режим клієнта' : 'Режим психолога'

    const handleLogout = async () => {
        await logout()
        navigate(routes.login)
    }

    const handleRoleSwitch = async () => {
        await setActiveRole(otherRole)
        if (otherRole === 'psycho') {
            navigate(routes.psycho.root)
        } else {
            navigate(routes.client.root)
        }
    }

    return (
        <Sidebar collapsible="icon">
            <SidebarContent>
                <SidebarMenu>
                    {sidebarItems.map((item) => (
                        <SidebarMenuItem key={item.title}>
                            {isOnLiveSession ? (
                                <ConfirmAction
                                    trigger={
                                        <SidebarMenuButton
                                            isActive={item.href === location.pathname}
                                        >
                                            <item.icon />
                                            <span>{item.title}</span>
                                        </SidebarMenuButton>
                                    }
                                    title="Залишити сесію?"
                                    description="У вас триває активна сесія. Ви впевнені, що хочете піти зі сторінки?"
                                    confirmText="Залишити"
                                    onConfirm={() => navigate(item.href)}
                                />
                            ) : (
                                <SidebarMenuButton
                                    asChild
                                    isActive={item.href === location.pathname}
                                >
                                    <Link to={item.href}>
                                        <item.icon />
                                        <span>{item.title}</span>
                                    </Link>
                                </SidebarMenuButton>
                            )}
                        </SidebarMenuItem>
                    ))}
                </SidebarMenu>
            </SidebarContent>
            {isAuthenticated && (
                <SidebarFooter>
                    <SidebarMenu>
                        {activeRole && (
                            <SidebarMenuItem>
                                {hasActiveAppointment ? (
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <SidebarMenuButton disabled>
                                                <ArrowLeftRight />
                                                <span>{otherRoleLabel}</span>
                                            </SidebarMenuButton>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            Завершіть активну сесію перед зміною режиму.
                                        </TooltipContent>
                                    </Tooltip>
                                ) : (
                                    <ConfirmAction
                                        trigger={
                                            <SidebarMenuButton>
                                                <ArrowLeftRight />
                                                <span>{otherRoleLabel}</span>
                                            </SidebarMenuButton>
                                        }
                                        title={otherRoleLabel}
                                        description={`Ви перейдете в режим ${otherRole === 'psycho' ? 'психолога' : 'клієнта'}. Повернутися можна будь-коли.`}
                                        confirmText="Перейти"
                                        onConfirm={handleRoleSwitch}
                                    />
                                )}
                            </SidebarMenuItem>
                        )}
                        <SidebarMenuItem>
                            <ConfirmAction
                                trigger={
                                    <SidebarMenuButton className="text-destructive hover:text-destructive">
                                        <LogOut />
                                        <span>Вийти</span>
                                    </SidebarMenuButton>
                                }
                                title="Вийти"
                                description="Ви впевнені, що хочете вийти?"
                                confirmText="Вийти"
                                onConfirm={handleLogout}
                            />
                        </SidebarMenuItem>
                    </SidebarMenu>
                </SidebarFooter>
            )}
        </Sidebar>
    )
}
