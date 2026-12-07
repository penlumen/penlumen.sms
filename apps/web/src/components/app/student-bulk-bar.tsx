'use client';

import {useEffect, useState} from 'react';
import {toast} from 'sonner';
import {FileText, KeyRound} from 'lucide-react';

import {useStudent} from '@/hooks/student';
import {useClass} from '@/hooks/class';
import {useStudentPortal} from '@/hooks/student-portal';
import {useResult} from '@/hooks/result';
import {useCalendar} from '@/hooks/calendar';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from '@/components/ui/select';
import {SearchableSelect} from '@/components/ui/searchable-select';

type Action = 'status' | 'class' | 'pin' | 'reports';
const ACTIONS: Record<Action, string> = {
    status: 'Change status',
    class: 'Change class',
    pin: 'Set PIN',
    reports: 'Generate reports',
};

type Term = { uuid: string; session: string; term: string | null; status: string };
const termLabel = (t: Term) => `${t.session} - ${t.term ?? ''}${t.status === 'ACTIVE' ? ' (Active)' : ''}`;

/**
 * Bulk actions for the students picked in a students table (the Students
 * page, and a class's Students tab): change their status or class, give
 * them all the same portal PIN, or generate their reports for a term.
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
    const {bulkCreate} = useResult();
    const {index: indexTerms} = useCalendar();
    const [terms, setTerms] = useState<Term[]>([]);
    const [term, setTerm] = useState('');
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
        indexTerms()
            .then((r: any) => {
                if (!r.success) return;
                const list: Term[] = r.data.calendars || [];
                setTerms(list);
                setTerm((current) => current || list.find((t) => t.status === 'ACTIVE')?.uuid || '');
            })
            .catch(() => undefined);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const count = selected.length;
    const ready =
        action === 'status' ? !!status
            : action === 'class' ? !!classUuid
                : action === 'reports' ? !!term
                    : /^\d{6}$/.test(pin);

    const apply = async () => {
        if (!ready) return;
        setBusy(true);
        try {
            const response =
                action === 'pin'
                    ? await setPins(selected, pin)
                    : action === 'reports'
                        ? await bulkCreate(selected, term)
                        : await bulkUpdate(selected, action === 'status' ? {status} : {class_uuid: classUuid});
            if (response.success) {
                if (action === 'reports' && response.data?.failed?.length) toast.warning(response.message);
                else toast.success(response.message);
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
                <SearchableSelect
                    className='h-8 w-44'
                    value={classUuid}
                    onValueChange={setClassUuid}
                    placeholder='Choose a class'
                    searchPlaceholder='Search classes'
                    emptyText='No class matches.'
                    aria-label='New class'
                    options={classes.map((c) => ({value: c.uuid, label: c.name}))}
                />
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

            {action === 'reports' && (
                <Select value={term} onValueChange={(value) => value && setTerm(value)}>
                    <SelectTrigger className='h-8 w-56' aria-label='Term to generate reports for'>
                        <SelectValue placeholder='Choose a term'>
                            {terms.find((t) => t.uuid === term) ? termLabel(terms.find((t) => t.uuid === term) as Term) : undefined}
                        </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                        {terms.map((t) => (
                            <SelectItem key={t.uuid} value={t.uuid}>{termLabel(t)}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            )}

            <Button size='sm' disabled={busy || !ready} onClick={apply}>
                {action === 'reports' && <FileText className='h-4 w-4'/>}
                {busy ? 'Applying...' : action === 'reports' ? `Generate ${count === 1 ? 'report' : 'reports'}` : `Apply to ${count}`}
            </Button>
            <Button size='sm' variant='ghost' disabled={busy} onClick={onClear}>
                Clear
            </Button>
            {action === 'reports' && (
                <span className='text-xs text-muted-foreground'>Existing reports for the term are refreshed, not duplicated.</span>
            )}
            {action === 'pin' && (
                <span className='text-xs text-muted-foreground'>
                    Every selected student gets this PIN; their old PINs stop working.
                </span>
            )}
        </div>
    );
}
