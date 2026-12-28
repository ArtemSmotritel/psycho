import { db } from 'config/db'
import { BadRequestError, NotFoundError } from 'errors/index'
import { ClientsRepo } from '../clients/repo'
import { ClientsService } from '../clients/services'
import { NotificationsService } from '../notifications/services'
import { UsersRepo } from '../users/repo'
import type { Invitation } from './models'
import { InvitationsRepo } from './repo'

export const buildInviteLink = (token: string): string => {
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173'
    return `${frontendUrl}/invite?token=${token}`
}

const withInviteLink = (invitation: Invitation): Invitation => ({
    ...invitation,
    inviteLink: buildInviteLink(invitation.token),
})

export const InvitationsService = {
    async listPendingForPsycho(psychoId: string): Promise<Invitation[]> {
        const invitations = await InvitationsRepo.listPendingByPsycho(psychoId)
        return invitations.map(withInviteLink)
    },

    async createForPsycho(psychoId: string, email: string): Promise<Invitation> {
        const normalizedEmail = email.toLowerCase().trim()

        const existingUserId = await UsersRepo.findIdByEmail(normalizedEmail)
        if (existingUserId === psychoId) {
            throw new BadRequestError('Ви не можете додати себе як клієнта.', 'SelfLinkNotAllowed')
        }
        if (existingUserId) {
            const alreadyLinked = await ClientsRepo.isLinkedToPsycho(existingUserId, psychoId)
            if (alreadyLinked) {
                throw new BadRequestError('Ця особа вже є вашим клієнтом.', 'AlreadyLinked')
            }
        }

        const existing = await InvitationsRepo.findPendingByPsychoAndEmail(
            psychoId,
            normalizedEmail,
        )
        if (existing) return withInviteLink(existing)

        const created = await db.begin(async (tx) => {
            const invitation = await InvitationsRepo.insert(psychoId, normalizedEmail, tx)
            await NotificationsService.enqueueInvitationCreated(
                { invitationId: invitation.id, recipientEmail: normalizedEmail },
                tx,
            )
            return invitation
        })
        return withInviteLink(created)
    },

    async deleteForPsycho(psychoId: string, invitationId: string): Promise<void> {
        const invitation = await InvitationsRepo.findById(invitationId)
        if (!invitation || invitation.psychologistId !== psychoId) {
            throw new NotFoundError('Запрошення не знайдено.')
        }
        if (invitation.status !== 'pending') {
            throw new BadRequestError(
                'Видалити можна лише запрошення, що очікують.',
                'InvalidStatus',
            )
        }
        await InvitationsRepo.deleteById(invitationId)
    },

    async acceptByToken(
        token: string,
        userEmail: string,
        userId: string,
    ): Promise<{ psychologistId: string; clientId: string }> {
        const normalizedEmail = userEmail.toLowerCase().trim()

        const invitation = await InvitationsRepo.findByToken(token)
        if (!invitation) {
            throw new NotFoundError('Запрошення не знайдено.')
        }

        if (invitation.status === 'accepted') {
            throw new BadRequestError('Це запрошення вже прийнято.', 'AlreadyAccepted')
        }

        if (invitation.invitedEmail.toLowerCase() !== normalizedEmail) {
            throw new BadRequestError(
                'Увійдіть з електронною поштою, на яку надіслано це запрошення.',
                'EmailMismatch',
            )
        }

        if (userId === invitation.psychologistId) {
            throw new BadRequestError(
                'Ви не можете прийняти власне запрошення.',
                'SelfLinkNotAllowed',
            )
        }

        const alreadyLinked = await ClientsRepo.isLinkedToPsycho(userId, invitation.psychologistId)
        if (alreadyLinked) {
            throw new BadRequestError('Ви вже повʼязані з цим психологом.', 'AlreadyLinked')
        }

        await db.begin(async (tx) => {
            await InvitationsRepo.markAccepted(invitation.id, tx)
            await ClientsService.linkClientToPsycho(userId, invitation.psychologistId, tx)
        })

        return { psychologistId: invitation.psychologistId, clientId: userId }
    },
} as const
