import { useEffect, useState, lazy, Suspense, useCallback, useMemo } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Video, PanelRightOpen, MessageSquare } from 'lucide-react'
import '@excalidraw/excalidraw/index.css'
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types'
import { Button } from '~/components/ui/button'
import {
    Sheet,
    SheetTrigger,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetDescription,
} from '~/components/ui/sheet'
import { AppPageHeader } from '~/components/common/AppPageHeader'
import { Loading } from '~/components/common/Loading'
import { SessionTimer } from '~/components/sessions/SessionTimer'
import { PageContainer } from '~/components/common/PageContainer'
import { appointmentService } from '~/services/appointment.service'
import { attachmentService, getCreateAttachmentErrorMessage } from '~/services/attachment.service'
import { ATTACHMENT_LIMITS } from '~/lib/attachment-limits'
import type { AppointmentWithPsycho } from '~/models/appointment'
import type { Attachment } from '~/models/attachment'
import { useWhiteboardSync } from '~/hooks/useWhiteboardSync'
import { WhiteboardCursorOverlay } from '~/components/whiteboard/WhiteboardCursorOverlay'
import {
    AttachmentForm,
    type AttachmentFormSubmitValues,
} from '~/components/attachments/AttachmentForm'
import { resolveAttachmentFileIds } from '~/services/file.service'
import { routes } from '~/lib/routes'
import { formatAppointmentTimeRange, formatDate } from '~/utils/utils'
import { AttachmentList } from '~/components/attachments/AttachmentList'
import { AttachmentListItem } from '~/components/attachments/AttachmentListItem'
import { AttachmentCountBadge } from '~/components/attachments/AttachmentCountBadge'
import { LimitedAddButton } from '~/components/attachments/LimitedAddButton'
import { DeleteAttachmentButton } from '~/components/attachments/DeleteAttachmentButton'
import { PostSessionImpressionDialog } from '~/components/attachments/impressions/PostSessionImpressionDialog'
import { toast } from 'sonner'
import { logIfNotProd } from '~/utils/logger'

const Excalidraw = lazy(() =>
    import('@excalidraw/excalidraw').then((module) => ({ default: module.Excalidraw })),
)

export default function LiveAppointment() {
    const { appointmentId } = useParams<{ appointmentId: string }>()
    const navigate = useNavigate()

    const [appointment, setAppointment] = useState<AppointmentWithPsycho | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const [showEndedModal, setShowEndedModal] = useState(false)
    const [excalidrawAPIInstance, setExcalidrawAPIInstance] =
        useState<ExcalidrawImperativeAPI | null>(null)
    const { setExcalidrawAPI, onWhiteboardChange, onPointerUpdate, remoteCursors } =
        useWhiteboardSync(appointmentId!)

    const handleExcalidrawAPI = useCallback(
        (api: ExcalidrawImperativeAPI) => {
            setExcalidrawAPI(api)
            setExcalidrawAPIInstance(api)
        },
        [setExcalidrawAPI],
    )

    const excalidrawUIOptions = useMemo(
        () => ({
            canvasActions: {
                saveToActiveFile: false,
                loadScene: false,
                export: false as const,
                toggleTheme: false,
                clearCanvas: false,
            },
        }),
        [],
    )
    const [impressions, setImpressions] = useState<Attachment[]>([])
    const [isLoadingImpressions, setIsLoadingImpressions] = useState(false)

    const handleCreateImpression = async (values: AttachmentFormSubmitValues) => {
        if (!appointmentId) return
        try {
            const { audioFileIds, imageFileIds } = await resolveAttachmentFileIds(values)

            const res = await attachmentService.createForClient(appointmentId, {
                type: 'impression',
                name: values.name,
                text: values.text,
                imageFileIds,
                audioFileIds,
            })
            setImpressions((prev) => [...prev, res.data.attachment])
        } catch (err) {
            toast.error(
                getCreateAttachmentErrorMessage(
                    err,
                    'Не вдалося надіслати враження. Спробуйте ще раз.',
                ),
            )
        }
    }

    // Initial fetch
    useEffect(() => {
        if (!appointmentId) {
            setAppointment(null)
            setIsLoading(false)
            return
        }

        appointmentService
            .getByIdForClient(appointmentId)
            .then((res) => {
                setAppointment(res.data.appointment)
            })
            .catch((err) => {
                logIfNotProd('[live-appointment] failed to load appointment', err)
                setAppointment(null)
                toast.error('Не вдалося завантажити сесію.')
            })
            .finally(() => {
                setIsLoading(false)
            })
    }, [appointmentId])

    // Fetch impressions on mount
    useEffect(() => {
        if (!appointmentId) return
        setIsLoadingImpressions(true)
        attachmentService
            .listForClient(appointmentId, 'impression')
            .then((res) => {
                setImpressions(res.data.impressions)
            })
            .catch((err) => {
                logIfNotProd('[live-appointment] failed to load impressions', err)
                toast.error('Не вдалося завантажити враження.')
            })
            .finally(() => {
                setIsLoadingImpressions(false)
            })
    }, [appointmentId])

    // Polling effect — only runs while appointment is active
    useEffect(() => {
        if (appointment?.status !== 'active') return

        const interval = setInterval(() => {
            appointmentService
                .getByIdForClient(appointmentId!)
                .then((res) => {
                    const updated = res.data.appointment
                    if (updated.status === 'past') {
                        clearInterval(interval)
                        setAppointment(updated)
                        setShowEndedModal(true)
                    }
                })
                .catch(() => {
                    // Polling errors are intentionally silent until the
                    // reconnect-banner UX lands. A 401 here is still picked
                    // up by the global axios interceptor in services/api.ts.
                })
        }, 5000)

        return () => clearInterval(interval)
    }, [appointment?.status, appointmentId])

    if (isLoading) {
        return (
            <PageContainer>
                <AppPageHeader
                    text="Сесія наживо"
                    linkTo={appointmentId ? routes.client.appointment(appointmentId) : undefined}
                />
                <Loading text="Завантаження сесії..." />
            </PageContainer>
        )
    }

    if (!appointment || (appointment.status !== 'active' && !showEndedModal)) {
        return (
            <PageContainer>
                <AppPageHeader
                    text="Сесія наживо"
                    linkTo={appointmentId ? routes.client.appointment(appointmentId) : undefined}
                />
                <div className="space-y-4">
                    <p>Активної сесії не знайдено.</p>
                    <Link to={routes.client.appointment(appointmentId!)}>
                        <Button variant="default">Назад до сесії</Button>
                    </Link>
                </div>
            </PageContainer>
        )
    }

    const formattedDate = formatDate(appointment.startTime)
    const timeRange = formatAppointmentTimeRange(appointment)

    return (
        <PageContainer className="flex flex-col w-full h-full">
            {/* Header */}
            <div className="flex justify-between items-center mb-2 shrink-0">
                <div className="flex items-center gap-4">
                    <AppPageHeader
                        text="Сесія наживо"
                        linkTo={routes.client.appointment(appointmentId!)}
                        className="mb-0"
                    />
                    <div>
                        <p className="text-sm text-muted-foreground">
                            {formattedDate} &middot; {timeRange}
                        </p>
                    </div>
                    {appointment.googleMeetLink && (
                        <Link
                            to={appointment.googleMeetLink}
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <Button variant="outline" size="sm" className="gap-1.5">
                                <Video className="h-4 w-4" />
                                Приєднатися до дзвінка
                            </Button>
                        </Link>
                    )}
                </div>
                <div className="flex items-center gap-3">
                    <SessionTimer
                        startedAt={appointment.startedAt}
                        startTime={appointment.startTime}
                    />
                    <Sheet>
                        <SheetTrigger asChild>
                            <Button variant="outline" size="icon">
                                <PanelRightOpen className="h-4 w-4" />
                            </Button>
                        </SheetTrigger>
                        <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
                            <SheetHeader>
                                <SheetTitle>
                                    <div className="flex items-center gap-1.5">
                                        <MessageSquare className="h-4 w-4" />
                                        Мої враження{' '}
                                        <AttachmentCountBadge
                                            count={impressions.length}
                                            limit={ATTACHMENT_LIMITS.impression}
                                        />
                                    </div>
                                </SheetTitle>
                                <SheetDescription>
                                    Діліться думками та враженнями під час сесії.
                                </SheetDescription>
                            </SheetHeader>
                            <div className="px-4 space-y-4">
                                <AttachmentForm
                                    type="impression"
                                    mode="create"
                                    trigger={
                                        <LimitedAddButton
                                            count={impressions.length}
                                            limit={ATTACHMENT_LIMITS.impression}
                                            label="Додати враження"
                                            tooltipNoun="вражень"
                                        />
                                    }
                                    onSubmit={handleCreateImpression}
                                />
                                <AttachmentList
                                    items={impressions}
                                    isLoading={isLoadingImpressions}
                                    loadingText="Завантаження вражень..."
                                    emptyMessage="Вражень поки немає."
                                    renderItem={(impression) => (
                                        <AttachmentListItem
                                            attachment={impression}
                                            detailHref={routes.client.attachment(
                                                impression.appointmentId,
                                                impression.id,
                                            )}
                                            trailingActions={
                                                <DeleteAttachmentButton
                                                    appointmentId={appointmentId!}
                                                    attachment={impression}
                                                    onSuccess={() =>
                                                        setImpressions((prev) =>
                                                            prev.filter(
                                                                (i) => i.id !== impression.id,
                                                            ),
                                                        )
                                                    }
                                                />
                                            }
                                        />
                                    )}
                                />
                            </div>
                        </SheetContent>
                    </Sheet>
                </div>
            </div>

            {/* Whiteboard — fills remaining space */}
            <div className="flex-1 min-h-0 relative border border-border rounded-md">
                <Suspense
                    fallback={
                        <div className="flex items-center justify-center h-full">
                            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900"></div>
                        </div>
                    }
                >
                    <div className="w-full h-full">
                        <Excalidraw
                            excalidrawAPI={handleExcalidrawAPI}
                            theme="light"
                            langCode="uk-UA"
                            zenModeEnabled={true}
                            gridModeEnabled={true}
                            onChange={onWhiteboardChange}
                            onPointerUpdate={onPointerUpdate}
                            UIOptions={excalidrawUIOptions}
                        />
                    </div>
                </Suspense>
                <WhiteboardCursorOverlay
                    remoteCursors={remoteCursors}
                    excalidrawAPI={excalidrawAPIInstance}
                />
            </div>

            {appointmentId && (
                <PostSessionImpressionDialog
                    open={showEndedModal}
                    appointmentId={appointmentId}
                    onSubmitted={() => navigate(routes.client.appointment(appointmentId))}
                    onSkip={() => navigate(routes.client.appointment(appointmentId))}
                />
            )}
        </PageContainer>
    )
}
