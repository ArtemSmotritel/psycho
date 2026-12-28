import { Button } from '@/components/ui/button'
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from '@/components/ui/form'
import { Image as ImageIcon } from 'lucide-react'
import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod'
import { useObjectUrl } from '~/hooks/useObjectUrl'

const MAX_FILE_SIZE = 5000000 // 5MB
const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']

const formSchema = z.object({
    name: z.string().min(2, {
        message: 'Назва зображення має містити щонайменше 2 символи.',
    }),
    file: z
        .custom<FileList>()
        .refine((files) => files?.length === 1, 'Зображення обовʼязкове.')
        .refine((files) => files?.[0]?.size <= MAX_FILE_SIZE, `Максимальний розмір файлу — 5 МБ.`)
        .refine(
            (files) => ACCEPTED_IMAGE_TYPES.includes(files?.[0]?.type),
            'Підтримуються лише формати .jpg, .jpeg, .png і .webp.',
        ),
})

type FormValues = z.infer<typeof formSchema>

interface AddImageDialogProps {
    onAddImage: (name: string, file: File) => void
}

export function AddImageDialog({ onAddImage }: AddImageDialogProps) {
    const [isOpen, setIsOpen] = useState(false)
    const [previewFile, setPreviewFile] = useState<File | null>(null)
    const preview = useObjectUrl(previewFile ?? '')

    const form = useForm<FormValues>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            name: '',
        },
    })

    useEffect(() => {
        if (!isOpen) {
            setPreviewFile(null)
            form.reset()
        }
    }, [isOpen, form])

    function handleSubmit(values: FormValues) {
        onAddImage(values.name, values.file[0])
        form.reset()
        setIsOpen(false)
    }

    const handleFileChange = (files: FileList | null) => {
        setPreviewFile(files?.[0] ?? null)
        form.setValue('file', files as FileList)
    }

    return (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
                <Button>
                    <ImageIcon className="mr-2 h-4 w-4" />
                    Додати зображення
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>Нове зображення</DialogTitle>
                </DialogHeader>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
                        <FormField
                            control={form.control}
                            name="name"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Назва зображення</FormLabel>
                                    <FormControl>
                                        <Input placeholder="Введіть назву зображення" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="file"
                            render={({
                                field: { onChange: _onChange, value: _value, ...field },
                            }) => (
                                <FormItem>
                                    <FormLabel>Файл зображення</FormLabel>
                                    <FormControl>
                                        <Input
                                            type="file"
                                            accept={ACCEPTED_IMAGE_TYPES.join(',')}
                                            onChange={(e) => handleFileChange(e.target.files)}
                                            {...field}
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        {preview && (
                            <div className="mt-4">
                                <div className="relative aspect-square w-full overflow-hidden rounded-lg border">
                                    <img
                                        src={preview}
                                        alt="Попередній перегляд"
                                        className="h-full w-full object-cover"
                                    />
                                </div>
                            </div>
                        )}
                        <div className="flex justify-end space-x-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setIsOpen(false)}
                            >
                                Скасувати
                            </Button>
                            <Button type="submit">Додати зображення</Button>
                        </div>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    )
}
