import './globals.css';
import type {Metadata} from 'next';
import {Toaster} from '@/components/ui/sonner';
import {DM_Sans, Geist_Mono} from 'next/font/google';
import {fetchBrand, themeCss, THEME_STYLE_ID} from '@/lib/theme';
import {BrandProvider} from '@/components/brand';
import {SystemStatusModal} from '@/components/system-status-modal';

const dmSans = DM_Sans({
    variable: '--font-dm-sans',
    subsets: ['latin'],
});

const geistMono = Geist_Mono({
    variable: '--font-geist-mono',
    subsets: ['latin'],
});

/** The page title, description and icon come from School Settings (name, logo, tagline). */
export async function generateMetadata(): Promise<Metadata> {
    const brand = await fetchBrand();
    const name = brand.name || 'School';
    return {
        title: name,
        description: brand.description || `Welcome to ${name} - Inspiring Excellence in Education`,
        // The school's logo; without one, app/favicon.ico.
        ...(brand.logo && {icons: {icon: brand.logo, apple: brand.logo}}),
    };
}

export default async function RootLayout({children}: { children: React.ReactNode }) {
    // The school's brand colours, rendered on the server so pages never flash the default blue.
    const {theme, name, logo} = await fetchBrand();
    return (
        <html lang="en" suppressHydrationWarning>
            <head>
                <style id={THEME_STYLE_ID} dangerouslySetInnerHTML={{__html: themeCss(theme)}}/>
            </head>
            <body className={`${dmSans.variable} ${geistMono.variable}`}>
                {/* The school's name and logo, for pages that show them. */}
                <BrandProvider brand={{name, logo}}>
                    <main>{children}</main>
                    <SystemStatusModal/>
                </BrandProvider>
                <Toaster/>
            </body>
        </html>
    );
}
