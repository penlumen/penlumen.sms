'use client';

import {useId, useState} from 'react';
import {Check, ChevronDown} from 'lucide-react';

import {cn} from '@/lib/utils';
import {Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList} from '@/components/ui/command';
import {Popover, PopoverContent, PopoverTrigger} from '@/components/ui/popover';

export interface SearchableOption {
    value: string;
    label: string;
    /** Shown after the label and searched too, e.g. an email or a reg number. */
    hint?: string;
}

interface SearchableSelectProps {
    value: string;
    onValueChange: (value: string) => void;
    options: SearchableOption[];
    placeholder?: string;
    searchPlaceholder?: string;
    emptyText?: string;
    disabled?: boolean;
    className?: string;
    id?: string;
    'aria-label'?: string;
    'aria-invalid'?: boolean;
}

/**
 * A select with a search box, for long lists (parents, staff, classes):
 * type to narrow the list instead of scrolling through it. It looks like the
 * ordinary select.
 */
export function SearchableSelect({
    value,
    onValueChange,
    options,
    placeholder = 'Select',
    searchPlaceholder = 'Search',
    emptyText = 'Nothing matches.',
    disabled,
    className,
    id,
    'aria-label': ariaLabel,
    'aria-invalid': ariaInvalid,
}: SearchableSelectProps) {
    const [open, setOpen] = useState(false);
    const listId = useId();
    const chosen = options.find((o) => o.value === value);

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <button
                    type='button'
                    id={id}
                    role='combobox'
                    aria-expanded={open}
                    aria-controls={listId}
                    aria-label={ariaLabel}
                    aria-invalid={ariaInvalid}
                    disabled={disabled}
                    className={cn(
                        'border-input focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:bg-input/30 dark:hover:bg-input/50 flex h-9 w-full items-center justify-between gap-2 rounded-md border bg-transparent px-3 py-2 text-left text-sm whitespace-nowrap shadow-xs transition-[color,box-shadow] outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50',
                        className,
                    )}
                >
                    <span className={cn('min-w-0 truncate', !chosen && 'text-muted-foreground')}>
                        {chosen ? chosen.label : placeholder}
                    </span>
                    <ChevronDown className='h-4 w-4 shrink-0 opacity-50'/>
                </button>
            </PopoverTrigger>
            <PopoverContent id={listId} align='start' className='w-[var(--radix-popover-trigger-width)] min-w-56 p-0'>
                <Command>
                    <CommandInput placeholder={searchPlaceholder}/>
                    <CommandList className='max-h-64'>
                        <CommandEmpty>{emptyText}</CommandEmpty>
                        <CommandGroup>
                            {options.map((option) => (
                                <CommandItem
                                    key={option.value}
                                    // cmdk searches this text; the value keeps items with the same name apart.
                                    value={`${option.label} ${option.hint ?? ''} ${option.value}`}
                                    onSelect={() => {
                                        onValueChange(option.value);
                                        setOpen(false);
                                    }}
                                >
                                    <span className='min-w-0 flex-1 truncate'>{option.label}</span>
                                    {option.hint && <span className='truncate text-xs text-muted-foreground'>{option.hint}</span>}
                                    <Check className={cn('h-4 w-4 text-primary', option.value === value ? 'opacity-100' : 'opacity-0')}/>
                                </CommandItem>
                            ))}
                        </CommandGroup>
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    );
}
