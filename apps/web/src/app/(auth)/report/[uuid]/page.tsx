'use client';

import {useEffect, useState} from 'react';
import {Printer, User} from 'lucide-react';
import {Button} from '@/components/ui/button';
import LoadingPage from '@/components/loading-page';
import {useResult} from '@/hooks/result';
import {isParentSession, useParent} from '@/hooks/parent';
import type {AffectiveRow, AffectiveScaleItem} from '@/hooks/affective';
import {useParams} from 'next/navigation';
import {formatDate} from '@/lib/date';

interface GradingScale {
    grade: string;
    score: number;
    remark: string;
}

interface StudentData {
    uuid: string;
    name: string;
    reg_number: string;
    avatar: string | null;
}

interface AssessmentObject {
    subject: string;
    // Continuous assessment (formerly CA 1 + CA 2) and examination.
    assessment: number;
    examination: number;
    overall: number;
    grade?: string;
    remark?: string;
    // The class's highest, lowest and average total in this subject.
    class_highest?: number;
    class_lowest?: number;
    class_average?: number;
}

interface CalendarData {
    session: string;
    term: string;
    close_date: string;
    open_date: string;
    next_term_resumption_date?: string | null;
}

interface ResultSummary {
    position: string | number;
    total_students: number;
    class_average?: number;
}

interface ResultData {
    result: {
        student: StudentData;
        calendar: CalendarData;
        class_name: string;
        teacher_remark: string;
        head_teacher_remark: string;
        status: 'APPROVED' | 'PENDING' | 'REJECTED';
    };
    /** The student's branch: its logo and address head the report. */
    branch?: {
        name: string;
        avatar: string | null;
        address: string | null;
        assessment_max?: number;
        examination_max?: number;
        school: { name: string; avatar: string | null } | null;
    } | null;
    summary: ResultSummary;
    assessments: AssessmentObject[];
    grading_system?: GradingScale[];
    affective?: AffectiveRow[];
    affective_scale?: AffectiveScaleItem[];
}

const DEFAULT_GRADING_SYSTEM: GradingScale[] = [
    {grade: "A", score: 90, remark: "Excellent"},
    {grade: "B", score: 80, remark: "Very Good"},
    {grade: "C", score: 60, remark: "Good"},
    {grade: "D", score: 50, remark: "Fairly Good"},
    {grade: "F", score: 0, remark: "Failed"},
];

const getGradeAndRemark = (score: number, gradingSystem: GradingScale[]) => {
    const sorted = [...gradingSystem].sort((a, b) => b.score - a.score);
    for (const item of sorted) {
        if (score >= item.score) return {grade: item.grade, remark: item.remark};
    }
    return {grade: "F", remark: "Failed"};
};


// Fallbacks for a branch or school that hasn't filled in its details yet.
const ENV_LOGO = process.env.NEXT_PUBLIC_APP_LOGO;
const ENV_NAME = process.env.NEXT_PUBLIC_APP_FULL_NAME;
const ENV_ADDRESS = process.env.NEXT_PUBLIC_APP_ADDRESS;

/** "Penlumen Demo School" -> "PDS" (up to three words). */
const initials = (name: string | undefined) =>
    (name || '').split(/\s+/).filter((w) => /^[A-Za-z0-9]/.test(w)).slice(0, 3).map((w) => w[0]).join('').toUpperCase() || 'S';

/** A student's report card on an A4 page, laid out like the printed invoice. */
export default function TraditionalResultSheet() {
    const [resultData, setResultData] = useState<ResultData | null>(null);
    const [assessments, setAssessments] = useState<AssessmentObject[]>([]);
    const [loading, setLoading] = useState(true);
    // The logo's file can be missing or fail to load: show initials instead.
    const [logoFailed, setLogoFailed] = useState(false);
    const {view} = useResult();
    const {result: parentResult} = useParent();
    const {uuid} = useParams();

    const totalScores = assessments.reduce((sum, subject) => sum + subject.overall, 0);
    const average = assessments.length > 0 ? (totalScores / assessments.length).toFixed(1) : 0;

    const gradingSystem = resultData?.grading_system || DEFAULT_GRADING_SYSTEM;
    const branch = resultData?.branch;
    const school_logo = branch?.avatar || branch?.school?.avatar || ENV_LOGO;
    const school_name = branch?.school?.name || ENV_NAME;
    const school_address = branch?.address || ENV_ADDRESS;

    const fetchData = async () => {
        try {
            // Parents may only open their own children's approved reports.
            const response = isParentSession() ? await parentResult(uuid as string) : await view(uuid as string);
            if (response.success) {
                setResultData(response.data);
                setAssessments(response.data.assessments || []);
            }
        } catch (error) {
            console.error('Error fetching result data:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (!resultData) return;
        const term = [resultData.result.calendar?.term, resultData.result.calendar?.session].filter(Boolean).join(' ');
        document.title = `${resultData.result.student.name} - ${term || 'Report card'}`;
    }, [resultData]);


    if (loading) return <LoadingPage text='Preparing report card...'/>;
    if (!resultData) return <p className='p-10 text-center text-muted-foreground'>No result data available</p>;
    if (resultData.result.status !== 'APPROVED') {
        return (
            <div className='min-h-screen bg-muted flex items-center justify-center p-6'>
                <div className='max-w-md rounded-lg border bg-white p-6 text-center shadow-sm'>
                    <h1 className='text-lg font-semibold'>Report not yet approved</h1>
                    <p className='mt-2 text-sm text-muted-foreground'>
                        This report card can be previewed and printed once an administrator has approved it.
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className='min-h-screen bg-muted py-8 print:bg-white print:py-0'>
            <div className='mx-auto mb-4 flex max-w-[794px] justify-end px-4 print:hidden'>
                <Button onClick={() => window.print()}>
                    <Printer className='h-4 w-4'/>
                    Print
                </Button>
            </div>

            {/* The report card: one A4 page (210 × 297 mm), as the invoice. */}
            <article
                className='report-document mx-auto flex aspect-[210/297] w-full max-w-[794px] flex-col overflow-hidden bg-white p-[15mm] shadow-[0_4px_30px_rgba(46,45,116,0.1)] print:max-w-none print:p-[10mm] print:shadow-none'>
                <div className='page-content'>

                    {/* Header: School Info */}
                    <div className='flex items-center justify-between border-b-2 border-black pb-1 mb-1'>
                        {school_logo && !logoFailed ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={school_logo} alt='school logo' className="h-20 w-20 object-contain"
                                 onError={() => setLogoFailed(true)}/>
                        ) : (
                            <div aria-label={`${school_name ?? 'School'} logo`}
                                 className="flex h-20 w-20 shrink-0 items-center justify-center border-2 border-dashed border-gray-300 text-2xl font-black tracking-tight text-gray-300">
                                {initials(school_name)}
                            </div>
                        )}
                        <div className='text-center flex-1 px-4'>
                            <h1 className='text-2xl font-black uppercase leading-tight'>{school_name}</h1>
                            <p className='text-xs uppercase font-bold'>{school_address}</p>
                            <div
                                className='inline-block bg-black text-white px-4 py-1 mt-2 text-sm font-bold tracking-widest'>
                                STUDENT PROGRESS REPORT
                            </div>
                        </div>
                        <div
                            className="h-20 w-20 border-2 border-dashed border-gray-300 flex items-center justify-center">
                            {resultData.result.student.avatar ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={resultData.result.student.avatar} alt="student"
                                     className="h-full w-full object-cover"/>
                            ) : (
                                <User className="text-gray-300 h-10 w-10"/>
                            )}
                        </div>
                    </div>

                    {/* Student Info Grid */}
                    <div className='grid grid-cols-3 gap-y-2 gap-x-6 mb-1 text-[13px]'>
                        <div className='flex gap-2 border-b border-gray-400 pb-1'>
                            <span className='font-bold uppercase whitespace-nowrap'>Name:</span>
                            <span className='truncate'>{resultData.result.student.name}</span>
                        </div>
                        <div className='flex gap-2 border-b border-gray-400 pb-1'>
                            <span className='font-bold uppercase whitespace-nowrap'>Reg No:</span>
                            <span>{resultData.result.student.reg_number}</span>
                        </div>
                        <div className='flex gap-2 border-b border-gray-400 pb-1'>
                            <span className='font-bold uppercase whitespace-nowrap'>Class:</span>
                            <span>{resultData.result.class_name}</span>
                        </div>
                        <div className='flex gap-2 border-b border-gray-400 pb-1'>
                            <span className='font-bold uppercase whitespace-nowrap'>Session:</span>
                            <span>{resultData.result.calendar?.session}</span>
                        </div>
                        <div className='flex gap-2 border-b border-gray-400 pb-1'>
                            <span className='font-bold uppercase whitespace-nowrap'>Term:</span>
                            <span>{resultData.result.calendar?.term}</span>
                        </div>
                        <div className='flex gap-2 border-b border-gray-400 pb-1'>
                            <span className='font-bold uppercase whitespace-nowrap'>Position:</span>
                            <span
                                className="font-bold">{resultData.summary.position} / {resultData.summary.total_students}</span>
                        </div>
                    </div>

                    {/* Results Table */}
                    <div className='results-table mb-1'>
                        <table className='w-full border-collapse border-2 border-black'>
                            <thead>
                            <tr className='bg-gray-100'>
                                <th className='border border-black p-1.5 text-left font-bold text-xs'>SUBJECTS</th>
                                <th className='border border-black p-1 text-center font-bold text-[10px] w-20'>
                                    ASSESSMENT{branch?.assessment_max != null && <span className='block font-normal'>({branch.assessment_max})</span>}
                                </th>
                                <th className='border border-black p-1 text-center font-bold text-[10px] w-20'>
                                    EXAMINATION{branch?.examination_max != null && <span className='block font-normal'>({branch.examination_max})</span>}
                                </th>
                                <th className='border border-black p-1 text-center font-bold text-[10px] w-16'>
                                    TOTAL{branch?.assessment_max != null && branch?.examination_max != null && (
                                        <span className='block font-normal'>({branch.assessment_max + branch.examination_max})</span>
                                    )}
                                </th>
                                <th className='border border-black p-1 text-center font-bold text-[9px] w-11 leading-tight'>CLASS<span className='block'>HIGHEST</span></th>
                                <th className='border border-black p-1 text-center font-bold text-[9px] w-11 leading-tight'>CLASS<span className='block'>LOWEST</span></th>
                                <th className='border border-black p-1 text-center font-bold text-[9px] w-11 leading-tight'>CLASS<span className='block'>AVERAGE</span></th>
                                <th className='border border-black p-1 text-center font-bold text-[10px] w-12'>GRADE</th>
                                <th className='border border-black p-1 text-center font-bold text-[10px] w-24'>REMARK</th>
                            </tr>
                            </thead>
                            <tbody>
                            {assessments.map((assessment, index) => (
                                <tr key={index} className="h-7">
                                    <td className='border border-black px-2 font-bold text-xs uppercase'>{assessment.subject}</td>
                                    <td className='border border-black text-center text-xs'>{assessment.assessment}</td>
                                    <td className='border border-black text-center text-xs'>{assessment.examination}</td>
                                    <td className='border border-black text-center font-bold text-xs'>{assessment.overall}</td>
                                    <td className='border border-black text-center text-xs'>{assessment.class_highest ?? ''}</td>
                                    <td className='border border-black text-center text-xs'>{assessment.class_lowest ?? ''}</td>
                                    <td className='border border-black text-center text-xs'>{assessment.class_average ?? ''}</td>
                                    <td className='border border-black text-center font-bold text-xs'>
                                        {assessment.grade || getGradeAndRemark(assessment.overall, gradingSystem).grade}
                                    </td>
                                    <td className='border border-black text-center text-[10px] uppercase'>
                                        {assessment.remark || getGradeAndRemark(assessment.overall, gradingSystem).remark}
                                    </td>
                                </tr>
                            ))}
                            {/* Dynamic Empty rows to fill space but prevent overflow */}
                            {Array.from({length: Math.max(0, 12 - assessments.length)}).map((_, index) => (
                                <tr key={`empty-${index}`} className="h-7">
                                    {Array.from({length: 9}).map((__, cell) => (
                                        <td key={cell} className='border border-black'>&nbsp;</td>
                                    ))}
                                </tr>
                            ))}
                            </tbody>
                            <tfoot>
                            <tr className="bg-gray-50">
                                <td className="border border-black px-2 font-bold text-xs">AGGREGATE / AVERAGE</td>
                                <td colSpan={2} className="border border-black"></td>
                                <td className="border border-black text-center font-bold text-sm bg-gray-200">{totalScores}</td>
                                <td colSpan={3} className="border border-black text-center text-[10px]">
                                    {resultData.summary.class_average != null && (
                                        <>CLASS AVERAGE: <span className='font-bold'>{resultData.summary.class_average}</span></>
                                    )}
                                </td>
                                <td colSpan={2}
                                    className="border border-black text-center font-bold text-sm bg-gray-200">{average}%
                                </td>
                            </tr>
                            </tfoot>
                        </table>
                    </div>

                    <div className='grid grid-cols-2 gap-4 mb-1'>
                        {/* Affective domain: the branch's traits (Branch Settings), rated 1-5 per report */}
                        {(resultData.affective?.length ?? 0) > 0 && (
                            <div>
                                <h3 className='font-bold text-xs mb-1 uppercase bg-gray-200 px-1 border border-black'>Affective
                                    Domain</h3>
                                <table className='w-full border-collapse border border-black text-[10px]'>
                                    <tbody>
                                    {resultData.affective!.map(row => (
                                        <tr key={row.trait_uuid ?? row.name}>
                                            <td className='border border-black px-1 font-bold uppercase'>{row.name}</td>
                                            <td className='border border-black w-10 text-center font-bold'>{row.rating ?? ' '}</td>
                                        </tr>
                                    ))}
                                    </tbody>
                                </table>
                                {resultData.affective_scale && (
                                    <p className='mt-1 text-[9px] uppercase'>
                                        {resultData.affective_scale.map(s => `${s.rating}: ${s.label}`).join(' · ')}
                                    </p>
                                )}
                            </div>
                        )}

                        {/* Grading Key */}
                        <div>
                            <h3 className='font-bold text-xs mb-1 uppercase bg-gray-200 px-1 border border-black'>Grading
                                Key</h3>
                            <table className='w-full border-collapse border border-black text-[10px]'>
                                <tbody>
                                <tr className='flex flex-wrap p-1 gap-x-4'>
                                    {gradingSystem.map((item, index) => (
                                        <td key={index} className="whitespace-nowrap">
                                            <span className="font-bold">{item.grade}</span>: {item.score}+
                                            ({item.remark})
                                        </td>
                                    ))}
                                </tr>
                                </tbody>
                            </table>
                            <p className="my-2 text-[10px] uppercase italic">
                                <span className="font-bold">Note:</span> Vacation commences on <span
                                className="font-bold">{formatDate(resultData.result.calendar?.close_date, 'N/A')}</span> and
                                academic activities resume on <span
                                className="font-bold">{formatDate(resultData.result.calendar?.next_term_resumption_date, 'N/A')}.</span>
                            </p>
                        </div>
                    </div>

                    {/* Remarks Section */}
                    <div className='space-y-3 text-[12px]'>
                        <div className='flex items-end gap-2'>
                            <span
                                className='font-bold whitespace-nowrap uppercase'>Class Teacher&apos;s Remark:</span>
                            <div
                                className='flex-1 border-b border-black italic px-2'>{resultData.result.teacher_remark}</div>
                        </div>
                        <div className='flex items-end gap-2'>
                            <span className='font-bold whitespace-nowrap uppercase'>Head Teacher&apos;s Remark:</span>
                            <div
                                className='flex-1 border-b border-black italic px-2'>{resultData.result.head_teacher_remark}</div>
                        </div>

                        <div className='flex justify-between items-end pt-8'>
                            <div className="text-center">
                                <div className="w-44 border-b border-black"></div>
                                <span className="text-[10px] uppercase font-bold">Class Teacher&apos;s Signature</span>
                            </div>
                            <div className="text-center">
                                <div className="w-44 border-b border-black"></div>
                                <span className="text-[10px] uppercase font-bold">Head Teacher&apos;s Signature &amp; Stamp</span>
                            </div>
                        </div>
                    </div>
                </div>
            </article>

            <style jsx>{`
                .page-content {
                    font-family: 'Arial', sans-serif;
                }
            `}</style>
        </div>
    );
}
