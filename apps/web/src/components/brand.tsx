'use client';

import {createContext, useContext, useState, type ReactNode} from 'react';

import {cn} from '@/lib/utils';

/** The school's name and logo from School Settings, loaded on the server by the root layout. */
export interface Brand {
    name: string | null;
    logo: string | null;
}

const BrandContext = createContext<Brand>({name: null, logo: null});

export function BrandProvider({brand, children}: { brand: Brand; children: ReactNode }) {
    return <BrandContext.Provider value={brand}>{children}</BrandContext.Provider>;
}

/** The school's name ("School" until it's set) and logo (null without one). */
export function useBrand() {
    const brand = useContext(BrandContext);
    return {name: brand.name || 'School', logo: brand.logo};
}

/** "Penlumen Demo School" -> "PDS" (up to three words). */
export const brandInitials = (name: string) =>
    name.split(/\s+/).filter((w) => /^[A-Za-z0-9]/.test(w)).slice(0, 3).map((w) => w[0]).join('').toUpperCase() || 'S';

/**
 * The school's logo, or its initials in a grey square when it has none (or
 * the file fails to load). Size it with className, e.g. "h-7 w-7".
 */
export function SchoolLogo({className, rounded = false}: { className?: string; rounded?: boolean }) {
    const {name, logo} = useBrand();
    const [failed, setFailed] = useState(false);
    if (logo && !failed) {
        return (
            // eslint-disable-next-line @next/next/no-img-element
            <img
                src={logo}
                alt={`${name} logo`}
                className={cn('object-contain', rounded && 'rounded-full', className)}
                onError={() => setFailed(true)}
            />
        );
    }
    return (
        <span
            role='img'
            aria-label={`${name} logo`}
            className={cn(
                'inline-flex shrink-0 items-center justify-center bg-muted text-[10px] font-bold leading-none text-muted-foreground',
                rounded ? 'rounded-full' : 'rounded-md',
                className,
            )}
        >
            {brandInitials(name)}
        </span>
    );
}
