import { db } from 'config/db'
import { BadRequestError, ConflictError, NotFoundError } from 'errors/index'
import type { User } from 'utils/types'
import { AppointmentsRepo } from '../appointments/repo'
import { AppointmentsService } from '../appointments/services'
import { NotificationsService } from '../notifications/services'
import { FilesService } from '../files/services'
import { AttachmentCheck } from './attachment-check'
import { ATTACHMENT_LIMITS, ATTACHMENT_TYPE_GENITIVE_PLURAL } from './limits'
import type {
    Attachment,
    AttachmentType,
    ClientAttachmentList,
    PsychoAttachmentList,
    RecommendationReaction,
} from './models'
import { AttachmentsRepo } from './repo'

async function create(params: {
    appointmentId: string
    authorId: string
    type: AttachmentType
    name: string
    text?: string | null
    imageFileIds?: string[]
    audioFileIds?: string[]
}): Promise<Attachment> {
    const fileLinks = [
        ...(params.imageFileIds ?? []).map((fileId, position) => ({
            fileId,
            fileType: 'image' as const,
            position,
        })),
        ...(params.audioFileIds ?? []).map((fileId, position) => ({
            fileId,
            fileType: 'audio' as const,
            position,
        })),
    ]

    return db.begin(async (tx) => {
        const max = ATTACHMENT_LIMITS[params.type]
        const count = await AttachmentsRepo.countByTypeForAppointment(
            params.appointmentId,
            params.type,
            tx,
        )
        if (count >= max) {
            throw new BadRequestError(
                `Досягнуто максимальної кількості ${ATTACHMENT_TYPE_GENITIVE_PLURAL[params.type]} для цієї сесії.`,
                'AttachmentLimitReached',
                { type: params.type, max },
            )
        }
        const { id } = await AttachmentsRepo.insert(
            {
                appointmentId: params.appointmentId,
                authorId: params.authorId,
                type: params.type,
                name: params.name,
                text: params.text ?? null,
            },
            tx,
        )
        await AttachmentsRepo.linkFiles(id, fileLinks, tx)

        if (params.type === 'recommendation') {
            const clientId = await AppointmentsRepo.findClientId(params.appointmentId, tx)
            if (clientId) {
                await NotificationsService.enqueueRecCreated(
                    {
                        recipientUserId: clientId,
                        appointmentId: params.appointmentId,
                        attachmentId: id,
                    },
                    tx,
                )
            }
        }

        return (await AttachmentsRepo.findById(id, tx))!
    })
}

async function createForPsychoView(input: {
    psychoId: string
    clientId: string
    appointmentId: string
    type: 'note' | 'recommendation'
    name: string
    text?: string | null
    imageFileIds: string[]
    audioFileIds: string[]
}): Promise<Attachment> {
    const appointment = await AppointmentsService.getForPsycho(
        input.appointmentId,
        input.psychoId,
        input.clientId,
    )
    if (appointment.status === 'upcoming') {
        throw new BadRequestError('Сесія не є активною або минулою.', 'AppointmentNotActive')
    }
    const text = input.text?.trim() || null
    return create({
        appointmentId: input.appointmentId,
        authorId: input.psychoId,
        type: input.type,
        name: input.name,
        text,
        imageFileIds: input.imageFileIds,
        audioFileIds: input.audioFileIds,
    })
}

async function createForClientView(input: {
    clientId: string
    appointmentId: string
    name: string
    text?: string
    imageFileIds: string[]
    audioFileIds: string[]
}): Promise<Attachment> {
    const appointment = await AppointmentsService.getForClient(input.appointmentId, input.clientId)
    if (appointment.status === 'upcoming') {
        throw new BadRequestError('Сесія ще не розпочалася.', 'AppointmentNotStarted')
    }
    const text = input.text?.trim() || null
    return create({
        appointmentId: input.appointmentId,
        authorId: input.clientId,
        type: 'impression',
        name: input.name,
        text,
        imageFileIds: input.imageFileIds,
        audioFileIds: input.audioFileIds,
    })
}

async function updateAttachment(
    id: string,
    params: { name: string; text: string | null; removeFileIds?: string[] },
): Promise<Attachment> {
    await db.begin(async (tx) => {
        await AttachmentsRepo.update(id, { name: params.name, text: params.text }, tx)

        const removeFileIds = params.removeFileIds ?? []
        if (removeFileIds.length > 0) {
            await AttachmentsRepo.unlinkFiles(id, removeFileIds, tx)
            await FilesService.cleanupOrphans(removeFileIds, tx)
        }
    })

    return (await AttachmentsRepo.findById(id))!
}

const PSYCHO_UPDATE_RULES = {
    note: 'self',
    recommendation: 'self',
} as const satisfies Partial<Record<AttachmentType, 'self' | 'any'>>

async function updateForPsychoView(input: {
    user: User
    clientId: string
    appointmentId: string
    attachmentId: string
    name: string
    text?: string
    removeFileIds?: string[]
}): Promise<Attachment> {
    const appointment = await AppointmentsService.getForPsycho(
        input.appointmentId,
        input.user.id,
        input.clientId,
    )
    if (appointment.status === 'upcoming') {
        throw new BadRequestError('Сесія не є активною або минулою.', 'AppointmentNotActive')
    }

    await AttachmentCheck.forPsycho({
        user: input.user,
        clientId: input.clientId,
        appointmentId: input.appointmentId,
        attachmentId: input.attachmentId,
    })
        .setTypeRules(PSYCHO_UPDATE_RULES)
        .run()

    return updateAttachment(input.attachmentId, {
        name: input.name,
        text: input.text ?? null,
        removeFileIds: input.removeFileIds,
    })
}

async function replyToRecommendationForPsychoView(input: {
    user: User
    clientId: string
    appointmentId: string
    attachmentId: string
    reply: string
}): Promise<RecommendationReaction> {
    const { reaction } = await AttachmentCheck.forPsycho({
        user: input.user,
        clientId: input.clientId,
        appointmentId: input.appointmentId,
        attachmentId: input.attachmentId,
    })
        .setExpectedType('recommendation')
        .setExpectedAuthor('self')
        .run()

    if (reaction !== null && reaction.psychologistReply !== null) {
        throw new BadRequestError('Відповідь уже надіслано.', 'ReplyAlreadySet')
    }

    return AttachmentsRepo.setReply(input.attachmentId, input.reply)
}

async function reactToRecommendationForClientView(input: {
    user: User
    appointmentId: string
    attachmentId: string
    done?: boolean
    comment?: string
}): Promise<RecommendationReaction> {
    if (input.done === undefined && input.comment === undefined) {
        throw new BadRequestError('Потрібно вказати done або comment')
    }

    const { reaction } = await AttachmentCheck.forClient({
        user: input.user,
        appointmentId: input.appointmentId,
        attachmentId: input.attachmentId,
    })
        .setExpectedType('recommendation')
        .run()

    if (input.comment !== undefined && reaction !== null && reaction.clientComment !== null) {
        throw new BadRequestError('Коментар уже надіслано.', 'CommentAlreadySet')
    }

    return AttachmentsRepo.upsertReaction(input.attachmentId, {
        done: input.done,
        comment: input.comment,
    })
}

async function listForPsychoView(
    appointmentId: string,
    psychoId: string,
    clientId: string,
    types?: AttachmentType[],
): Promise<PsychoAttachmentList> {
    await AppointmentsService.getForPsycho(appointmentId, psychoId, clientId)

    const chains = await AttachmentsRepo.listForPsychoView(appointmentId, psychoId, types)

    const result: PsychoAttachmentList = { notes: [], impressions: [], recommendations: [] }
    for (const { attachment, reaction } of chains) {
        if (attachment.type === 'note') {
            result.notes.push(attachment)
        } else if (attachment.type === 'impression') {
            result.impressions.push(attachment)
        } else {
            result.recommendations.push({ ...attachment, reaction })
        }
    }
    return result
}

async function listForClientView(
    appointmentId: string,
    clientId: string,
    types?: AttachmentType[],
): Promise<ClientAttachmentList> {
    await AppointmentsService.getForClient(appointmentId, clientId)

    const chains = await AttachmentsRepo.listForClientView(appointmentId, clientId, types)

    const result: ClientAttachmentList = { impressions: [], recommendations: [] }
    for (const { attachment, reaction } of chains) {
        if (attachment.type === 'impression') {
            result.impressions.push(attachment)
        } else if (attachment.type === 'recommendation') {
            result.recommendations.push({ ...attachment, reaction })
        }
    }
    return result
}

const PSYCHO_DELETE_RULES = {
    note: 'self',
    recommendation: 'self',
} as const satisfies Partial<Record<AttachmentType, 'self' | 'any'>>

const CLIENT_DELETE_RULES = {
    impression: 'self',
} as const satisfies Partial<Record<AttachmentType, 'self' | 'any'>>

async function deleteForPsychoView(input: {
    user: User
    clientId: string
    appointmentId: string
    attachmentId: string
}): Promise<void> {
    const { attachment, reaction } = await AttachmentCheck.forPsycho(input)
        .setTypeRules(PSYCHO_DELETE_RULES)
        .run()

    if (attachment.type === 'recommendation' && reaction !== null) {
        throw new ConflictError(
            'Рекомендація має реакцію клієнта, тому її не можна видалити.',
            'RecommendationHasReaction',
        )
    }

    await deleteAttachmentAndOrphanFiles(attachment)
}

async function deleteForClientView(input: {
    user: User
    appointmentId: string
    attachmentId: string
}): Promise<void> {
    const { attachment } = await AttachmentCheck.forClient(input)
        .setTypeRules(CLIENT_DELETE_RULES)
        .run()

    await deleteAttachmentAndOrphanFiles(attachment)
}

async function deleteAttachmentAndOrphanFiles(attachment: Attachment): Promise<void> {
    const fileIds = [
        ...attachment.imageFiles.map((f) => f.id),
        ...attachment.audioFiles.map((f) => f.id),
    ]
    await db.begin(async (tx) => {
        await AttachmentsRepo.deleteById(attachment.id, tx)
        await FilesService.cleanupOrphans(fileIds, tx)
    })
}

type PsychoGetResult =
    { attachment: Attachment } | { attachment: Attachment; reaction: RecommendationReaction | null }

async function getForPsychoView(input: {
    user: User
    clientId: string
    appointmentId: string
    attachmentId: string
}): Promise<PsychoGetResult> {
    const { attachment, reaction } = await AttachmentCheck.forPsycho(input).run()
    // psycho per-type rule:
    // - impression: any author
    // - note / recommendation: must be authored by this psycho
    if (attachment.type !== 'impression' && attachment.authorId !== input.user.id) {
        throw new NotFoundError()
    }
    if (attachment.type === 'recommendation') return { attachment, reaction }
    return { attachment }
}

type ClientGetResult =
    { attachment: Attachment } | { attachment: Attachment; reaction: RecommendationReaction | null }

async function getForClientView(input: {
    user: User
    appointmentId: string
    attachmentId: string
}): Promise<ClientGetResult> {
    const { attachment, reaction } = await AttachmentCheck.forClient(input).run()
    // client per-type rule:
    // - impression: must be authored by this client
    // - recommendation: any psycho-authored is fine
    if (attachment.type === 'impression' && attachment.authorId !== input.user.id) {
        throw new NotFoundError()
    }
    if (attachment.type === 'recommendation') return { attachment, reaction }
    return { attachment }
}

export const AttachmentsService = {
    create,
    upsertReaction: AttachmentsRepo.upsertReaction,
    listForPsycho: listForPsychoView,
    listForClient: listForClientView,
    createForPsycho: createForPsychoView,
    createForClient: createForClientView,
    getForPsycho: getForPsychoView,
    getForClient: getForClientView,
    deleteForPsycho: deleteForPsychoView,
    deleteForClient: deleteForClientView,
    updateForPsycho: updateForPsychoView,
    replyToRecommendationForPsycho: replyToRecommendationForPsychoView,
    reactToRecommendationForClient: reactToRecommendationForClientView,
} as const
