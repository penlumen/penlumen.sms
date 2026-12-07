'use client';

import {useMemo, useState} from 'react';
import {toast} from 'sonner';
import {
    ChevronLeft,
    ChevronRight,
    Download,
    Eye,
    Filter,
    Pencil,
    Search,
    Trash2,
} from 'lucide-react';

import {useStudent} from '@/hooks/student';
import {Avatar, AvatarFallback, AvatarImage} from '@/components/ui/avatar';
import {Badge} from '@/components/ui/badge';
import {Button} from '@/components/ui/button';
import {Checkbox} from '@/components/ui/checkbox';
import {Input} from '@/components/ui/input';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {Popover, PopoverContent, PopoverTrigger} from '@/components/ui/popover';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import type {StudentRecord} from '@/components/app/student-form-sheet';
import {StudentBulkBar} from '@/components/app/student-bulk-bar';
import {formatDate} from '@/lib/date';
import {SearchableSelect} from '@/components/ui/searchable-select';

const PAGE_SIZE = 10;
const ALL_CLASSES = 'all';
const NO_CLASS = 'none';

interface StudentsTableProps {
    students: StudentRecord[];
    onView: (student: StudentRecord) => void;
    /** Opens the parent's details when their name is clicked. */
    onViewParent?: (student: StudentRecord) => void;
    onEdit: (student: StudentRecord) => void;
    fetchData: () => void;
}

export function StudentsTable({students, onView, onViewParent, onEdit, fetchData}: StudentsTableProps) {
    const {remove} = useStudent();
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState<string | null>(null);
    const [classFilter, setClassFilter] = useState(ALL_CLASSES);
    // Students picked for a bulk action (kept across pages and filters).
    const [picked, setPicked] = useState<Set<string>>(new Set());
    const [page, setPage] = useState(1);
    const [pendingDelete, setPendingDelete] = useState<StudentRecord | null>(null);
    const [deleting, setDeleting] = useState(false);

    // The classes these students are in, by name.
    const classes = useMemo(() => {
        const map = new Map<string, string>();
        students.forEach((s) => s.class && map.set(s.class.uuid, s.class.name));
        return [...map].sort((a, b) => a[1].localeCompare(b[1], undefined, {numeric: true}));
    }, [students]);
    const someWithoutClass = students.some((s) => !s.class);

    const filtered = useMemo(() => {
        return students.filter((student) => {
            const matchesSearch =
                !search ||
                student.name.toLowerCase().includes(search.toLowerCase()) ||
                student.reg_number?.toLowerCase().includes(search.toLowerCase());
            const matchesStatus = !statusFilter || student.status === statusFilter;
            const matchesClass =
                classFilter === ALL_CLASSES ||
                (classFilter === NO_CLASS ? !student.class : student.class?.uuid === classFilter);
            return matchesSearch && matchesStatus && matchesClass;
        });
    }, [students, search, statusFilter, classFilter]);
    const classLabel =
        classFilter === ALL_CLASSES ? 'All classes'
            : classFilter === NO_CLASS ? 'No class'
                : classes.find(([uuid]) => uuid === classFilter)?.[1] || 'All classes';

    const allShownPicked = filtered.length > 0 && filtered.every((s) => picked.has(s.uuid));
    const someShownPicked = filtered.some((s) => picked.has(s.uuid));
    const togglePicked = (uuid: string, on: boolean) =>
        setPicked((current) => {
            const next = new Set(current);
            if (on) next.add(uuid);
            else next.delete(uuid);
            return next;
        });
    /** Picks or unpicks every student matching the search and filters. */
    const toggleAllShown = (on: boolean) =>
        setPicked((current) => {
            const next = new Set(current);
            filtered.forEach((s) => (on ? next.add(s.uuid) : next.delete(s.uuid)));
            return next;
        });

    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    const handleExportCsv = () => {
        const rows = [
            ['Name', 'Reg Number', 'Parent', 'Gender', 'Date of birth', 'Class', 'Status'],
            ...filtered.map((s) => [
                s.name,
                s.reg_number,
                s.parent?.name || '',
                s.gender || '',
                s.date_of_birth ? formatDate(s.date_of_birth) : '',
                s.class?.name || '',
                s.status,
            ]),
        ];
        const csv = rows.map((row) => row.map((cell) => `"${(cell || '').replace(/"/g, '""')}"`).join(',')).join('\n');
        const blob = new Blob([csv], {type: 'text/csv'});
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'students.csv';
        link.click();
        URL.revokeObjectURL(url);
    };

    const handleConfirmDelete = async () => {
        if (!pendingDelete) return;
        setDeleting(true);
        try {
            const response = await remove(pendingDelete.uuid);
            if (response.success) {
                toast.success('Student deleted successfully');
            } else {
                toast.error(response.message || 'Failed to delete student');
            }
        } catch (error: any) {
            toast.error(error.message || 'Failed to delete student');
        } finally {
            setDeleting(false);
            setPendingDelete(null);
            fetchData();
        }
    };

    return (
        <div className='space-y-4'>
            <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
                <div className='flex w-full flex-col gap-2 sm:flex-row sm:items-center'>
                    <div className='relative w-full sm:max-w-xs'>
                        <Search className='absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground'/>
                        <Input
                            placeholder='Search'
                            className='pl-8'
                            value={search}
                            onChange={(e) => {
                                setSearch(e.target.value);
                                setPage(1);
                            }}
                        />
                    </div>
                    <SearchableSelect
                        className='w-full sm:w-44'
                        value={classFilter}
                        onValueChange={(value) => {
                            setClassFilter(value);
                            setPage(1);
                        }}
                        searchPlaceholder='Search classes'
                        emptyText='No class matches.'
                        aria-label='Class'
                        options={[
                            {value: ALL_CLASSES, label: 'All classes'},
                            ...classes.map(([uuid, name]) => ({value: uuid, label: name})),
                            ...(someWithoutClass ? [{value: NO_CLASS, label: 'No class'}] : []),
                        ]}
                    />
                </div>
                <div className='flex items-center gap-2'>
                    <Popover>
                        <PopoverTrigger asChild>
                            <Button variant='outline' size='sm'>
                                <Filter className='h-4 w-4'/>
                                Filters
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent align='end' className='w-44 space-y-1'>
                            <p className='text-xs font-medium text-muted-foreground px-2 pb-1'>Status</p>
                            {[null, 'active', 'inactive'].map((option) => (
                                <Button
                                    key={option ?? 'all'}
                                    variant={statusFilter === option ? 'secondary' : 'ghost'}
                                    size='sm'
                                    className='w-full justify-start capitalize'
                                    onClick={() => setStatusFilter(option)}
                                >
                                    {option ?? 'All'}
                                </Button>
                            ))}
                        </PopoverContent>
                    </Popover>
                    <Button variant='outline' size='sm' onClick={handleExportCsv}>
                        <Download className='h-4 w-4'/>
                        Export CSV
                    </Button>
                </div>
            </div>

            {picked.size > 0 && (
                <StudentBulkBar
                    selected={[...picked]}
                    onClear={() => setPicked(new Set())}
                    onDone={() => {
                        setPicked(new Set());
                        fetchData();
                    }}
                />
            )}

            <div className='overflow-x-auto rounded-md border'>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead className='w-10'>
                                <Checkbox
                                    aria-label='Select all students shown'
                                    checked={allShownPicked ? true : someShownPicked ? 'indeterminate' : false}
                                    onCheckedChange={(checked) => toggleAllShown(checked === true)}
                                />
                            </TableHead>
                            <TableHead>Name</TableHead>
                            <TableHead>Parent</TableHead>
                            <TableHead>Gender</TableHead>
                            <TableHead>Class</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className='text-right'>Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {pageItems.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={7} className='h-24 text-center text-muted-foreground'>
                                    No students found.
                                </TableCell>
                            </TableRow>
                        ) : (
                            pageItems.map((student) => (
                                <TableRow key={student.uuid} data-state={picked.has(student.uuid) ? 'selected' : undefined}>
                                    <TableCell>
                                        <Checkbox
                                            aria-label={`Select ${student.name}`}
                                            checked={picked.has(student.uuid)}
                                            onCheckedChange={(checked) => togglePicked(student.uuid, checked === true)}
                                        />
                                    </TableCell>
                                    <TableCell className='font-medium'>
                                        <button
                                            onClick={() => onView(student)}
                                            className='flex items-center gap-2 text-left hover:underline'
                                        >
                                            <Avatar className='h-8 w-8'>
                                                <AvatarImage src={student.avatar || ''} alt={student.name}/>
                                                <AvatarFallback>{student.name.charAt(0).toUpperCase()}</AvatarFallback>
                                            </Avatar>
                                            {student.name}
                                        </button>
                                    </TableCell>
                                    <TableCell>
                                        {student.parent ? (
                                            <button
                                                type='button'
                                                className='text-left hover:text-primary hover:underline'
                                                onClick={() => onViewParent?.(student)}
                                            >
                                                {student.parent.name}
                                            </button>
                                        ) : (
                                            <span className='text-muted-foreground'>No parent yet</span>
                                        )}
                                    </TableCell>
                                    <TableCell>{student.gender || '—'}</TableCell>
                                    <TableCell>{student.class?.name || '—'}</TableCell>
                                    <TableCell>
                                        <Badge variant={student.status === 'active' ? 'default' : 'secondary'} className='capitalize'>
                                            {student.status}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className='text-right'>
                                        <div className='flex items-center justify-end gap-1'>
                                            <Button
                                                variant='ghost'
                                                size='icon'
                                                className='h-8 w-8'
                                                title='View'
                                                aria-label={`View ${student.name}`}
                                                onClick={() => onView(student)}
                                            >
                                                <Eye className='h-4 w-4'/>
                                            </Button>
                                            <Button
                                                variant='ghost'
                                                size='icon'
                                                className='h-8 w-8'
                                                title='Edit'
                                                aria-label={`Edit ${student.name}`}
                                                onClick={() => onEdit(student)}
                                            >
                                                <Pencil className='h-4 w-4'/>
                                            </Button>
                                            <Button
                                                variant='ghost'
                                                size='icon'
                                                className='h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive'
                                                title='Delete'
                                                aria-label={`Delete ${student.name}`}
                                                onClick={() => setPendingDelete(student)}
                                            >
                                                <Trash2 className='h-4 w-4'/>
                                            </Button>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>

            <div className='flex items-center justify-between'>
                <span className='text-sm text-muted-foreground'>
                    Page {page} of {totalPages}
                </span>
                <div className='flex gap-1'>
                    <Button
                        variant='outline'
                        size='icon'
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                        <ChevronLeft className='h-4 w-4'/>
                    </Button>
                    <Button
                        variant='outline'
                        size='icon'
                        disabled={page >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                        <ChevronRight className='h-4 w-4'/>
                    </Button>
                </div>
            </div>

            <Dialog open={!!pendingDelete} onOpenChange={(open) => !open && setPendingDelete(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Delete student</DialogTitle>
                        <DialogDescription>
                            You are deleting {pendingDelete?.name} from your school. Do you want to proceed with this
                            action?
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant='outline' onClick={() => setPendingDelete(null)}>
                            Cancel
                        </Button>
                        <Button variant='destructive' disabled={deleting} onClick={handleConfirmDelete}>
                            {deleting ? 'Deleting...' : 'Delete'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
