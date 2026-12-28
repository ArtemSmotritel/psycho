import { Card, CardContent, CardHeader, CardFooter } from '@/components/ui/card'
import { AppPageHeader } from '~/components/common/AppPageHeader'
import { PageContainer } from '~/components/common/PageContainer'
import { Input } from '@/components/ui/input'
import { useState, useEffect } from 'react'
import { Trash2, Save, X, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyMessage } from '~/components/common/EmptyMessage'
import { Loading } from '~/components/common/Loading'
import { AddImageDialog } from '~/components/AddImageDialog'
import { ConfirmDeleteButton } from '~/components/common/ConfirmDeleteButton'
import { ImagePreview } from '~/components/common/ImagePreview'
import { toast } from 'sonner'
import { associativeImageService } from '~/services/associative-image.service'
import { fileService } from '~/services/file.service'
import type { AssociativeImage } from '~/models/associative-image'
import { ProtectedRoute } from '~/components/common/ProtectedRoute'

interface ImageCardProps {
    image: AssociativeImage
    onDelete: (id: string) => void
    onSaveEdit: (id: string, newName: string) => void
}

function ImageCard({ image, onDelete, onSaveEdit }: ImageCardProps) {
    const [editingName, setEditingName] = useState<{ id: string; name: string } | null>(null)

    const handleStartEdit = (currentName: string) => {
        setEditingName({ id: image.id, name: currentName })
    }

    const handleCancelEdit = () => {
        setEditingName(null)
    }

    const handleSaveEdit = () => {
        if (!editingName) return
        onSaveEdit(image.id, editingName.name)
        setEditingName(null)
    }

    return (
        <Card className="group">
            <CardHeader>
                <Input
                    value={editingName?.id === image.id ? editingName.name : image.name}
                    onChange={(e) => setEditingName({ id: image.id, name: e.target.value })}
                    onFocus={() => handleStartEdit(image.name)}
                    className="border-0 bg-transparent p-0 text-lg font-semibold focus-visible:ring-0"
                />
            </CardHeader>
            <CardContent>
                <ImagePreview src={image.imageUrl} alt={image.name} />
            </CardContent>
            <CardFooter className="flex justify-between items-center">
                <ConfirmDeleteButton
                    itemLabel="зображення"
                    trigger={
                        <Button
                            variant="ghost"
                            size="icon"
                            className="opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                            <Trash2 className="h-4 w-4 mr-2" />
                        </Button>
                    }
                    onConfirm={() => onDelete(image.id)}
                />
                {editingName?.id === image.id && (
                    <div className="flex space-x-2">
                        <Button variant="ghost" size="sm" onClick={handleCancelEdit}>
                            <X className="h-4 w-4 mr-2" />
                            Скасувати
                        </Button>
                        <Button size="sm" onClick={handleSaveEdit}>
                            <Save className="h-4 w-4 mr-2" />
                            Зберегти
                        </Button>
                    </div>
                )}
            </CardFooter>
        </Card>
    )
}

const PAGE_SIZE = 20

export default function AssociativeImages() {
    const [images, setImages] = useState<AssociativeImage[]>([])
    const [total, setTotal] = useState(0)
    const [searchQuery, setSearchQuery] = useState('')
    const [debouncedSearch, setDebouncedSearch] = useState('')
    const [loading, setLoading] = useState(true)
    const [loadingMore, setLoadingMore] = useState(false)

    useEffect(() => {
        const timer = setTimeout(() => setDebouncedSearch(searchQuery), 300)
        return () => clearTimeout(timer)
    }, [searchQuery])

    useEffect(() => {
        setLoading(true)
        associativeImageService
            .getListForPsycho({ search: debouncedSearch, limit: PAGE_SIZE, offset: 0 })
            .then((res) => {
                setImages(res.data.images)
                setTotal(res.data.total)
            })
            .catch(() => {
                toast.error('Не вдалося завантажити зображення.')
            })
            .finally(() => {
                setLoading(false)
            })
    }, [debouncedSearch])

    const handleLoadMore = async () => {
        setLoadingMore(true)
        try {
            const res = await associativeImageService.getListForPsycho({
                search: debouncedSearch,
                limit: PAGE_SIZE,
                offset: images.length,
            })
            setImages([...images, ...res.data.images])
            setTotal(res.data.total)
        } catch {
            toast.error('Не вдалося завантажити більше зображень.')
        } finally {
            setLoadingMore(false)
        }
    }

    const handleAddImage = async (name: string, file: File) => {
        try {
            const uploadRes = await fileService.upload(file)
            const fileId = uploadRes.data.id
            const res = await associativeImageService.createForPsycho({ name, fileId })
            setImages([res.data.image, ...images])
            setTotal((t) => t + 1)
        } catch {
            toast.error('Не вдалося додати зображення.')
        }
    }

    const handleDeleteImage = async (id: string) => {
        try {
            await associativeImageService.deleteForPsycho(id)
            setImages(images.filter((image) => image.id !== id))
            setTotal((t) => t - 1)
        } catch {
            toast.error('Не вдалося видалити зображення.')
        }
    }

    const handleSaveEdit = async (id: string, newName: string) => {
        try {
            const res = await associativeImageService.updateNameForPsycho(id, { name: newName })
            setImages(images.map((img) => (img.id === id ? res.data.image : img)))
        } catch {
            toast.error('Не вдалося перейменувати зображення.')
        }
    }

    return (
        <ProtectedRoute allowedRoles={['psycho']}>
            <PageContainer>
                <AppPageHeader text="Асоціативні зображення" />

                <div className="flex flex-col sm:flex-row items-center gap-8 mb-6">
                    <div className="relative w-full sm:w-64">
                        <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Пошук зображень..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-8"
                        />
                    </div>
                    <AddImageDialog onAddImage={handleAddImage} />
                </div>

                {loading && <Loading />}

                {!loading && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                        {images.map((image) => (
                            <ImageCard
                                key={image.id}
                                image={image}
                                onDelete={handleDeleteImage}
                                onSaveEdit={handleSaveEdit}
                            />
                        ))}
                    </div>
                )}

                {!loading && images.length < total && (
                    <div className="flex justify-center mt-6">
                        <Button variant="outline" onClick={handleLoadMore} disabled={loadingMore}>
                            {loadingMore ? 'Завантаження...' : 'Показати більше'}
                        </Button>
                    </div>
                )}

                {!loading && images.length === 0 && !debouncedSearch && (
                    <EmptyMessage
                        title="Немає зображень"
                        description="Додайте нове зображення, щоб побачити його тут"
                    />
                )}
                {!loading && images.length === 0 && debouncedSearch && (
                    <EmptyMessage
                        title="Немає збігів"
                        description="За вашим запитом зображень не знайдено"
                    />
                )}
            </PageContainer>
        </ProtectedRoute>
    )
}
