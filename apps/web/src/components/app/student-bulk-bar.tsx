'use client';

import {useEffect, useState} from 'react';
import {toast} from 'sonner';
import {KeyRound} from 'lucide-react';

import {useStudent} from '@/hooks/student';
import {useClass} from '@/hooks/class';
import {useStudentPortal} from '@/hooks/student-portal';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from '@/components/ui/select';

type Action = 'status' | 'class' | 'pin';
const ACTIONS: Record<Action, string> = {status: 'Change status', class: 'Change class', pin: 'Set PIN'};

/**
 * Bulk actions for the students picked on the Students page: change their
 * status or class, or give them all the same portal PIN.
 */
export function StudentBulkBar({
    selected,
    onClear,
    onDone,
}: {
    selected: string[];
    onClear: () => void;
    onDone: () => void;
}) {
    const {bulkUpdate} = useStudent();
    const {index: classIndex} = useClass();
    const {setPins} = useStudentPortal();
    const [action, setAction] = useState<Action>('status');
    const [status, setStatus] = useState('active');
    const [classUuid, setClassUuid] = useState('');
    const [classes, setClasses] = useState<{ uuid: string; name: string }[]>([]);
    const [pin, setPin] = useState('');
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        classIndex()
            .then((r: any) => r.success && setClasses(r.data.classes || []))
            .catch(() => undefined);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const count = selected.length;
    const ready =
        action === 'status' ? !!status : action === 'class' ? !!classUuid : /^\d{6}$/.test(pin);

    const apply = async () => {
        if (!ready) return;
        setBusy(true);
        try {
            const response =
                action === 'pin'
                    ? await setPins(selected, pin)
                    : await bulkUpdate(selected, action === 'status' ? {status} : {class_uuid: classUuid});
            if (response.success) {
                toast.success(response.message);
                if (action === 'pin') setPin('');
                onDone();
            } else {
                toast.error(response.message);
            }
        } catch (error: any) {
            toast.error(error?.response?.data?.message || error.message || 'Something went wrong');
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className='flex flex-wrap items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm'>
            <span className='font-medium'>{count} selected</span>
            <Select value={action} onValueChange={(value) => value && setAction(value as Action)}>
                <SelectTrigger className='h-8 w-40' aria-label='Bulk action'>
                    <SelectValue>{ACTIONS[action]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                    {(Object.keys(ACTIONS) as Action[]).map((key) => (
                        <SelectItem key={key} value={key}>{ACTIONS[key]}</SelectItem>
                    ))}
                </SelectContent>
            </Select>

            {action === 'status' && (
                <Select value={status} onValueChange={(value) => value && setStatus(value)}>
                    <SelectTrigger className='h-8 w-32' aria-label='New status'>
                        <SelectValue>{status === 'active' ? 'Active' : 'Inactive'}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value='active'>Active</SelectItem>
                        <SelectItem value='inactive'>Inactive</SelectItem>
                    </SelectContent>
                </Select>
            )}
            {action === 'class' && (
                <Select value={classUuid} onValueChange={(value) => value && setClassUuid(value)}>
                    <SelectTrigger className='h-8 w-40' aria-label='New class'>
                        <SelectValue placeholder='Choose a class'>
                            {classes.find((c) => c.uuid === classUuid)?.name}
                        </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                        {classes.map((c) => (
                            <SelectItem key={c.uuid} value={c.uuid}>{c.name}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            )}
            {action === 'pin' && (
                <div className='relative'>
                    <KeyRound className='absolute left-2.5 top-2 h-4 w-4 text-muted-foreground'/>
                    <Input
                        className='h-8 w-36 pl-8 tracking-widest'
                        inputMode='numeric'
                        maxLength={6}
                        placeholder='6-digit PIN'
                        aria-label='PIN for the selected students'
                        value={pin}
                        onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    />
                </div>
            )}

            <Button size='sm' disabled={busy || !ready} onClick={apply}>
                {busy ? 'Applying...' : `Apply to ${count}`}
            </Button>
            <Button size='sm' variant='ghost' disabled={busy} onClick={onClear}>
                Clear
            </Button>
            {action === 'pin' && (
                <span className='text-xs text-muted-foreground'>
                    Every selected student gets this PIN; their old PINs stop working.
                </span>
            )}
        </div>
    );
}
