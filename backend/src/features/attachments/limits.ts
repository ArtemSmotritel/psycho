import type { AttachmentType } from './models'

export const ATTACHMENT_LIMITS: Record<AttachmentType, number> = {
    note: 15,
    recommendation: 10,
    impression: 10,
}

/** Genitive plural, for messages such as "maximum number of <type> reached". */
export const ATTACHMENT_TYPE_GENITIVE_PLURAL: Record<AttachmentType, string> = {
    note: 'нотаток',
    recommendation: 'рекомендацій',
    impression: 'вражень',
}
