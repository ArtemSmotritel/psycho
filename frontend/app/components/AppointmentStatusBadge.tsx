import { APPOINTMENT_STATUS_LABELS } from '~/utils/utils'
import { Badge } from '~/components/ui/badge'

type AppointmentStatus = 'upcoming' | 'active' | 'past' | 'warning' | 'missed'

const statusConfig: Record<
    AppointmentStatus,
    { label: string; variant: 'default' | 'secondary' | 'outline' | 'destructive' }
> = {
    upcoming: { label: APPOINTMENT_STATUS_LABELS.upcoming, variant: 'secondary' },
    active: { label: APPOINTMENT_STATUS_LABELS.active, variant: 'default' },
    past: { label: APPOINTMENT_STATUS_LABELS.past, variant: 'outline' },
    warning: { label: APPOINTMENT_STATUS_LABELS.warning, variant: 'destructive' },
    missed: { label: APPOINTMENT_STATUS_LABELS.missed, variant: 'destructive' },
}

export function AppointmentStatusBadge({ status }: { status: AppointmentStatus }) {
    const config = statusConfig[status]
    return (
        <Badge variant={config.variant}>
            {config.label.charAt(0).toUpperCase() + config.label.slice(1)}
        </Badge>
    )
}
