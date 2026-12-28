import { toast } from 'sonner'
import { AttachmentList } from '../AttachmentList'
import { AttachmentListItem } from '../AttachmentListItem'
import { AttachmentListHeader } from '../AttachmentListHeader'
import { LimitedAddButton } from '../LimitedAddButton'
import { DeleteAttachmentButton } from '../DeleteAttachmentButton'
import { EditAttachmentButton } from '../EditAttachmentButton'
import { AttachmentForm, type AttachmentFormSubmitValues } from '../AttachmentForm'
import { RecommendationReactionBlock } from './RecommendationReactionBlock'
import { recommendationService } from '~/services/recommendation.service'
import { attachmentService, getCreateAttachmentErrorMessage } from '~/services/attachment.service'
import { resolveAttachmentFileIds } from '~/services/file.service'
import { routes } from '~/lib/routes'
import { ATTACHMENT_LIMITS } from '~/lib/attachment-limits'
import { useResource } from '~/hooks/useResource'
import type { AttachmentWithReaction } from '~/models/attachment'

interface AppointmentRecommendationsPanelProps {
    clientId: string
    appointmentId: string
}

export function AppointmentRecommendationsPanel({
    clientId,
    appointmentId,
}: AppointmentRecommendationsPanelProps) {
    const {
        data,
        isLoading,
        error,
        refetch: fetchRecommendations,
    } = useResource<AttachmentWithReaction[]>(
        () =>
            attachmentService
                .listForPsycho(clientId, appointmentId, 'recommendation')
                .then((res) => res.data.recommendations),
        [clientId, appointmentId],
        { initial: [], errorMessage: 'Не вдалося завантажити рекомендації.' },
    )
    const recommendations = data ?? []

    const handleCreate = async (values: AttachmentFormSubmitValues) => {
        let audioFileIds: string[]
        let imageFileIds: string[]
        try {
            const res = await resolveAttachmentFileIds(values)
            audioFileIds = res.audioFileIds
            imageFileIds = res.imageFileIds
        } catch {
            toast.error('Не вдалося завантажити файли. Спробуйте ще раз.')
            return
        }
        try {
            await attachmentService.createForPsycho(clientId, appointmentId, {
                type: 'recommendation',
                name: values.name,
                text: values.text,
                imageFileIds,
                audioFileIds,
            })
            toast.success('Рекомендацію створено.')
            await fetchRecommendations()
        } catch (err) {
            toast.error(getCreateAttachmentErrorMessage(err, 'Не вдалося створити рекомендацію.'))
        }
    }

    const handleReply = async (id: string, reply: string) => {
        try {
            await recommendationService.replyForPsycho(clientId, appointmentId, id, { reply })
            await fetchRecommendations()
        } catch {
            toast.error('Не вдалося надіслати відповідь.')
        }
    }

    if (error) {
        return <p className="text-destructive">{error}</p>
    }

    const recommendationLimit = ATTACHMENT_LIMITS.recommendation

    return (
        <div className="space-y-4">
            <AttachmentListHeader
                title="Рекомендації"
                count={recommendations.length}
                limit={recommendationLimit}
                action={
                    <AttachmentForm
                        type="recommendation"
                        mode="create"
                        trigger={
                            <LimitedAddButton
                                count={recommendations.length}
                                limit={recommendationLimit}
                                label="Додати рекомендацію"
                                tooltipNoun="рекомендацій"
                            />
                        }
                        showLibraryPicker
                        onSubmit={handleCreate}
                    />
                }
            />

            <AttachmentList
                items={recommendations}
                isLoading={isLoading}
                loadingText="Завантаження рекомендацій..."
                emptyMessage="Рекомендацій поки немає."
                renderItem={(recommendation) => (
                    <AttachmentListItem
                        attachment={recommendation}
                        detailHref={routes.psycho.attachment(
                            clientId,
                            appointmentId,
                            recommendation.id,
                        )}
                        extra={
                            <RecommendationReactionBlock
                                role="psycho"
                                reaction={recommendation.reaction}
                                attachmentId={recommendation.id}
                                onSubmitReply={handleReply}
                            />
                        }
                        trailingActions={
                            <>
                                <EditAttachmentButton
                                    clientId={clientId}
                                    appointmentId={appointmentId}
                                    attachment={recommendation}
                                    onSuccess={fetchRecommendations}
                                />
                                <DeleteAttachmentButton
                                    clientId={clientId}
                                    appointmentId={appointmentId}
                                    attachment={recommendation}
                                    onSuccess={fetchRecommendations}
                                />
                            </>
                        }
                    />
                )}
            />
        </div>
    )
}
