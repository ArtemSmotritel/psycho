// TODO: import exportToBlob lazily to reduce initial bundle size (EDG-47)
import { exportToBlob } from '@excalidraw/excalidraw'
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types'

// The server rejects a longer data URL with 400. Server name: the `max` of `snapshotDataUrl`
// in `backend/src/features/appointments/routes.ts`. The two apps share no package, so change both places together.
export const MAX_SNAPSHOT_DATA_URL_LENGTH = 2_800_000

// Longest side of the exported image in pixels, from the largest to the smallest.
// `null` means the full size of the board. A board with photos is often too large at full size.
export const SNAPSHOT_SIZE_STEPS: readonly (number | null)[] = [null, 2000, 1400, 1000, 600]

const DATA_URL_PREFIX_LENGTH = 'data:image/png;base64,'.length

const blobToDataUrl = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onloadend = () => resolve(reader.result as string)
        reader.onerror = reject
        reader.readAsDataURL(blob)
    })

/** True when the board holds at least one element that the user has not deleted. */
export const boardHasContent = (api: ExcalidrawImperativeAPI): boolean =>
    api.getSceneElements().some((element) => !element.isDeleted)

/**
 * Exports the board as a PNG data URL that the server accepts.
 * Tries the full size first, then smaller sizes. Returns null if no size fits or an export fails.
 */
export const createSnapshotDataUrl = async (
    api: ExcalidrawImperativeAPI,
): Promise<string | null> => {
    for (const maxWidthOrHeight of SNAPSHOT_SIZE_STEPS) {
        try {
            const blob = await exportToBlob({
                elements: api.getSceneElements(),
                files: api.getFiles(),
                mimeType: 'image/png',
                ...(maxWidthOrHeight !== null && { maxWidthOrHeight }),
            })
            // Base64 turns every 3 bytes into 4 characters. Skip the conversion when the blob is already too large.
            const estimatedLength = DATA_URL_PREFIX_LENGTH + Math.ceil(blob.size / 3) * 4
            if (estimatedLength > MAX_SNAPSHOT_DATA_URL_LENGTH) continue
            const dataUrl = await blobToDataUrl(blob)
            if (dataUrl.length <= MAX_SNAPSHOT_DATA_URL_LENGTH) return dataUrl
        } catch {
            return null
        }
    }
    return null
}
