import { Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { ConfirmAction } from './ConfirmAction'

interface ConfirmDeleteButtonProps {
    /** Accusative case, lowercase: it follows the verb «Видалити». */
    itemLabel: string
    description?: string
    onConfirm: () => void
    trigger?: ReactNode
    confirmText?: string
    title?: string
}

export function ConfirmDeleteButton({
    itemLabel,
    description,
    onConfirm,
    trigger,
    confirmText = 'Видалити',
    title,
}: ConfirmDeleteButtonProps) {
    const defaultTrigger = (
        <Button type="button" variant="destructive" size="sm">
            <Trash2 className="mr-1 h-3.5 w-3.5" />
            Видалити
        </Button>
    )
    return (
        <ConfirmAction
            trigger={trigger ?? defaultTrigger}
            title={title ?? `Видалити ${itemLabel}?`}
            description={
                description ??
                `Ви впевнені, що хочете видалити ${itemLabel}? Цю дію не можна скасувати.`
            }
            confirmText={confirmText}
            onConfirm={onConfirm}
        />
    )
}
