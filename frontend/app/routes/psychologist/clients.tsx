import { Button } from '@/components/ui/button'
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table'
import { AppPageHeader } from '~/components/common/AppPageHeader'
import { PageContainer } from '~/components/common/PageContainer'
import type { ColumnDef, ColumnFiltersState, SortingState } from '@tanstack/react-table'
import {
    flexRender,
    getCoreRowModel,
    getFilteredRowModel,
    getPaginationRowModel,
    getSortedRowModel,
    useReactTable,
} from '@tanstack/react-table'
import { useState, useEffect, useCallback } from 'react'
import { ArrowUpDown, MoreHorizontal } from 'lucide-react'
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Link, useNavigate } from 'react-router'
import { DataTablePagination } from '~/components/common/DataTablePagination'
import { AddClientByEmailDialog } from '@/components/AddClientByEmailDialog'
import { clientService } from '~/services/client.service'
import type { ClientListItem } from '~/models/client'
import { formatAppDate } from '~/utils/utils'
import { ProtectedRoute } from '~/components/common/ProtectedRoute'
import { routes } from '~/lib/routes'

function AppointmentLinkCell({
    clientId,
    appointment,
}: {
    clientId: string
    appointment: { id: string; startTime: string } | null
}) {
    if (!appointment) return '-'
    return (
        <Link
            to={routes.psycho.appointment(clientId, appointment.id)}
            onClick={(e) => e.stopPropagation()}
            className="underline-offset-4 hover:underline"
        >
            {formatAppDate(appointment.startTime)}
        </Link>
    )
}

const columns: ColumnDef<ClientListItem>[] = [
    {
        id: 'index',
        header: '#',
        cell: ({ row }) => {
            return row.index + 1
        },
    },
    {
        accessorKey: 'name',
        header: ({ column }) => {
            return (
                <Button
                    variant="ghost"
                    onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
                >
                    Імʼя
                    <ArrowUpDown className="ml-2 h-4 w-4" />
                </Button>
            )
        },
    },
    {
        accessorKey: 'email',
        header: ({ column }) => {
            return (
                <Button
                    variant="ghost"
                    onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
                >
                    Електронна пошта
                    <ArrowUpDown className="ml-2 h-4 w-4" />
                </Button>
            )
        },
    },
    {
        id: 'nextAppointment',
        accessorFn: (client) => client.nextAppointment?.startTime ?? null,
        header: 'Майбутня сесія',
        cell: ({ row }) => {
            const client = row.original
            return <AppointmentLinkCell clientId={client.id} appointment={client.nextAppointment} />
        },
    },
    {
        id: 'lastAppointment',
        accessorFn: (client) => client.lastAppointment?.startTime ?? null,
        header: 'Остання сесія',
        cell: ({ row }) => {
            const client = row.original
            return <AppointmentLinkCell clientId={client.id} appointment={client.lastAppointment} />
        },
    },
    {
        id: 'actions',
        enableHiding: false,
        cell: ({ row }) => {
            const client = row.original
            const navigate = useNavigate()

            return (
                // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
                <div onClick={(e) => e.stopPropagation()}>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                                <span className="sr-only">Відкрити меню</span>
                                <MoreHorizontal className="h-4 w-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Дії</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                                onClick={() => navigate(routes.psycho.client(client.id))}
                            >
                                Переглянути профіль клієнта
                            </DropdownMenuItem>
                            <DropdownMenuItem
                                onClick={() =>
                                    navigate(routes.psycho.clientAppointments(client.id))
                                }
                            >
                                Переглянути історію сесій
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            )
        },
    },
]

export default function Clients() {
    const navigate = useNavigate()
    const [data, setData] = useState<ClientListItem[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [sorting, setSorting] = useState<SortingState>([])
    const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])

    const fetchClients = useCallback(async () => {
        setLoading(true)
        setError(null)
        try {
            const res = await clientService.getListForPsycho()
            setData(res.data.clients)
        } catch {
            setError('Не вдалося завантажити клієнтів. Спробуйте ще раз.')
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        fetchClients()
    }, [fetchClients])

    const table = useReactTable({
        data,
        columns,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        onSortingChange: setSorting,
        onColumnFiltersChange: setColumnFilters,
        state: {
            sorting,
            columnFilters,
        },
    })

    return (
        <ProtectedRoute allowedRoles={['psycho']}>
            <PageContainer>
                <AppPageHeader text="Клієнти" />

                <div className="flex justify-between items-center mb-4">
                    <div />
                    <AddClientByEmailDialog
                        onSuccess={fetchClients}
                        trigger={<Button>Додати клієнта</Button>}
                    />
                </div>

                {error && (
                    <div className="mb-4 rounded-md border border-destructive p-3 text-sm text-destructive">
                        {error}
                    </div>
                )}

                {loading ? (
                    <div className="py-8 text-center text-sm text-muted-foreground">
                        Завантаження клієнтів...
                    </div>
                ) : (
                    <>
                        <div className="rounded-md border">
                            <Table>
                                <TableHeader>
                                    {table.getHeaderGroups().map((headerGroup) => (
                                        <TableRow key={headerGroup.id}>
                                            {headerGroup.headers.map((header) => (
                                                <TableHead key={header.id}>
                                                    {header.isPlaceholder
                                                        ? null
                                                        : flexRender(
                                                              header.column.columnDef.header,
                                                              header.getContext(),
                                                          )}
                                                </TableHead>
                                            ))}
                                        </TableRow>
                                    ))}
                                </TableHeader>
                                <TableBody>
                                    {table.getRowModel().rows?.length ? (
                                        table.getRowModel().rows.map((row) => (
                                            <TableRow
                                                key={row.id}
                                                data-state={row.getIsSelected() && 'selected'}
                                                className="cursor-pointer"
                                                onClick={() =>
                                                    navigate(routes.psycho.client(row.original.id))
                                                }
                                            >
                                                {row.getVisibleCells().map((cell) => (
                                                    <TableCell key={cell.id}>
                                                        {flexRender(
                                                            cell.column.columnDef.cell,
                                                            cell.getContext(),
                                                        )}
                                                    </TableCell>
                                                ))}
                                            </TableRow>
                                        ))
                                    ) : (
                                        <TableRow>
                                            <TableCell
                                                colSpan={columns.length}
                                                className="h-24 text-center"
                                            >
                                                Клієнтів не знайдено.
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </div>

                        <div className="mt-4">
                            <DataTablePagination table={table} />
                        </div>
                    </>
                )}
            </PageContainer>
        </ProtectedRoute>
    )
}
