import { useState, lazy, Suspense, useCallback, useMemo } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import {
    Video,
    StopCircle,
    PanelRightOpen,
    StickyNote,
    ClipboardList,
    Image as ImageIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { formatAppointmentTimeRange, formatDate } from '~/utils/utils'
import { routes } from '~/lib/routes'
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
import { Tabs, TabsList, TabsTrigger, TabsContent } from '~/components/ui/tabs'
import { ConfirmAction } from '~/components/common/ConfirmAction'
import { useCurrentAppointment } from '~/hooks/useCurrentAppointment'
import { appointmentService } from '~/services/appointment.service'
import { useWhiteboardSync } from '~/hooks/useWhiteboardSync'
import { WhiteboardCursorOverlay } from '~/components/whiteboard/WhiteboardCursorOverlay'
import { AppointmentNotesPanel } from '~/components/attachments/notes/AppointmentNotesPanel'
import { AppointmentRecommendationsPanel } from '~/components/attachments/recommendations/AppointmentRecommendationsPanel'
import { WhiteboardImageInsert } from '~/components/whiteboard/WhiteboardImageInsert'
import { SessionTimer } from '~/components/sessions/SessionTimer'
import { PostSessionFollowUpDialog } from '~/components/PostSessionFollowUpDialog'
import type { Appointment } from '~/models/appointment'
import { useCurrentClient } from '~/hooks/useCurrentClient'
import { isPostSessionPromptDone } from '~/utils/post-session-prompt'
import { boardHasContent, createSnapshotDataUrl } from '~/utils/whiteboard-snapshot'

const Excalidraw = lazy(() =>
    import('@excalidraw/excalidraw').then((module) => ({ default: module.Excalidraw })),
)

export default function LiveSession() {
    const { clientId, appointmentId } = useParams<{
        clientId: string
        appointmentId: string
    }>()
    const navigate = useNavigate()
    const { appointment, isLoading } = useCurrentAppointment()

    const [isEnding, setIsEnding] = useState(false)
    const { setExcalidrawAPI, onWhiteboardChange, onPointerUpdate, remoteCursors } =
        useWhiteboardSync(appointmentId!)
    const [excalidrawAPIInstance, setExcalidrawAPIInstance] =
        useState<ExcalidrawImperativeAPI | null>(null)
    const [followUpAppointment, setFollowUpAppointment] = useState<Appointment | null>(null)
    const client = useCurrentClient()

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

    if (isLoading) {
        return <p>Завантаження сесії...</p>
    }

    if (!appointment || appointment.status !== 'active') {
        return (
            <div className="space-y-4">
                <p>Активної сесії не знайдено.</p>
                <Link to={routes.psycho.appointment(clientId!, appointmentId!)}>
                    <Button variant="default">Назад до сесії</Button>
                </Link>
            </div>
        )
    }

    const formattedDate = formatDate(appointment.startTime)
    const timeRange = formatAppointmentTimeRange(appointment)

    const endAppointment = async (snapshotDataUrl: string | null) => {
        setIsEnding(true)
        try {
            const { data } = await appointmentService.endForPsycho(
                clientId!,
                appointmentId!,
                snapshotDataUrl,
            )
            toast.success('Сесію завершено.')

            const ended = data.appointment
            const hasUpcoming =
                client?.nextAppointment !== null && client?.nextAppointment !== undefined
            const alreadyDone = isPostSessionPromptDone(ended.id)
            if (!hasUpcoming && !alreadyDone) {
                setFollowUpAppointment(ended)
            } else {
                navigate(routes.psycho.appointment(clientId!, appointmentId!))
            }
        } catch {
            toast.error('Не вдалося завершити сесію. Спробуйте ще раз.')
        } finally {
            setIsEnding(false)
        }
    }

    const handleEndAppointment = async () => {
        // An empty board has nothing to save, so it ends without a snapshot and without a message.
        if (excalidrawAPIInstance === null || !boardHasContent(excalidrawAPIInstance)) {
            await endAppointment(null)
            return
        }

        setIsEnding(true)
        const snapshotDataUrl = await createSnapshotDataUrl(excalidrawAPIInstance)
        if (snapshotDataUrl === null) {
            toast.warning('Не вдалося зберегти знімок дошки.')
        }
        await endAppointment(snapshotDataUrl)
    }

    const handleFollowUpClose = () => {
        setFollowUpAppointment(null)
        navigate(routes.psycho.appointment(clientId!, appointmentId!))
    }

    return (
        <div className="flex flex-col w-full h-full">
            {/* Header */}
            <div className="flex justify-between items-center px-2 py-2 shrink-0">
                <div className="flex items-center gap-4">
                    <div>
                        <h2 className="text-lg font-semibold leading-tight">{formattedDate}</h2>
                        <p className="text-sm text-muted-foreground">{timeRange}</p>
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
                    <ConfirmAction
                        trigger={
                            <Button
                                variant="outline"
                                size="sm"
                                className="text-destructive hover:text-destructive gap-1.5"
                                disabled={isEnding}
                            >
                                <StopCircle className="h-4 w-4" />
                                Завершити
                            </Button>
                        }
                        title="Завершити сесію"
                        description="Ви впевнені, що хочете завершити цю сесію? Вона отримає статус «минула»."
                        confirmText="Завершити"
                        onConfirm={handleEndAppointment}
                    />
                    <Sheet>
                        <SheetTrigger asChild>
                            <Button variant="outline" size="icon">
                                <PanelRightOpen className="h-4 w-4" />
                            </Button>
                        </SheetTrigger>
                        <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
                            <SheetHeader>
                                <SheetTitle>Інструменти сесії</SheetTitle>
                                <SheetDescription>
                                    Нотатки, рекомендації та дії сесії.
                                </SheetDescription>
                            </SheetHeader>
                            <Tabs defaultValue="notes" className="px-4">
                                <TabsList className="w-full">
                                    <TabsTrigger value="notes" className="gap-1.5">
                                        <StickyNote className="h-3.5 w-3.5" />
                                        Нотатки
                                    </TabsTrigger>
                                    <TabsTrigger value="recommendations" className="gap-1.5">
                                        <ClipboardList className="h-3.5 w-3.5" />
                                        Рекомендації
                                    </TabsTrigger>
                                    <TabsTrigger value="images" className="gap-1.5">
                                        <ImageIcon className="h-3.5 w-3.5" />
                                        Зображення
                                    </TabsTrigger>
                                </TabsList>
                                <TabsContent value="notes" className="mt-4">
                                    <AppointmentNotesPanel
                                        clientId={clientId!}
                                        appointmentId={appointmentId!}
                                    />
                                </TabsContent>
                                <TabsContent value="recommendations" className="mt-4">
                                    <AppointmentRecommendationsPanel
                                        clientId={clientId!}
                                        appointmentId={appointmentId!}
                                    />
                                </TabsContent>
                                <TabsContent value="images" className="mt-4">
                                    <WhiteboardImageInsert excalidrawAPI={excalidrawAPIInstance} />
                                </TabsContent>
                            </Tabs>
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
            {followUpAppointment && (
                <PostSessionFollowUpDialog
                    endedAppointment={followUpAppointment}
                    open={true}
                    onClose={handleFollowUpClose}
                />
            )}
        </div>
    )
}
