'use client';

import {useEffect, useRef, useState} from 'react';
import {Cloud, Database, ExternalLink, HardDrive, RefreshCw, Server} from 'lucide-react';

import {Button} from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';

type StatusItem = {
    ok: boolean;
    detail: string;
};

type SystemStatus = {
    timestamp: string;
    api: StatusItem;
    cache: StatusItem;
    database: StatusItem;
    storage: StatusItem;
};

const statusItems = [
    {key: 'api', label: 'API', icon: Server},
    {key: 'cache', label: 'Cache', icon: Cloud},
    {key: 'database', label: 'Database', icon: Database},
    {key: 'storage', label: 'Storage', icon: HardDrive},
] as const;

export function SystemStatusModal() {
    const apiUrl = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');
    const [status, setStatus] = useState<SystemStatus | null>(null);
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(true);
    const hadCriticalOutage = useRef(false);
    const dismissedCriticalOutage = useRef(false);

    async function refreshStatus() {
        setLoading(true);
        try {
            const api = process.env.NEXT_PUBLIC_API_URL;
            if (!api) throw new Error('API URL is not configured');

            const response = await fetch(`${api}/api/v1/status`, {cache: 'no-store'});
            if (!response.ok) throw new Error('Status endpoint unavailable');

            const nextStatus = await response.json() as SystemStatus;
            setStatus(nextStatus);

            const hasCriticalOutage =
                nextStatus.database?.ok === false ||
                nextStatus.storage?.ok === false;
            if (hasCriticalOutage) {
                if (!hadCriticalOutage.current) {
                    dismissedCriticalOutage.current = false;
                    setOpen(true);
                } else if (!dismissedCriticalOutage.current) {
                    setOpen(true);
                }
            } else {
                dismissedCriticalOutage.current = false;
                setOpen(false);
            }
            hadCriticalOutage.current = hasCriticalOutage;
        } catch {
            setStatus(null);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        void refreshStatus();
        const interval = window.setInterval(() => void refreshStatus(), 30_000);
        return () => window.clearInterval(interval);
        // Status refresh is intentionally independent of component state.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    function handleOpenChange(nextOpen: boolean) {
        setOpen(nextOpen);
        if (!nextOpen && hadCriticalOutage.current) {
            dismissedCriticalOutage.current = true;
        }
    }

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent showCloseButton={true} className="sm:max-w-[560px]">
                <DialogHeader>
                    <DialogTitle>System status</DialogTitle>
                    <DialogDescription>
                        One or more required services are currently unavailable.
                    </DialogDescription>
                </DialogHeader>

                <div className="grid gap-2 sm:grid-cols-2">
                    {statusItems.map(({key, label, icon: Icon}) => {
                        const item = status?.[key];
                        const ok = item?.ok === true;
                        return (
                            <div
                                key={key}
                                className="flex items-start gap-3 rounded-lg border p-3"
                            >
                                <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground"/>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2 font-medium">
                                        <span>{label}</span>
                                        <span
                                            className={`size-2 rounded-full ${
                                                item ? (ok ? 'bg-emerald-500' : 'bg-red-500') : 'bg-amber-500'
                                            }`}
                                        />
                                    </div>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                        {item?.detail || (loading ? 'Checking...' : 'Status unavailable')}
                                    </p>
                                </div>
                            </div>
                        );
                    })}
                </div>

                <div className="flex flex-wrap justify-end gap-2">
                    {apiUrl && (
                        <Button asChild variant="outline" size="sm">
                            <a href={apiUrl} target="_blank" rel="noopener noreferrer">
                                <ExternalLink className="size-4"/>
                                Check Full Status
                            </a>
                        </Button>
                    )}
                    <Button variant="outline" size="sm" onClick={() => void refreshStatus()} disabled={loading}>
                        <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`}/>
                        Refresh
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
