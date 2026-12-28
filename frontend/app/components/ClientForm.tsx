import { toast } from 'sonner'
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
import { Label } from '@/components/ui/label'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import * as z from 'zod'
import { Button } from '@/components/ui/button'
import { useState } from 'react'

// Username validation regex
const telegramRegex = /^[a-zA-Z0-9_]+$/
const instagramRegex = /(?:@)([A-Za-z0-9_](?:(?:[A-Za-z0-9_]|(?:\.(?!\.))){0,28}(?:[A-Za-z0-9_]))?)/

const formSchema = z.object({
    username: z.string().min(2, {
        message: 'Імʼя користувача має містити щонайменше 2 символи.',
    }),
    name: z.string().optional(),
    phone: z.string().optional(),
    telegram: z
        .string()
        .optional()
        .refine((val) => !val || val.startsWith('@'), {
            message: 'Імʼя користувача Telegram має починатися з @',
        })
        .refine((val) => !val || telegramRegex.test(val.slice(1)), {
            message: 'Імʼя користувача Telegram може містити лише літери, цифри та підкреслення',
        }),
    instagram: z
        .string()
        .optional()
        .refine((val) => !val || val.startsWith('@'), {
            message: 'Імʼя користувача Instagram має починатися з @',
        })
        .refine((val) => !val || instagramRegex.test(val), {
            message:
                'Імʼя користувача Instagram може містити лише літери, цифри, крапки та підкреслення',
        }),
})

type FormValues = z.infer<typeof formSchema>

interface ClientFormProps {
    mode: 'add' | 'edit'
    trigger: React.ReactNode
    initialData?: Partial<FormValues>
    email?: string
    onSubmit: (values: FormValues) => Promise<void>
}

export function ClientForm({ mode, trigger, initialData, email, onSubmit }: ClientFormProps) {
    const [open, setOpen] = useState(false)
    const [isSubmitting, setIsSubmitting] = useState(false)

    const form = useForm<FormValues>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            username: '',
            name: '',
            phone: '',
            telegram: '',
            instagram: '',
            ...initialData,
        },
    })

    async function handleSubmit(values: FormValues) {
        setIsSubmitting(true)
        try {
            await onSubmit(values)
            setOpen(false)
        } catch {
            toast.error('Не вдалося зберегти. Спробуйте ще раз.')
        } finally {
            setIsSubmitting(false)
        }
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>
                        {mode === 'add' ? 'Додати клієнта' : 'Редагувати клієнта'}
                    </DialogTitle>
                    <DialogDescription>
                        {mode === 'add'
                            ? 'Додайте нового клієнта до вашої практики. Обовʼязкове лише імʼя користувача.'
                            : 'Оновіть інформацію про клієнта. Обовʼязкове лише імʼя користувача.'}
                    </DialogDescription>
                </DialogHeader>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
                        <FormField
                            control={form.control}
                            name="username"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Імʼя користувача *</FormLabel>
                                    <FormControl>
                                        <Input placeholder="ivanpetrenko" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="name"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Повне імʼя</FormLabel>
                                    <FormControl>
                                        <Input placeholder="Іван Петренко" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <div className="space-y-2">
                            <Label htmlFor="client-form-email">Електронна пошта</Label>
                            <Input id="client-form-email" value={email ?? ''} disabled readOnly />
                        </div>
                        <FormField
                            control={form.control}
                            name="phone"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Телефон</FormLabel>
                                    <FormControl>
                                        <Input placeholder="+380501234567" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="telegram"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Telegram</FormLabel>
                                    <FormControl>
                                        <Input placeholder="@username" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="instagram"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Instagram</FormLabel>
                                    <FormControl>
                                        <Input placeholder="@username" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <div className="flex justify-end space-x-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setOpen(false)}
                                disabled={isSubmitting}
                            >
                                Скасувати
                            </Button>
                            <Button type="submit" disabled={isSubmitting}>
                                {mode === 'add' ? 'Додати клієнта' : 'Зберегти зміни'}
                            </Button>
                        </div>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    )
}
