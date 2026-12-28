import { Button } from '@/components/ui/button'
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table'
import type { ColumnDef, ColumnFiltersState, SortingState, FilterFn } from '@tanstack/react-table'
import {
    flexRender,
    getCoreRowModel,
    getFilteredRowModel,
    getPaginationRowModel,
    getSortedRowModel,
    useReactTable,
} from '@tanstack/react-table'
import { useState } from 'react'
import { isToday } from 'date-fns'
import { APPOINTMENT_STATUS_LABELS, formatAppDate, formatTime } from '~/utils/utils'
import { routes } from '~/lib/routes'
import { Checkbox } from '@/components/ui/checkbox'
import { ArrowUpDown, MoreHorizontal } from 'lucide-react'
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useNavigate } from 'react-router'
import { SessionForm } from '@/components/SessionForm'
import { DataTablePagination } from '~/components/common/DataTablePagination'
import type { AppointmentWithClient } from '~/models/appointment'
import { Loading } from '~/components/common/Loading'
import { useCreateAppointment } from '~/hooks/useCreateAppointment'
import { useResource } from '~/hooks/useResource'

type SessionsTableProps = {
    loadAppointments: () => Promise<AppointmentWithClient[]>
    /** When set, the schedule form pre-fills this client and locks the client field. */
    clientId?: string
    /** Re-runs the loader when it changes. */
    deps?: unknown[]
}

export function SessionsTable({ loadAppointments, clientId, deps = [] }: SessionsTableProps) {
    const navigate = useNavigate()

    const {
        data: appointments,
        isLoading,
        error,
        refetch: fetchAppointments,
    } = useResource<AppointmentWithClient[]>(loadAppointments, deps, {
        initial: [],
        errorMessage: 'Не вдалося завантажити сесії. Спробуйте ще раз.',
    })
    const data = appointments ?? []

    const [sorting, setSorting] = useState<SortingState>([])
    const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])

    const { handleCreate: handleAddSession, isCreating } = useCreateAppointment(fetchAppointments)

    const todayFilterFn: FilterFn<AppointmentWithClient> = (row, columnId) => {
        const value = row.getValue(columnId) as string
        return isToday(new Date(value))
    }

    const columns: ColumnDef<AppointmentWithClient>[] = [
        {
            id: 'index',
            header: '#',
            cell: ({ row }) => {
                return row.index + 1
            },
        },
        {
            accessorKey: 'startTime',
            header: ({ column }) => {
                return (
                    <Button
                        variant="ghost"
                        onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
                    >
                        Початок
                        <ArrowUpDown className="ml-2 h-4 w-4" />
                    </Button>
                )
            },
            cell: ({ row }) => {
                const startTime = row.getValue('startTime') as string
                return formatAppDate(startTime)
            },
            filterFn: todayFilterFn,
        },
        {
            accessorKey: 'endTime',
            header: 'Кінець',
            cell: ({ row }) => {
                const endTime = row.getValue('endTime') as string
                return formatTime(endTime)
            },
        },
        {
            accessorKey: 'status',
            header: 'Статус',
            cell: ({ row }) => APPOINTMENT_STATUS_LABELS[row.original.status],
        },
        {
            accessorKey: 'clientName',
            header: 'Клієнт',
        },
        {
            accessorKey: 'notesCount',
            header: 'Нотатки',
        },
        {
            accessorKey: 'impressionsCount',
            header: 'Враження',
        },
        {
            accessorKey: 'recommendationsCount',
            header: 'Рек.',
        },
        {
            id: 'actions',
            enableHiding: false,
            cell: ({ row }) => {
                const appointment = row.original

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
                                    onClick={() =>
                                        navigate(
                                            routes.psycho.appointment(
                                                appointment.clientId,
                                                appointment.id,
                                            ),
                                        )
                                    }
                                >
                                    Переглянути сесію
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    onClick={() =>
                                        navigate(routes.psycho.client(appointment.clientId))
                                    }
                                >
                                    Переглянути профіль клієнта
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                )
            },
        },
    ]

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

    const handleShowOnlyToday = (checked: boolean) => {
        if (checked) {
            setColumnFilters([{ id: 'startTime', value: true }])
        } else {
            setColumnFilters([])
        }
    }

    if (isLoading) {
        return <Loading text="Завантаження сесій..." />
    }

    if (error) {
        return <p className="text-destructive">{error}</p>
    }

    return (
        <>
            <div className="flex justify-between items-center mb-4">
                <div className="flex items-center space-x-4">
                    <div className="flex items-center space-x-2">
                        <Checkbox
                            id="showOnlyToday"
                            checked={columnFilters.some((filter) => filter.id === 'startTime')}
                            onCheckedChange={handleShowOnlyToday}
                        />
                        <label
                            htmlFor="showOnlyToday"
                            className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                        >
                            Показати лише сьогоднішні сесії
                        </label>
                    </div>
                </div>
                <SessionForm
                    mode="add"
                    trigger={
                        <Button disabled={isCreating}>
                            {isCreating ? 'Планування...' : 'Запланувати сесію'}
                        </Button>
                    }
                    initialData={clientId ? { clientId } : undefined}
                    lockClient={Boolean(clientId)}
                    onSubmit={handleAddSession}
                />
            </div>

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
                                        navigate(
                                            routes.psycho.appointment(
                                                row.original.clientId,
                                                row.original.id,
                                            ),
                                        )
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
                                <TableCell colSpan={columns.length} className="h-24 text-center">
                                    Сесій не знайдено.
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
    )
}
