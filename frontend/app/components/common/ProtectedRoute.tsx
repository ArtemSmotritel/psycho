import { useEffect } from 'react'
import { Navigate, useLocation } from 'react-router'
import { toast } from 'sonner'
import { useAuth } from '~/contexts/auth-context'
import { routes } from '~/lib/routes'

interface ProtectedRouteProps {
    children: React.ReactNode
    allowedRoles?: Array<'psycho' | 'client'>
}

export function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
    const { isLoading, isAuthenticated, activeRole } = useAuth()
    const location = useLocation()

    const isWrongRole =
        !isLoading &&
        isAuthenticated &&
        !!allowedRoles &&
        (!activeRole || !allowedRoles.includes(activeRole))

    useEffect(() => {
        if (isWrongRole && activeRole) {
            const expected = allowedRoles![0]
            const expectedLabel = expected === 'psycho' ? 'психолога' : 'клієнта'
            toast.warning(
                `Ця сторінка доступна лише в режимі ${expectedLabel}. Змініть режим на бічній панелі, щоб відкрити її.`,
            )
        }
    }, [isWrongRole, activeRole])

    if (isLoading) {
        return <div>Завантаження...</div>
    }

    if (!isAuthenticated) {
        return <Navigate to={routes.login} state={{ from: location }} replace />
    }

    if (isWrongRole) {
        if (!activeRole) {
            return <Navigate to={routes.roleSelect} replace />
        }
        return <Navigate to={routes.login} replace />
    }

    return <>{children}</>
}
