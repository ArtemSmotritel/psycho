import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '~/components/ui/button'
import { AssociativeImageBrowser } from '../AssociativeImageBrowser'
import { useAssociativeImageBrowser } from '~/hooks/useAssociativeImageBrowser'
import type { AssociativeImage } from '~/models/associative-image'
import { ImageTooLargeError, prepareImageForWhiteboard } from '~/utils/whiteboard-image'
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types'

interface WhiteboardImageInsertProps {
    excalidrawAPI: ExcalidrawImperativeAPI | null
}

async function insertImageOntoCanvas(
    image: AssociativeImage,
    api: ExcalidrawImperativeAPI,
): Promise<void> {
    const response = await fetch(image.imageUrl, { credentials: 'include' })
    // The library keeps the original. The board gets a copy that follows the same size rule
    // as Excalidraw's own image tool, so the whiteboard server accepts it.
    const prepared = await prepareImageForWhiteboard(await response.blob())

    const dataURL = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onloadend = () => resolve(reader.result as string)
        reader.onerror = reject
        reader.readAsDataURL(prepared.blob)
    })

    const MAX_DIM = 400
    const scale = Math.min(MAX_DIM / prepared.width, MAX_DIM / prepared.height, 1)
    const width = prepared.width * scale
    const height = prepared.height * scale

    // One id for each library image. A second insert of the same image reuses the stored
    // file, because the library never replaces the content of an image.
    const fileId = `assoc-${image.id}`

    api.addFiles([
        {
            id: fileId as any,
            dataURL: dataURL as any,
            mimeType: prepared.blob.type as any,
            created: Date.now(),
        },
    ])

    const { convertToExcalidrawElements } = await import('@excalidraw/excalidraw')
    const newElements = convertToExcalidrawElements([
        {
            type: 'image' as const,
            x: 100,
            y: 100,
            width,
            height,
            fileId: fileId as any,
        },
    ])

    api.updateScene({
        elements: [...api.getSceneElements(), ...newElements],
    })
}

export function WhiteboardImageInsert({ excalidrawAPI }: WhiteboardImageInsertProps) {
    const browser = useAssociativeImageBrowser()
    const [insertingId, setInsertingId] = useState<string | null>(null)

    const handleInsert = async (image: AssociativeImage) => {
        if (!excalidrawAPI) {
            toast.error('Дошка ще не готова.')
            return
        }
        setInsertingId(image.id)
        try {
            await insertImageOntoCanvas(image, excalidrawAPI)
            toast.success(`Зображення «${image.name}» додано на дошку.`)
        } catch (error) {
            toast.error(
                error instanceof ImageTooLargeError
                    ? error.message
                    : 'Не вдалося вставити зображення.',
            )
        } finally {
            setInsertingId(null)
        }
    }

    return (
        <div className="space-y-4">
            <AssociativeImageBrowser
                browser={browser}
                gridClassName="grid grid-cols-2 gap-3"
                emptyDescription="Спочатку додайте зображення на сторінці «Асоціативні зображення»."
                renderItem={(image) => (
                    <div key={image.id} className="border rounded-md p-2 space-y-2">
                        <div className="aspect-square overflow-hidden rounded-md">
                            <img
                                src={image.imageUrl}
                                alt={image.name}
                                className="w-full h-full object-contain"
                            />
                        </div>
                        <p className="text-xs font-medium truncate">{image.name}</p>
                        <Button
                            size="sm"
                            variant="outline"
                            className="w-full"
                            disabled={!excalidrawAPI || insertingId === image.id}
                            onClick={() => handleInsert(image)}
                        >
                            {insertingId === image.id ? 'Вставлення...' : 'Вставити'}
                        </Button>
                    </div>
                )}
            />
        </div>
    )
}
