import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog'
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import * as z from 'zod'
import { useState } from 'react'
import { clientService } from '~/services/client.service'
import { invitationService } from '~/services/invitation.service'

const formSchema = z.object({
    email: z.string().email({ message: 'Введіть дійсну адресу електронної пошти.' }),
})

type FormValues = z.infer<typeof formSchema>

interface AddClientByEmailDialogProps {
    trigger: React.ReactNode
    onSuccess: () => void
}

type DialogState =
    | { type: 'form' }
    | { type: 'not-found'; email: string }
    | { type: 'invite-sending' }
    | { type: 'invite-sent'; inviteLink: string }

export function AddClientByEmailDialog({ trigger, onSuccess }: AddClientByEmailDialogProps) {
    const [open, setOpen] = useState(false)
    const [serverError, setServerError] = useState<string | null>(null)
    const [dialogState, setDialogState] = useState<DialogState>({ type: 'form' })
    const [copied, setCopied] = useState(false)

    const form = useForm<FormValues>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            email: '',
        },
    })

    const isSubmitting = form.formState.isSubmitting

    async function handleSubmit(values: FormValues) {
        setServerError(null)
        try {
            await clientService.addByEmailForPsycho(values.email)
            form.reset()
            setOpen(false)
            onSuccess()
        } catch (err: any) {
            const errorCode = err?.response?.data?.error
            if (errorCode === 'ClientNotFound') {
                setDialogState({ type: 'not-found', email: values.email })
            } else if (errorCode === 'AlreadyLinked') {
                setServerError('Цей клієнт уже є у вашому списку.')
            } else {
                setServerError('Щось пішло не так. Спробуйте ще раз.')
            }
        }
    }

    async function handleSendInvitation(email: string) {
        setServerError(null)
        setDialogState({ type: 'invite-sending' })
        try {
            const res = await invitationService.createForPsycho(email)
            setDialogState({ type: 'invite-sent', inviteLink: res.data.inviteLink })
        } catch (err: any) {
            const message = err?.response?.data?.message || 'Не вдалося надіслати запрошення.'
            setServerError(message)
            setDialogState({ type: 'not-found', email })
        }
    }

    async function handleCopyLink(link: string) {
        await navigator.clipboard.writeText(link)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
    }

    function handleOpenChange(next: boolean) {
        setOpen(next)
        if (!next) {
            form.reset()
            setServerError(null)
            setDialogState({ type: 'form' })
            setCopied(false)
        }
    }

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>Додати клієнта</DialogTitle>
                    <DialogDescription>
                        {dialogState.type === 'invite-sent'
                            ? 'Поділіться цим посиланням з клієнтом, щоб клієнт міг приєднатися.'
                            : 'Введіть адресу електронної пошти клієнта, щоб додати його до списку.'}
                    </DialogDescription>
                </DialogHeader>

                {dialogState.type === 'form' && (
                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
                            <FormField
                                control={form.control}
                                name="email"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Електронна пошта</FormLabel>
                                        <FormControl>
                                            <Input
                                                placeholder="client@example.com"
                                                type="email"
                                                {...field}
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            {serverError && (
                                <p className="text-sm font-medium text-destructive">
                                    {serverError}
                                </p>
                            )}
                            <div className="flex justify-end space-x-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => handleOpenChange(false)}
                                >
                                    Скасувати
                                </Button>
                                <Button type="submit" disabled={isSubmitting}>
                                    {isSubmitting ? 'Додавання...' : 'Додати клієнта'}
                                </Button>
                            </div>
                        </form>
                    </Form>
                )}

                {dialogState.type === 'not-found' && (
                    <div className="space-y-4">
                        <p className="text-sm text-muted-foreground">
                            Обліковий запис для <strong>{dialogState.email}</strong> не знайдено.
                            Надіслати клієнту посилання із запрошенням?
                        </p>
                        {serverError && (
                            <p className="text-sm font-medium text-destructive">{serverError}</p>
                        )}
                        <div className="flex justify-end space-x-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                    setServerError(null)
                                    setDialogState({ type: 'form' })
                                }}
                            >
                                Назад
                            </Button>
                            <Button onClick={() => handleSendInvitation(dialogState.email)}>
                                Надіслати запрошення
                            </Button>
                        </div>
                    </div>
                )}

                {dialogState.type === 'invite-sending' && (
                    <div className="flex items-center justify-center py-6">
                        <p className="text-sm text-muted-foreground">Створення запрошення...</p>
                    </div>
                )}

                {dialogState.type === 'invite-sent' && (
                    <div className="space-y-4">
                        <div className="flex items-center gap-2">
                            <Input readOnly value={dialogState.inviteLink} className="text-xs" />
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="shrink-0"
                                onClick={() => handleCopyLink(dialogState.inviteLink)}
                            >
                                {copied ? 'Скопійовано!' : 'Копіювати'}
                            </Button>
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Надішліть це посилання клієнту. За ним клієнт зареєструється й
                            автоматично зʼєднається з вами.
                        </p>
                        <div className="flex justify-end">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => handleOpenChange(false)}
                            >
                                Готово
                            </Button>
                        </div>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    )
}
