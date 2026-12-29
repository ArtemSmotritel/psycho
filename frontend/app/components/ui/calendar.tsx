'use client'

import * as React from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { DayPicker } from 'react-day-picker'
import { uk } from 'date-fns/locale'

import { cn } from '~/lib/utils'
import { buttonVariants } from '~/components/ui/button'

function Calendar({
    className,
    classNames,
    showOutsideDays = true,
    ...props
}: React.ComponentProps<typeof DayPicker>) {
    return (
        <DayPicker
            locale={uk}
            weekStartsOn={1}
            showOutsideDays={showOutsideDays}
            className={cn('p-3', className)}
            classNames={{
                months: 'relative flex flex-col sm:flex-row gap-4',
                month: 'flex flex-col gap-4',
                month_caption: 'flex h-7 w-full items-center justify-center',
                caption_label: 'text-sm font-medium',
                nav: 'absolute inset-x-0 top-0 flex items-center justify-between',
                button_previous: cn(
                    buttonVariants({ variant: 'outline' }),
                    'size-7 bg-transparent p-0 opacity-50 hover:opacity-100',
                ),
                button_next: cn(
                    buttonVariants({ variant: 'outline' }),
                    'size-7 bg-transparent p-0 opacity-50 hover:opacity-100',
                ),
                month_grid: 'w-full border-collapse',
                weekdays: 'flex',
                weekday: 'text-muted-foreground w-8 font-normal text-[0.8rem]',
                week: 'flex w-full mt-2',
                day: 'relative size-8 p-0 text-center text-sm focus-within:z-20',
                day_button: cn(buttonVariants({ variant: 'ghost' }), 'size-8 p-0 font-normal'),
                range_start: 'rounded-l-md bg-accent',
                range_middle:
                    'bg-accent [&>button]:!bg-transparent [&>button]:!text-accent-foreground',
                range_end: 'rounded-r-md bg-accent',
                selected:
                    '[&>button]:bg-primary [&>button]:text-primary-foreground [&>button:hover]:bg-primary [&>button:hover]:text-primary-foreground',
                today: '[&:not([aria-selected])>button]:bg-accent [&:not([aria-selected])>button]:text-accent-foreground',
                outside: '[&:not([aria-selected])>button]:text-muted-foreground',
                disabled: 'text-muted-foreground opacity-50',
                hidden: 'invisible',
                ...classNames,
            }}
            components={{
                Chevron: ({ orientation, className, ...chevronProps }) =>
                    orientation === 'left' ? (
                        <ChevronLeft className={cn('size-4', className)} {...chevronProps} />
                    ) : (
                        <ChevronRight className={cn('size-4', className)} {...chevronProps} />
                    ),
            }}
            {...props}
        />
    )
}

export { Calendar }
