import { EmptyMessage } from '../common/EmptyMessage'

interface WhiteboardSnapshotProps {
    url?: string | null
}

export function WhiteboardSnapshot({ url }: WhiteboardSnapshotProps) {
    return (
        <div className="mt-6 space-y-2">
            <h3 className="text-lg font-semibold">Знімок дошки</h3>
            {url ? (
                <img src={url} alt="Знімок дошки" className="w-full rounded-md border" />
            ) : (
                <EmptyMessage title="Знімка дошки немає." />
            )}
        </div>
    )
}
