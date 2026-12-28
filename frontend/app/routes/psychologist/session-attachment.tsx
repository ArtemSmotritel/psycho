import { ArrowRight, User } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router'
import { Loading } from '~/components/common/Loading'
import { NotFound } from '~/components/common/NotFound'
import { ActionItem } from '@/components/ActionsSection'
import { AttachmentDetail } from '~/components/attachments/AttachmentDetail'
import { useCurrentAttachment } from '~/hooks/useCurrentAttachment'
import { routes } from '~/lib/routes'

export default function SessionAttachment() {
    const { attachment, reaction, isLoading, refetch } = useCurrentAttachment()
    const { clientId, appointmentId } = useParams()
    const navigate = useNavigate()

    if (isLoading) return <Loading />

    if (!attachment) {
        return <NotFound title="Вкладення не знайдено." />
    }

    return (
        <AttachmentDetail
            attachment={attachment}
            reaction={reaction}
            role="psycho"
            appointmentId={appointmentId!}
            clientId={clientId!}
            onAfterMutation={refetch}
            onAfterDelete={() => navigate(routes.psycho.appointment(clientId!, appointmentId!))}
            extraActions={
                <>
                    <Link to={routes.psycho.client(clientId!)}>
                        <ActionItem
                            icon={<User className="h-6" />}
                            label="Відкрити профіль клієнта"
                        />
                    </Link>
                    <Link to={routes.psycho.appointment(clientId!, appointmentId!)}>
                        <ActionItem icon={<ArrowRight className="h-6" />} label="Відкрити сесію" />
                    </Link>
                </>
            }
        />
    )
}
