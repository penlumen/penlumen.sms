'use client';

import {useEffect, useState} from 'react';
import {toast} from 'sonner';

import {useStudent} from '@/hooks/student';
import LoadingPage from '@/components/loading-page';
import type {StudentRecord} from '@/components/app/student-form-sheet';
import {StudentsPanel} from '@/components/app/students-panel';

export default function StudentsPage() {
    const {index} = useStudent();
    const [isLoading, setIsLoading] = useState(true);
    const [students, setStudents] = useState<StudentRecord[]>([]);

    const fetchData = async () => {
        setIsLoading(true);
        try {
            const response = await index();
            if (response.success) {
                setStudents(response.data.students || []);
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
        fetchData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    if (isLoading) {
        return <LoadingPage/>;
    }

    return (
        <StudentsPanel
            students={students}
            fetchData={fetchData}
            heading={
                <>
                    <h1 className='text-3xl font-bold tracking-tight'>Students</h1>
                    <p className='text-muted-foreground'>Manage student records and information</p>
                </>
            }
        />
    );
}
