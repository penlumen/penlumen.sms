'use client';

import {useEffect, useRef, useState} from 'react';
import Cookies from 'js-cookie';
import {ArrowLeft, Clock, Edit, Printer as Print, Save, Users, X} from 'lucide-react';
import {Badge} from '@/components/ui/badge';
import {Button} from '@/components/ui/button';
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from '@/components/ui/select';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Textarea} from '@/components/ui/textarea';
import {Avatar, AvatarFallback, AvatarImage} from '@/components/ui/avatar';
import {Card, CardContent, CardHeader, CardTitle} from '@/components/ui/card';
import {Table, TableBody, TableCell, TableHead, TableHeader, TableRow} from '@/components/ui/table';
import {Tooltip, TooltipContent, TooltipTrigger} from '@/components/ui/tooltip';
import Link from 'next/link';
import {toast} from 'sonner';
import {useResult} from '@/hooks/result';
import type {AffectiveRow, AffectiveScaleItem} from '@/hooks/affective';
import {type Editor, type FieldEditingEvent, useReportSocket} from '@/hooks/report-socket';
import {useParams, useRouter} from 'next/navigation';
import LoadingPage from '@/components/loading-page';
import {formatDate} from '@/lib/date';

// --- Interfaces ---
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
    uuid: string;
    subject: string;
    assessment: number;
    examination: number;
    overall: number;
    grade?: string;
    remark?: string;
}

interface CalendarData {
    session: string;
    term: string;
    close_date: string;
    open_date: string;
}

interface ResultSummary {
    position: string | number;
    total_students: number;
    average: number;
}

interface ResultData {
    result: {
        uuid: string;
        student: StudentData;
        calendar: CalendarData;
        class_name: string;
        teacher_remark: string;
        head_teacher_remark: string;
        status?: string;
        approval_requested?: boolean;
    };
    /** The branch's score limits (Grade settings). */
    branch?: {assessment_max?: number; examination_max?: number} | null;
    summary: ResultSummary;
    assessments: AssessmentObject[];
    grading_system?: GradingScale[];
    affective?: AffectiveRow[];
    affective_scale?: AffectiveScaleItem[];
}

const EDITABLE_FIELDS = ['assessment', 'examination'] as const;
type ScoreField = (typeof EDITABLE_FIELDS)[number];
const FIELD_LABELS: Record<ScoreField, string> = {assessment: 'Assessment', examination: 'Examination'};

/** What saving does to the report's status. Teachers draft or submit; administrators can do all four. */
type StatusAction = 'draft' | 'submit' | 'approve' | 'reject';
const STATUS_ACTIONS: Record<StatusAction, { label: string; hint: string; adminOnly?: boolean }> = {
    draft: {label: 'Save as draft', hint: 'Still being worked on: not sent for approval.'},
    submit: {label: 'Submit for approval', hint: 'Sends it to the administrators to review.'},
    approve: {label: 'Approve', hint: 'Publishes it: parents and students can see and print it.', adminOnly: true},
    reject: {label: 'Reject', hint: 'Sends it back to the class teachers to review.', adminOnly: true},
};
const actionFor = (result: { status?: string; approval_requested?: boolean }): StatusAction =>
    result.status === 'APPROVED' ? 'approve'
        : result.status === 'REJECTED' ? 'reject'
            : result.approval_requested ? 'submit' : 'draft';

export default function ReportPage() {
    const {uuid} = useParams();
    const router = useRouter();
    const {view, update} = useResult();

    const [isLoading, setIsLoading] = useState(true);
    const [isEditing, setIsEditing] = useState(false);
    const [reportData, setReportData] = useState<ResultData | null>(null);
    const [assessments, setAssessments] = useState<AssessmentObject[]>([]);
    const [action, setAction] = useState<StatusAction>('draft');
    const [reason, setReason] = useState('');
    const [isAdmin, setIsAdmin] = useState(false);
    const [affective, setAffective] = useState<AffectiveRow[]>([]);

    useEffect(() => {
        const userString = Cookies.get('user');
        const user = userString ? JSON.parse(userString) : null;
        // Same rule as the API: Admin and Root accounts, and administrative staff.
        setIsAdmin(['ROOT', 'ADMIN'].includes(user?.role) || user?.position === 'ADMINISTRATIVE');
    }, []);

    const fetchData = async () => {
        try {
            const response = await view(uuid as string);
            if (response.success) {
                setReportData(response.data);
                setAssessments(response.data.assessments || []);
                setAffective(response.data.affective || []);
                setAction(actionFor(response.data.result));
                setReason('');
            }
        } catch (error) {
            console.error('Error fetching report', error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // --- Others on this report ---
    // Someone else's unsaved changes stay on their screen: here we only show
    // who is editing which field, and load the report again once they save.
    // (Before, their typing was copied in here, so marks they never saved, or
    // cancelled, still showed as if they were the report's.)
    const [editors, setEditors] = useState<Record<string, { name: string; fields: string[] }>>({});
    const isEditingRef = useRef(false);
    useEffect(() => {
        isEditingRef.current = isEditing;
    }, [isEditing]);

    const forgetEditor = (socketId: string) =>
        setEditors((prev) => {
            if (!prev[socketId]) return prev;
            const next = {...prev};
            delete next[socketId];
            return next;
        });

    const {presence, emitFieldChange, emitEditingStopped, emitSaved} = useReportSocket({
        resultUuid: uuid as string,
        onFieldEditing: ({field, by}: FieldEditingEvent) => {
            if (!by) return;
            setEditors((prev) => {
                const fields = prev[by.socketId]?.fields || [];
                return {
                    ...prev,
                    [by.socketId]: {name: by.name, fields: fields.includes(field) ? fields : [...fields, field]},
                };
            });
        },
        onEditingStopped: forgetEditor,
        onReportSaved: (by: Editor | null) => {
            if (by) forgetEditor(by.socketId);
            const who = by?.name || 'Someone';
            if (!isEditingRef.current) {
                fetchData();
                toast.info(`${who} saved changes to this report.`);
                return;
            }
            // Mid-edit: keep this person's unsaved changes, but say so.
            toast.warning(`${who} saved this report while you were editing.`, {
                description: 'Saving now would replace their changes with yours. Load theirs to start again from the saved report.',
                duration: 15000,
                action: {label: 'Load saved report', onClick: () => discardChanges()},
            });
        },
    });

    // People who leave the page take their unsaved changes with them.
    useEffect(() => {
        const here = new Set(presence.map((m) => m.socketId));
        setEditors((prev) => {
            const kept = Object.fromEntries(Object.entries(prev).filter(([id]) => here.has(id)));
            return Object.keys(kept).length === Object.keys(prev).length ? prev : kept;
        });
    }, [presence]);

    /** Who else is changing this field, if anyone (for a hint on it). */
    const editingBy = (field: string) =>
        Object.values(editors).filter((e) => e.fields.includes(field)).map((e) => e.name).join(', ');
    const othersEditing = Object.values(editors).map((e) => e.name);

    /** Cancel: drop the unsaved changes and show the saved report again. */
    const discardChanges = () => {
        setIsEditing(false);
        emitEditingStopped();
        fetchData();
    };

    // --- Helpers ---
    const readableDate = (dateString: string) => {
        if (!dateString) return 'N/A';
        return formatDate(dateString);
    };

    const getGradeColor = (grade: string) => {
        const colors: Record<string, string> = {
            'A': 'bg-white text-black   ',
            'B': 'bg-primary text-white',
            'C': 'bg-secondary text-black',
            'D': 'bg-destructive text-white',
            'E': 'bg-destructive text-white',
            'F': 'bg-destructive text-white',
        };
        return colors[grade] || 'bg-gray-100 text-gray-700';
    };

    const getGradeInfo = (overall: number) => {
        const system = reportData?.grading_system || [];
        const sorted = [...system].sort((a, b) => b.score - a.score);
        const found = sorted.find((g) => overall >= g.score);
        return {
            grade: found?.grade || 'F',
            remark: found?.remark || 'Failed'
        };
    };

    // --- Handlers ---
    /** Picking the current rating again clears it. */
    const setRating = (traitUuid: string, rating: number) => {
        const current = affective.find((row) => row.trait_uuid === traitUuid)?.rating ?? null;
        const next = current === rating ? null : rating;
        setAffective((prev) => prev.map((row) => (row.trait_uuid === traitUuid ? {...row, rating: next} : row)));
        emitFieldChange(`affective:${traitUuid}`);
    };

    const limits: Record<ScoreField, number> = {
        assessment: reportData?.branch?.assessment_max ?? 40,
        examination: reportData?.branch?.examination_max ?? 60,
    };
    const overLimit = (a: AssessmentObject, field: ScoreField) => a[field] > limits[field] || a[field] < 0;
    const overflowing = assessments.filter((a) => EDITABLE_FIELDS.some((f) => overLimit(a, f)));

    const updateAssessment = (assessmentUuid: string, field: ScoreField, value: number) => {
        setAssessments(prev => prev.map(item => {
            if (item.uuid === assessmentUuid) {
                const updated = {...item, [field]: value};
                updated.overall = updated.assessment + updated.examination;
                return updated;
            }
            return item;
        }));
        emitFieldChange(`assessment:${assessmentUuid}:${field}`);
    };

    const updateRemark = (field: 'teacher_remark' | 'head_teacher_remark', value: string) => {
        setReportData(prev => prev ? {
            ...prev,
            result: {...prev.result, [field]: value}
        } : null);
        emitFieldChange(`remark:${field}`);
    };

    const handleSave = async () => {
        if (!reportData) return;
        if (overflowing.length) {
            const first = overflowing[0];
            const field = EDITABLE_FIELDS.find((f) => overLimit(first, f)) as ScoreField;
            toast.error(`${first.subject}: ${FIELD_LABELS[field].toLowerCase()} must be from 0 to ${limits[field]}`);
            return;
        }
        setIsLoading(true);
        try {
            const response = await update(
                reportData.result.uuid,
                {
                    teacher_remark: reportData.result.teacher_remark,
                    head_teacher_remark: reportData.result.head_teacher_remark,
                    status: action === 'approve' ? 'APPROVED' : action === 'reject' ? 'REJECTED' : 'PENDING',
                    approval_requested: action === 'submit',
                    ...(action === 'reject' && reason.trim() ? {reason: reason.trim()} : {}),
                },
                assessments,
                affective
                    .filter((row) => row.trait_uuid)
                    .map((row) => ({trait_uuid: row.trait_uuid as string, rating: row.rating})),
            );
            if (response.success) {
                setIsEditing(false);
                emitSaved();
                fetchData();
            } else {
                toast.error(response.message || 'Could not save the report');
            }
        } catch (error: any) {
            toast.error(error?.response?.data?.message || error.message || 'Could not save the report');
            console.error('Save error', error);
        } finally {
            setIsLoading(false);
        }
    };

    if (isLoading || !reportData) return <LoadingPage/>;

    const {result, summary} = reportData;

    return (
        <div className='space-y-6'>
            <Button variant='ghost' size='sm' className='w-fit' onClick={() => router.back()}>
                <ArrowLeft className='h-4 w-4'/>
                Back
            </Button>

            {/* HEADER */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b pb-6">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Student Report Card</h1>
                    <p className="text-sm text-muted-foreground italic">Academic performance
                        for {result.calendar?.term}, {result.calendar?.session}</p>
                </div>
                <div className="flex items-center gap-4">
                    {/* Presence: staff currently viewing/editing this report */}
                    {presence.length > 0 && (
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <div className="flex items-center -space-x-2 cursor-default">
                                    {presence.slice(0, 4).map((member) => (
                                        <Avatar key={member.socketId} className="h-8 w-8 border-2 border-background">
                                            <AvatarImage src={member.avatar || ''} alt={member.name}/>
                                            <AvatarFallback className="text-[10px]">
                                                {member.name.charAt(0).toUpperCase()}
                                            </AvatarFallback>
                                        </Avatar>
                                    ))}
                                    {presence.length > 4 && (
                                        <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-background bg-muted text-xs font-medium">
                                            +{presence.length - 4}
                                        </span>
                                    )}
                                </div>
                            </TooltipTrigger>
                            <TooltipContent>
                                <div className="flex items-center gap-1 text-xs font-semibold mb-1">
                                    <Users className="h-3 w-3"/>
                                    Active now
                                </div>
                                {presence.map((member) => (
                                    <p key={member.socketId} className="text-xs">{member.name}</p>
                                ))}
                            </TooltipContent>
                        </Tooltip>
                    )}

                    <div className="flex gap-2">
                        {!isEditing ? (
                            <>
                                <Button onClick={() => setIsEditing(true)} variant="outline" className="gap-2">
                                    <Edit className="h-4 w-4"/> Edit report
                                </Button>
                                {result.status === 'APPROVED' ? (
                                    <Link href={`/print/report/${reportData.result.uuid}`} target="_blank">
                                        <Button className="gap-2 bg-slate-900 text-white hover:bg-slate-800">
                                            <Print className="h-4 w-4"/> Preview report
                                        </Button>
                                    </Link>
                                ) : (
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            {/* Disabled buttons swallow pointer events, so the span carries the tooltip */}
                                            <span tabIndex={0}>
                                                <Button disabled className="gap-2 bg-slate-900 text-white">
                                                    <Print className="h-4 w-4"/> Preview report
                                                </Button>
                                            </span>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            The report can be previewed and printed once it has been approved.
                                        </TooltipContent>
                                    </Tooltip>
                                )}
                            </>
                        ) : (
                            <>
                                <Button variant="ghost" onClick={discardChanges}
                                        className="bg-red-200 text-red-600 hover:text-red-700 hover:bg-red-100">
                                    <X className="h-4 w-4 mr-1"/> Cancel
                                </Button>
                                <Button onClick={handleSave}
                                        className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white">
                                    <Save className="h-4 w-4"/> Save changes
                                </Button>
                            </>
                        )}
                    </div>
                </div>
            </div>

            {othersEditing.length > 0 && (
                <div role="status"
                     className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                    <Edit className="mt-0.5 h-4 w-4 shrink-0"/>
                    <p>
                        <span className="font-semibold">{othersEditing.join(', ')}</span>{' '}
                        {othersEditing.length === 1 ? 'is' : 'are'} editing this report. Their changes show here
                        once they save{isEditing ? '; avoid changing the same fields, or one of you will overwrite the other' : ''}.
                    </p>
                </div>
            )}

            {/* TOP STATS */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <Card className="md:col-span-3 shadow-sm overflow-hidden">
                    <CardContent className="pt-6">
                        <div className="flex items-center gap-6">
                            <Avatar className="h-20 w-20 border-2 border-slate-100 shadow-sm">
                                <AvatarImage src={result.student.avatar || ''}/>
                                <AvatarFallback className="bg-slate-100 text-slate-600 text-xl font-bold">
                                    {result.student.name.charAt(0)}
                                </AvatarFallback>
                            </Avatar>
                            <div className="space-y-1">
                                <h3 className="text-2xl font-bold text-slate-900">{result.student.name}</h3>
                                <p className="text-sm font-medium text-slate-500 uppercase tracking-wider">{result.student.reg_number}</p>
                                <div className="flex flex-wrap gap-2 mt-3">
                                    <Badge variant="secondary"
                                           className="px-3 py-1 bg-slate-100 text-slate-700 font-semibold">{result.class_name}</Badge>
                                    <Badge variant="outline"
                                           className="px-3 py-1">Position: {summary.position} of {summary.total_students}</Badge>
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card className="shadow-sm">
                    <CardContent className="pt-6 flex flex-col items-center justify-center h-full">
                        <p className="text-xs text-muted-foreground uppercase font-bold tracking-tighter">Weighted
                            Average</p>
                        <h2 className={`text-4xl font-black mt-1 ${summary.average >= 50 ? 'text-emerald-600' : 'text-red-600'}`}>
                            {summary.average}%
                        </h2>
                        <p className="text-[10px] mt-2 text-muted-foreground">
                            Next Term Resumes: <span
                            className="font-bold">{readableDate(result.calendar?.open_date)}</span>
                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* SUBJECTS TABLE */}
            <Card className="shadow-sm border-none bg-white overflow-hidden">
                <Table>
                    <TableHeader className="bg-slate-50">
                        <TableRow>
                            <TableHead className="font-bold text-slate-700">SUBJECTS</TableHead>
                            {EDITABLE_FIELDS.map((field) => (
                                <TableHead key={field} className="text-center w-28 font-bold text-slate-700">
                                    {FIELD_LABELS[field].toUpperCase()}
                                    <span className="block text-[10px] font-medium text-muted-foreground">out of {limits[field]}</span>
                                </TableHead>
                            ))}
                            <TableHead className="text-center w-24 font-bold text-slate-700">
                                TOTAL
                                <span className="block text-[10px] font-medium text-muted-foreground">out of {limits.assessment + limits.examination}</span>
                            </TableHead>
                            <TableHead className="text-center font-bold text-slate-700">PERFORMANCE</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {assessments.map((a) => {
                            const {grade, remark} = getGradeInfo(a.overall);
                            const gradeStyle = getGradeColor(grade);

                            return (
                                <TableRow key={a.uuid} className="hover:bg-slate-50/50 transition-colors">
                                    <TableCell
                                        className="font-semibold text-slate-800 uppercase text-xs">{a.subject}</TableCell>
                                    {EDITABLE_FIELDS.map((field) => (
                                        <TableCell key={field} className="text-center">
                                            {isEditing ? (
                                                <Input
                                                    type="number"
                                                    min={0}
                                                    max={limits[field]}
                                                    step="any"
                                                    aria-label={`${FIELD_LABELS[field]} for ${a.subject}, out of ${limits[field]}`}
                                                    aria-invalid={overLimit(a, field)}
                                                    title={overLimit(a, field)
                                                        ? `From 0 to ${limits[field]}`
                                                        : editingBy(`assessment:${a.uuid}:${field}`)
                                                            ? `${editingBy(`assessment:${a.uuid}:${field}`)} is changing this`
                                                            : undefined}
                                                    value={a[field]}
                                                    // Typing replaces the score (the 0 is selected), and a
                                                    // leading 0 is dropped, so "9" never becomes "09".
                                                    onFocus={(e) => e.currentTarget.select()}
                                                    onChange={(e) => {
                                                        const raw = e.target.value;
                                                        if (/^0\d/.test(raw)) e.target.value = raw.replace(/^0+(?=\d)/, '');
                                                        updateAssessment(a.uuid, field, Number(e.target.value));
                                                    }}
                                                    className={`w-20 mx-auto text-center h-8 focus:ring-emerald-500 ${
                                                        overLimit(a, field)
                                                            ? 'border-destructive text-destructive focus-visible:ring-destructive'
                                                            : editingBy(`assessment:${a.uuid}:${field}`) ? 'border-amber-400 bg-amber-50' : ''
                                                    }`}
                                                />
                                            ) : (
                                                <span className="text-slate-600">{a[field]}</span>
                                            )}
                                        </TableCell>
                                    ))}
                                    <TableCell className="text-center font-black text-slate-900">{a.overall}</TableCell>
                                    <TableCell className="text-center">
                                        <Badge variant="outline"
                                               className={`font-bold px-3 py-0.5 ${gradeStyle}`}>
                                            {grade}
                                        </Badge>
                                        <span
                                            className={`block text-[9px] mt-1 font-bold uppercase tracking-tighter ${grade === 'F' ? 'text-red-500' : 'text-slate-400'}`}>
                                            {remark}
                                        </span>
                                    </TableCell>
                                </TableRow>
                            );
                        })}
                    </TableBody>
                </Table>
                {isEditing && overflowing.length > 0 && (
                    <p className="border-t px-4 py-2 text-sm text-destructive">
                        {overflowing.length === 1 ? '1 subject has' : `${overflowing.length} subjects have`} a score over the limit
                        (assessment up to {limits.assessment}, examination up to {limits.examination}). Fix {overflowing.length === 1 ? 'it' : 'them'} to save.
                    </p>
                )}
            </Card>

            {/* AFFECTIVE DOMAIN - behaviour traits set in Branch Settings, rated 1-5 */}
            {affective.length > 0 && (
                <Card className="shadow-sm border-slate-200">
                    <CardHeader className="pb-2 bg-slate-50/50 border-b mb-4">
                        <CardTitle className="text-xs font-black uppercase text-slate-500 tracking-widest">
                            Affective domain
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        {affective.map((row) => {
                            const label = reportData.affective_scale?.find((s) => s.rating === row.rating)?.label;
                            return (
                                <div key={row.trait_uuid ?? row.name} className="flex flex-wrap items-center justify-between gap-3">
                                    <span className="text-sm font-medium">{row.name}</span>
                                    {isEditing && row.trait_uuid ? (
                                        <div className="flex gap-1" role="radiogroup" aria-label={`${row.name} rating`}>
                                            {[1, 2, 3, 4, 5].map((n) => (
                                                <button
                                                    key={n}
                                                    type="button"
                                                    role="radio"
                                                    aria-checked={row.rating === n}
                                                    title={reportData.affective_scale?.find((s) => s.rating === n)?.label}
                                                    onClick={() => setRating(row.trait_uuid as string, n)}
                                                    className={`h-8 w-8 rounded-md border text-sm font-medium transition-colors ${
                                                        row.rating === n
                                                            ? 'border-primary bg-primary text-primary-foreground'
                                                            : 'border-border hover:bg-muted'
                                                    }`}
                                                >
                                                    {n}
                                                </button>
                                            ))}
                                        </div>
                                    ) : (
                                        <span className="text-sm text-muted-foreground">
                                            {row.rating ? `${row.rating} · ${label}` : 'Not rated'}
                                        </span>
                                    )}
                                </div>
                            );
                        })}
                        {isEditing && reportData.affective_scale && (
                            <p className="pt-1 text-xs text-muted-foreground">
                                {reportData.affective_scale.map((s) => `${s.rating} ${s.label}`).join(' · ')}. Click a rating again to clear it.
                            </p>
                        )}
                    </CardContent>
                </Card>
            )}

            {/* RESULT WORKFLOW */}
            {isEditing && (
                <div className="flex flex-col gap-3 rounded-md border border-slate-200 bg-slate-50/50 px-4 py-3">
                    {!isAdmin && result.status === 'APPROVED' ? (
                        <p className="text-sm text-muted-foreground">
                            This report has been approved. Only an administrator can change its status.
                        </p>
                    ) : (
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="report-status" className="text-sm font-medium">Status</Label>
                                <Select value={action} onValueChange={(value) => value && setAction(value as StatusAction)}>
                                    <SelectTrigger id="report-status" className="w-full sm:w-56">
                                        <SelectValue>{STATUS_ACTIONS[action].label}</SelectValue>
                                    </SelectTrigger>
                                    <SelectContent>
                                        {(Object.keys(STATUS_ACTIONS) as StatusAction[])
                                            .filter((key) => isAdmin || !STATUS_ACTIONS[key].adminOnly)
                                            .map((key) => (
                                                <SelectItem key={key} value={key}>{STATUS_ACTIONS[key].label}</SelectItem>
                                            ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <p className="text-xs text-muted-foreground sm:pt-8">
                                {!isAdmin && result.status === 'REJECTED'
                                    ? 'An administrator rejected this report. Fix it, then submit it for approval again.'
                                    : STATUS_ACTIONS[action].hint}
                            </p>
                        </div>
                    )}
                    {isAdmin && action === 'reject' && (
                        <div className="space-y-1.5">
                            <Label htmlFor="reject-reason" className="text-sm font-medium">Reason (optional)</Label>
                            <Textarea
                                id="reject-reason"
                                value={reason}
                                maxLength={300}
                                onChange={(e) => setReason(e.target.value)}
                                placeholder="e.g. Mathematics examination scores are missing."
                                className="min-h-[70px]"
                            />
                            <p className="text-xs text-muted-foreground">Sent to the class teachers with the rejection.</p>
                        </div>
                    )}
                </div>
            )}

            {/* REMARKS SECTION - teacher, then head teacher */}
            <div className="flex flex-col gap-6">
                <Card className="shadow-sm border-slate-200">
                    <CardHeader className="pb-2 bg-slate-50/50 border-b mb-4">
                        <CardTitle className="text-xs font-black uppercase text-slate-500 tracking-widest">
                            Teacher remark
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        {isEditing ? (
                            <Textarea
                                value={result.teacher_remark || ''}
                                onChange={(e) => updateRemark('teacher_remark', e.target.value)}
                                placeholder="Enter the class teacher's comment..."
                                className="min-h-[100px] border-slate-200 focus:border-emerald-500"
                            />
                        ) : (
                            <p className="text-sm italic text-slate-600 leading-relaxed">
                                {result.teacher_remark || 'No official remark recorded for this period.'}
                            </p>
                        )}
                    </CardContent>
                </Card>

                {/* Head teacher remark: administrators write it; teachers read it. */}
                <Card className="shadow-sm border-slate-200">
                    <CardHeader className="pb-2 bg-slate-50/50 border-b mb-4">
                        <CardTitle className="text-xs font-black uppercase text-slate-500 tracking-widest">
                            Head teacher remark
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        {isEditing && isAdmin ? (
                            <Textarea
                                value={result.head_teacher_remark || ''}
                                onChange={(e) => updateRemark('head_teacher_remark', e.target.value)}
                                placeholder="Enter the head teacher's comment..."
                                className="min-h-[100px] border-slate-200 focus:border-emerald-500"
                            />
                        ) : (
                            <p className="text-sm italic text-slate-600 leading-relaxed">
                                {result.head_teacher_remark || 'No official remark recorded for this period.'}
                            </p>
                        )}
                    </CardContent>
                </Card>
            </div>

            {/* UNSAVED CHANGES FLOATER */}
            {isEditing && (
                <div
                    className="fixed bottom-6 right-6 flex items-center gap-3 text-emerald-700 bg-emerald-50 p-4 px-6 border border-emerald-200 rounded-full shadow-lg animate-bounce">
                    <Clock className="h-5 w-5"/>
                    <p className="text-sm font-bold">You have unsaved changes!</p>
                </div>
            )}
        </div>
    );
}
