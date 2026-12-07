'use client';

import {toast} from 'sonner';
import {Copy} from 'lucide-react';

import {useStudentAttendance} from '@/hooks/student-attendance';
import {Avatar, AvatarFallback, AvatarImage} from '@/components/ui/avatar';
import {Tabs, TabsContent, TabsList, TabsTrigger} from '@/components/ui/tabs';
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet';
import type {StudentRecord} from '@/components/app/student-form-sheet';
import {AttendanceReview} from '@/components/app/attendance-review';
import {formatDate} from '@/lib/date';

interface StudentDetailSheetProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    student: StudentRecord | null;
    /** Opens the parent's details from the Parent row. */
    onViewParent?: (student: StudentRecord) => void;
}

/** Whole years since a YYYY-MM-DD date of birth. */
function ageOf(dateOfBirth: string) {
    const born = new Date(dateOfBirth);
    const now = new Date();
    let age = now.getUTCFullYear() - born.getUTCFullYear();
    if (now.getUTCMonth() < born.getUTCMonth() || (now.getUTCMonth() === born.getUTCMonth() && now.getUTCDate() < born.getUTCDate())) age--;
    return age;
}

function Field({label, value}: { label: string; value?: React.ReactNode }) {
    return (
        <div className='flex items-center justify-between py-3 border-b last:border-b-0'>
            <span className='text-sm text-muted-foreground'>{label}</span>
            <span className='text-sm font-medium text-right'>{value || '—'}</span>
        </div>
    );
}

/**
 * A student's details and attendance. Reports are on the Reports page, and
 * invoices under Billing.
 */
export function StudentDetailSheet({open, onOpenChange, student, onViewParent}: StudentDetailSheetProps) {
    const {history} = useStudentAttendance();

    if (!student) return null;

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent className='w-full sm:max-w-md overflow-y-auto'>
                <SheetHeader className='items-center text-center gap-3'>
                    <Avatar className='h-16 w-16'>
                        <AvatarImage src={student.avatar || ''} alt={student.name}/>
                        <AvatarFallback className='text-lg font-semibold'>
                            {student.name.charAt(0).toUpperCase()}
                        </AvatarFallback>
                    </Avatar>
                    <div>
                        <SheetTitle>{student.name}</SheetTitle>
                        <button
                            onClick={() => {
                                navigator.clipboard.writeText(student.reg_number);
                                toast.success('Registration number copied');
                            }}
                            className='flex items-center gap-1 text-xs text-muted-foreground mx-auto mt-1 hover:text-foreground'
                        >
                            {student.reg_number}
                            <Copy className='h-3 w-3'/>
                        </button>
                    </div>
                </SheetHeader>

                <div className='px-4 pb-6'>
                    <Tabs defaultValue='overview'>
                        <TabsList className='w-full'>
                            <TabsTrigger value='overview' className='flex-1'>Overview</TabsTrigger>
                            <TabsTrigger value='attendance' className='flex-1'>Attendance</TabsTrigger>
                        </TabsList>

                        <TabsContent value='overview' className='pt-2'>
                            <Field label='Registration number' value={student.reg_number}/>
                            <Field label='Gender' value={student.gender}/>
                            <Field
                                label='Date of birth'
                                value={student.date_of_birth ? `${formatDate(student.date_of_birth)} (age ${ageOf(student.date_of_birth)})` : undefined}
                            />
                            <Field label='Class' value={student.class?.name}/>
                            <Field
                                label='Parent'
                                value={
                                    student.parent && onViewParent ? (
                                        <button type='button' className='text-primary hover:underline' onClick={() => onViewParent(student)}>
                                            {student.parent.name}
                                        </button>
                                    ) : (
                                        student.parent?.name || 'No parent yet'
                                    )
                                }
                            />
                        </TabsContent>

                        <TabsContent value='attendance' className='pt-2'>
                            <AttendanceReview
                                subjectKey={student.uuid}
                                fetchHistory={(month) => history(student.uuid, month)}
                            />
                        </TabsContent>
                    </Tabs>
                </div>
            </SheetContent>
        </Sheet>
    );
}
