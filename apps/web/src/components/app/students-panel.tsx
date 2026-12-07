'use client';

import {useState, type ReactNode} from 'react';
import {Plus} from 'lucide-react';

import {Button} from '@/components/ui/button';
import {StudentsTable} from '@/components/app/students-table';
import {StudentFormSheet, type StudentRecord} from '@/components/app/student-form-sheet';
import {StudentDetailSheet} from '@/components/app/student-detail-sheet';
import {DataTransferMenu} from '@/components/app/data-transfer-menu';
import {PersonDetailSheet} from '@/components/app/person-detail-sheet';

interface StudentsPanelProps {
    students: StudentRecord[];
    fetchData: () => void;
    /** A class's Students tab: new students go in this class. */
    lockedClassUuid?: string;
    /** Shown on the left of the toolbar (the Students page's title). */
    heading?: ReactNode;
}

/**
 * Students: the toolbar (import/export, Add student), the table with its
 * search, filters, bulk actions and view/edit/delete, and the student,
 * parent and form sheets. The Students page and a class's Students tab both
 * use it, so they work the same.
 */
export function StudentsPanel({students, fetchData, lockedClassUuid, heading}: StudentsPanelProps) {
    const [formOpen, setFormOpen] = useState(false);
    const [detailOpen, setDetailOpen] = useState(false);
    const [activeStudent, setActiveStudent] = useState<StudentRecord | null>(null);
    const [parentOf, setParentOf] = useState<StudentRecord | null>(null);
    const parent = parentOf?.parent ?? null;
    // The parent's children among the students shown.
    const children = parent ? students.filter((s) => s.parent_uuid === parent.uuid) : [];

    return (
        <div className='space-y-6'>
            <div className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
                <div>{heading}</div>
                <div className='flex flex-wrap gap-2'>
                    <DataTransferMenu types={['students']} onImported={fetchData}/>
                    <Button
                        size='sm'
                        onClick={() => {
                            setActiveStudent(null);
                            setFormOpen(true);
                        }}
                    >
                        <Plus className='h-4 w-4'/>
                        Add student
                    </Button>
                </div>
            </div>

            <StudentsTable
                students={students}
                fetchData={fetchData}
                onView={(student) => {
                    setActiveStudent(student);
                    setDetailOpen(true);
                }}
                onViewParent={setParentOf}
                onEdit={(student) => {
                    setActiveStudent(student);
                    setFormOpen(true);
                }}
            />

            <StudentFormSheet
                key={`${formOpen}-${activeStudent?.uuid ?? 'new'}`}
                open={formOpen}
                onOpenChange={setFormOpen}
                student={activeStudent}
                lockedClassUuid={lockedClassUuid}
                onSaved={fetchData}
            />
            <StudentDetailSheet
                open={detailOpen}
                onOpenChange={setDetailOpen}
                student={activeStudent}
                onViewParent={(student) => {
                    setDetailOpen(false);
                    setParentOf(student);
                }}
            />
            <PersonDetailSheet
                role='PARENT'
                open={!!parent}
                onOpenChange={(open) => !open && setParentOf(null)}
                person={parent}
                extra={
                    <div className='py-3'>
                        <p className='mb-2 text-sm text-muted-foreground'>
                            {children.length === 1 ? 'Child' : `Children (${children.length})`}
                        </p>
                        <ul className='space-y-1'>
                            {children.map((child) => (
                                <li key={child.uuid}>
                                    <button
                                        type='button'
                                        className='flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted'
                                        onClick={() => {
                                            setParentOf(null);
                                            setActiveStudent(child);
                                            setDetailOpen(true);
                                        }}
                                    >
                                        <span className='font-medium'>{child.name}</span>
                                        <span className='text-muted-foreground'>{child.class?.name}</span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>
                }
            />
        </div>
    );
}
