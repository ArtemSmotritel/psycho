import { format } from 'date-fns'
import { uk } from 'date-fns/locale'
import { isAxiosError } from 'axios'
import type { Appointment } from '~/models/appointment'
import type { Attachment } from '~/models/attachment'

const SHORT_MONTHS = [
    'січ.',
    'лют.',
    'бер.',
    'квіт.',
    'трав.',
    'черв.',
    'лип.',
    'серп.',
    'вер.',
    'жовт.',
    'лист.',
    'груд.',
]

export function formatDate(date: Date | string) {
    return format(new Date(date), 'd MMMM yyyy', { locale: uk })
}

export function formatShortDate(date: Date | string) {
    const d = new Date(date)
    return `${d.getDate()} ${SHORT_MONTHS[d.getMonth()]} ${d.getFullYear()}`
}

export function formatTime(date: Date | string) {
    return format(new Date(date), 'HH:mm')
}

export function formatAppDate(date: Date | string) {
    return format(new Date(date), 'd MMMM yyyy, HH:mm', { locale: uk })
}

const APPOINTMENT_CONFLICT_MESSAGES = {
    psycho: 'У вас уже є сесія, що перетинається за часом. Оберіть інший час.',
    client: 'У цього клієнта вже є сесія, що перетинається за часом. Оберіть інший час.',
} as const

export function getAppointmentConflictMessage(err: unknown): string | null {
    if (
        !isAxiosError(err) ||
        err.response?.status !== 409 ||
        err.response.data?.error !== 'AppointmentConflict'
    ) {
        return null
    }

    const participant: unknown = err.response.data.conflictParticipant
    if (participant === 'psycho' || participant === 'client') {
        return APPOINTMENT_CONFLICT_MESSAGES[participant]
    }
    return 'Сесія перетинається за часом. Оберіть інший час.'
}

type AppointmentTimeRange = Pick<Appointment, 'startTime' | 'endTime'>

export function formatAppointmentTimeRange(a: AppointmentTimeRange): string {
    return `${formatTime(a.startTime)} – ${formatTime(a.endTime)}`
}

export function formatAppointmentDateTimeRange(a: AppointmentTimeRange): string {
    return `${formatAppDate(a.startTime)} – ${formatTime(a.endTime)}`
}

export const APPOINTMENT_STATUS_LABELS: Record<Appointment['status'], string> = {
    upcoming: 'майбутня',
    active: 'активна',
    past: 'минула',
    warning: 'попередження',
    missed: 'пропущена',
}

export const getAttachmentTypeLabel = (type: string) => {
    switch (type) {
        case 'note':
            return 'Нотатка'
        case 'recommendation':
            return 'Рекомендація'
        case 'impression':
            return 'Враження'
        default:
            return type
    }
}

export const getAttachmentTypeAccusative = (type: string) => {
    switch (type) {
        case 'note':
            return 'нотатку'
        case 'recommendation':
            return 'рекомендацію'
        case 'impression':
            return 'враження'
        default:
            return type
    }
}

export function formatAttachmentTitle(
    attachment: Pick<Attachment, 'name' | 'type' | 'createdAt'>,
): string {
    if (attachment.name) return attachment.name
    return `${getAttachmentTypeLabel(attachment.type)} — ${formatAppDate(attachment.createdAt)}`
}
