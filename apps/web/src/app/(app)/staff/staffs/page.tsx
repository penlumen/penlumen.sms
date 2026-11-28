'use client';

import {useEffect, useState} from 'react';
import Cookies from 'js-cookie';
import {toast} from 'sonner';
import {Plus} from 'lucide-react';

import Link from 'next/link';
import {useUser} from '@/hooks/user';
import {useClass} from '@/hooks/class';
import {Button} from '@/components/ui/button';
import {Tabs, TabsContent, TabsList, TabsTrigger} from '@/components/ui/tabs';
import LoadingPage from '@/components/loading-page';
import {PeopleTable} from '@/components/app/people-table';
import {PersonFormSheet, type PersonRecord} from '@/components/app/person-form-sheet';
import {PersonDetailSheet} from '@/components/app/person-detail-sheet';
import {StaffAttendanceTab} from '@/components/app/staff-attendance-tab';
import {DataTransferMenu} from '@/components/app/data-transfer-menu';

interface StaffClass {
    uuid: string;
    name: string;
    teacher_uuid: string | null;
    teachers_uuid?: string[];
    studentCount?: number;
    subjects?: { uuid: string; name: string; teacher_uuid: string | null }[];
}

/** The classes a staff member is class teacher of, and the subjects they teach (in class order). */
function teachingOf(classes: StaffClass[], staffUuid: string) {
    return {
        classTeacher: classes.filter(
            (c) => c.teacher_uuid === staffUuid || (c.teachers_uuid || []).includes(staffUuid),
        ),
        subjects: classes.flatMap((c) =>
            (c.subjects || [])
                .filter((subject) => subject.teacher_uuid === staffUuid)
                .map((subject) => ({
                    subjectUuid: subject.uuid,
                    subject: subject.name,
                    classUuid: c.uuid,
                    className: c.name,
                })),
        ),
    };
}

export default function StaffPage() {
    const {index} = useUser();
    const [isLoading, setIsLoading] = useState(true);
    const [staffs, setStaffs] = useState<PersonRecord[]>([]);
    const [isAdmin, setIsAdmin] = useState(false);

    const [formOpen, setFormOpen] = useState(false);
    const [detailOpen, setDetailOpen] = useState(false);
    const [activePerson, setActivePerson] = useState<PersonRecord | null>(null);
    // Classes and their subjects, to show what each staff member teaches.
    const {index: classIndex} = useClass();
    const [classes, setClasses] = useState<StaffClass[]>([]);
    const teaches = activePerson ? teachingOf(classes, activePerson.uuid) : null;

    const fetchData = async () => {
        setIsLoading(true);
        try {
            const response = await index('staff');
            if (response.success) {
                setStaffs((response.data.user || []).map((entry: any) => entry.user));
            } else {
                toast.error(response.message || 'Something went wrong');
            }
        } catch (error: any) {
            toast.error(error.message || 'Something went wrong');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        classIndex()
            .then((r: any) => r.success && setClasses(r.data.classes || []))
            .catch(() => undefined);
        fetchData();
        const userString = Cookies.get('user');
        const user = userString ? JSON.parse(userString) : null;
        setIsAdmin(user?.position === 'ADMINISTRATIVE');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    if (isLoading) {
        return <LoadingPage/>;
    }

    const staffTable = (
        <>
            <PeopleTable
                role='STAFF'
                people={staffs}
                fetchData={fetchData}
                onView={(person) => {
                    setActivePerson(person);
                    setDetailOpen(true);
                }}
                onEdit={(person) => {
                    setActivePerson(person);
                    setFormOpen(true);
                }}
            />

            <PersonFormSheet
                role='STAFF'
                open={formOpen}
                onOpenChange={setFormOpen}
                person={activePerson}
                onSaved={fetchData}
            />
            <PersonDetailSheet
                role='STAFF'
                open={detailOpen}
                onOpenChange={setDetailOpen}
                person={activePerson}
                showAttendance={isAdmin}
                extra={teaches && (
                    <div className='space-y-3 py-3'>
                        <div>
                            <p className='mb-2 text-sm text-muted-foreground'>
                                Class teacher{teaches.classTeacher.length ? ` (${teaches.classTeacher.length})` : ''}
                            </p>
                            {teaches.classTeacher.length === 0 ? (
                                <p className='px-2 text-sm text-muted-foreground'>Not a class teacher.</p>
                            ) : (
                                <ul className='space-y-1'>
                                    {teaches.classTeacher.map((c) => (
                                        <li key={c.uuid}>
                                            <Link
                                                href={`/staff/classes/${c.uuid}`}
                                                className='flex w-full items-center justify-between rounded-md px-2 py-1.5 text-sm hover:bg-muted'
                                            >
                                                <span className='font-medium'>{c.name}</span>
                                                <span className='text-muted-foreground'>
                                                    {c.studentCount ?? 0} {c.studentCount === 1 ? 'student' : 'students'}
                                                </span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                        <div>
                            <p className='mb-2 text-sm text-muted-foreground'>
                                Subjects{teaches.subjects.length ? ` (${teaches.subjects.length})` : ''}
                            </p>
                            {teaches.subjects.length === 0 ? (
                                <p className='px-2 text-sm text-muted-foreground'>No subjects assigned.</p>
                            ) : (
                                <ul className='space-y-1'>
                                    {teaches.subjects.map((item) => (
                                        <li key={item.subjectUuid}>
                                            <Link
                                                href={`/staff/classes/${item.classUuid}`}
                                                className='flex w-full items-center justify-between rounded-md px-2 py-1.5 text-sm hover:bg-muted'
                                            >
                                                <span className='font-medium'>{item.subject}</span>
                                                <span className='text-muted-foreground'>{item.className}</span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </div>
                )}
            />
        </>
    );

    return (
        <div className='space-y-6'>
            <div className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
                <div>
                    <h1 className='text-3xl font-bold tracking-tight'>Staff</h1>
                    <p className='text-muted-foreground'>
                        Manage school staff information and accounts
                    </p>
                </div>
                <div className='flex flex-wrap gap-2'>
                    <DataTransferMenu types={['staff']} onImported={fetchData}/>
                    <Button
                        size='sm'
                        onClick={() => {
                            setActivePerson(null);
                            setFormOpen(true);
                        }}
                    >
                        <Plus className='h-4 w-4'/>
                        Add staff
                    </Button>
                </div>
            </div>

            {isAdmin ? (
                <Tabs defaultValue='staff'>
                    <TabsList>
                        <TabsTrigger value='staff'>Staff</TabsTrigger>
                        <TabsTrigger value='attendance'>Attendance</TabsTrigger>
                    </TabsList>
                    <TabsContent value='staff' className='pt-4 space-y-6'>
                        {staffTable}
                    </TabsContent>
                    <TabsContent value='attendance' className='pt-4'>
                        <StaffAttendanceTab/>
                    </TabsContent>
                </Tabs>
            ) : (
                staffTable
            )}
        </div>
    );
}
