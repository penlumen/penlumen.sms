'use client';

import {useEffect, useRef, useState} from 'react';
import {io, type Socket} from 'socket.io-client';
import Cookies from 'js-cookie';

export interface PresenceMember {
    socketId: string;
    uuid: string;
    name: string;
    avatar?: string | null;
}

export interface Editor {
    uuid: string;
    name: string;
    socketId: string;
}

/** Someone else is changing a field and hasn't saved (the value isn't sent). */
export interface FieldEditingEvent {
    field: string;
    by: Editor | null;
}

interface UseReportSocketOptions {
    resultUuid: string;
    onFieldEditing: (event: FieldEditingEvent) => void;
    onEditingStopped: (socketId: string) => void;
    onReportSaved: (by: Editor | null) => void;
}

/**
 * Who else is on a report card, and what they're doing. Unsaved changes stay
 * on the screen of whoever makes them: the others only hear that someone is
 * editing, and load the report again once it's saved.
 */
export function useReportSocket({resultUuid, onFieldEditing, onEditingStopped, onReportSaved}: UseReportSocketOptions) {
    const socketRef = useRef<Socket | null>(null);
    const [presence, setPresence] = useState<PresenceMember[]>([]);
    const [connected, setConnected] = useState(false);
    // The latest handlers, so the socket (set up once) never calls stale ones.
    const handlers = useRef({onFieldEditing, onEditingStopped, onReportSaved});
    useEffect(() => {
        handlers.current = {onFieldEditing, onEditingStopped, onReportSaved};
    });

    useEffect(() => {
        if (!resultUuid) return;

        const token = Cookies.get('token');
        const userString = Cookies.get('user');
        const user = userString ? JSON.parse(userString) : null;

        const socket = io(`${process.env.NEXT_PUBLIC_API_URL}/reports`, {
            auth: {token},
            transports: ['websocket'],
        });
        socketRef.current = socket;

        socket.on('connect', () => {
            setConnected(true);
            socket.emit('join', {
                result_uuid: resultUuid,
                name: user?.name || 'Someone',
                avatar: user?.avatar || null,
            });
        });

        socket.on('disconnect', () => setConnected(false));
        socket.on('presence', (members: PresenceMember[]) => setPresence(members));
        socket.on('field-editing', (e: FieldEditingEvent) => handlers.current.onFieldEditing(e));
        socket.on('editing-stopped', (e: { socketId: string }) => handlers.current.onEditingStopped(e.socketId));
        socket.on('report-saved', (e?: { by: Editor | null }) => handlers.current.onReportSaved(e?.by ?? null));

        return () => {
            socket.emit('leave', {result_uuid: resultUuid});
            socket.disconnect();
        };
    }, [resultUuid]);

    /** Tells the others which field is being changed (not its value). */
    const emitFieldChange = (field: string) => {
        socketRef.current?.emit('field-change', {result_uuid: resultUuid, field});
    };

    /** Editing was cancelled: the unsaved changes are dropped. */
    const emitEditingStopped = () => {
        socketRef.current?.emit('editing-stopped', {result_uuid: resultUuid});
    };

    const emitSaved = () => {
        socketRef.current?.emit('saved', {result_uuid: resultUuid});
    };

    return {presence, connected, emitFieldChange, emitEditingStopped, emitSaved};
}
