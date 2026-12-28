import type {
    AppointmentEmailContext,
    InvitationEmailContext,
    NotificationType,
    OutboxRow,
    Variant,
} from './models'
import { NotificationsRepo } from './repo'
import { templates, type RenderedEmail } from './templates'

/**
 * Sender-side registry: everything type-specific about delivering one outbox row.
 * The sender tick stays type-blind — adding an email type means adding an entry here
 * (plus a context query if the type references a new entity).
 */
export interface NotificationDefinition<Ctx> {
    /** Re-fetch fresh context for the row; null means nothing to send → skipped. */
    getContext(row: OutboxRow): Promise<Ctx | null>
    /** True if the email no longer makes sense to send; absent → never stale. */
    isStale?(ctx: Ctx): boolean
    render(ctx: Ctx): RenderedEmail
}

const define = <Ctx>(def: NotificationDefinition<Ctx>) => def

/** How long before the session start each reminder variant applies. */
const WINDOW_HOURS: Record<Variant, number> = { '1h': 1, '24h': 24, '1d': 24, '2d': 48 }

/** True if the session is gone, started, in the past, or moved beyond the reminder window. */
const reminderOutdated = (ctx: AppointmentEmailContext): boolean => {
    if (!ctx.appointmentStartTime || ctx.appointmentStartedAt) return true
    const msToStart = new Date(ctx.appointmentStartTime).getTime() - Date.now()
    return msToStart <= 0 || msToStart > WINDOW_HOURS[ctx.variant!] * 60 * 60 * 1000
}

export const DEFINITIONS: Record<NotificationType, NotificationDefinition<any>> = {
    session_reminder: define<AppointmentEmailContext>({
        getContext: (row) => NotificationsRepo.findAppointmentContext(row.id),
        isStale: reminderOutdated,
        render: templates.session_reminder,
    }),

    rec_reminder: define<AppointmentEmailContext>({
        getContext: (row) => NotificationsRepo.findAppointmentContext(row.id),
        isStale: (ctx) => reminderOutdated(ctx) || !ctx.hasUnfinishedRecommendation,
        render: templates.rec_reminder,
    }),

    rec_created: define<AppointmentEmailContext>({
        getContext: (row) => NotificationsRepo.findAppointmentContext(row.id),
        render: templates.rec_created,
    }),

    invitation_created: define<InvitationEmailContext>({
        getContext: (row) => NotificationsRepo.findInvitationContext(row.id),
        isStale: (ctx) => ctx.invitationStatus !== 'pending',
        render: templates.invitation_created,
    }),
}
