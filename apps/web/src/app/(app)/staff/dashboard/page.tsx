'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Cookies from 'js-cookie';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  GraduationCap,
  IdCard,
  Users,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { useApp } from '@/hooks/app';
import LoadingPage from '@/components/loading-page';
import { Card, CardContent } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

// Trends are % change since the current term began; null when no term is set up.
interface CardData {
  total_students: number;
  total_students_trend: number | null;
  total_parents: number;
  total_parents_trend: number | null;
  total_staffs: number;
  total_staffs_trend: number | null;
  total_classes: number;
  total_classes_trend: number | null;
  trend_term?: { label: string; started: string } | null;
}

interface PerformancePoint {
  /** "Wk 1", "Wk 2", ... from the term's opening date. */
  week: string;
  /** e.g. "8 Sep – 14 Sep". */
  dates: string;
  students: number;
  staff: number;
}

interface TermOption {
  uuid: string;
  session: string;
  term: string | null;
  status: string;
}

const termName = (t: { session: string; term: string | null }) =>
  [t.term, t.session].filter(Boolean).join(' · ');

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 16) return 'Good afternoon';
  if (hour < 23) return 'Good evening';
  return 'Good day';
}

function TrendBadge({ value }: { value: number }) {
  const positive = value >= 0;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
        positive
          ? 'bg-success-muted text-success-foreground'
          : 'bg-destructive-muted text-destructive'
      }`}
    >
      {positive ? '↑' : '↓'} {Math.abs(value)}%
    </span>
  );
}

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  const dates = payload[0]?.payload?.dates;
  return (
    <div className='rounded-md border bg-background px-3 py-2 shadow-sm text-xs'>
      <p className='font-medium mb-1'>
        {label}
        {dates && <span className='ml-1 font-normal text-muted-foreground'>{dates}</span>}
      </p>
      {payload.map((entry: any) => (
        <div key={entry.dataKey} className='flex items-center gap-1.5'>
          <span
            className='h-2 w-2 rounded-full'
            style={{ backgroundColor: entry.color }}
          />
          <span className='capitalize'>{entry.dataKey}</span>
          <span className='font-semibold'>{entry.value}</span>
        </div>
      ))}
    </div>
  );
}

export default function DashboardPage() {
  const { dashboard, attendancePerformance } = useApp();
  const [isLoading, setIsLoading] = useState(true);
  const [name, setName] = useState('');
  const [card, setCard] = useState<CardData>({
    total_students: 0,
    total_students_trend: 0,
    total_parents: 0,
    total_parents_trend: 0,
    total_staffs: 0,
    total_staffs_trend: 0,
    total_classes: 0,
    total_classes_trend: 0,
  });
  const [performance, setPerformance] = useState<PerformancePoint[]>([]);
  const [terms, setTerms] = useState<TermOption[]>([]);
  const [termUuid, setTermUuid] = useState('');

  const fetchCards = async () => {
    const response = await dashboard();
    if (response.success) {
      setCard(response.data);
    } else {
      toast.error(response.message || 'Something went wrong');
    }
  };

  const fetchPerformance = async (calendarUuid?: string) => {
    const response = await attendancePerformance(calendarUuid);
    if (response.success) {
      setPerformance(response.data.performance || []);
      setTerms(response.data.terms || []);
      setTermUuid(response.data.term?.uuid || '');
    }
  };

  useEffect(() => {
    const userString = Cookies.get('user');
    const user = userString ? JSON.parse(userString) : null;
    setName(user?.name?.split(' ')[0] || '');

    (async () => {
      setIsLoading(true);
      await Promise.all([fetchCards(), fetchPerformance()]);
      setIsLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleTermChange = (value: string) => {
    if (!value) return;
    setTermUuid(value);
    fetchPerformance(value);
  };
  const selectedTerm = terms.find((t) => t.uuid === termUuid);

  const container = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.1 } },
  };
  const item = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0 },
  };

  const cards = [
    {
      label: 'Total Staffs',
      value: card.total_staffs,
      trend: card.total_staffs_trend,
      icon: IdCard,
    },
    {
      label: 'Total Parents',
      value: card.total_parents,
      trend: card.total_parents_trend,
      icon: Users,
    },
    {
      label: 'Total Students',
      value: card.total_students,
      trend: card.total_students_trend,
      icon: GraduationCap,
    },
    {
      label: 'Total Classes',
      value: card.total_classes,
      trend: card.total_classes_trend,
      icon: BookOpen,
      viewAllHref: '/staff/classes',
    },
  ];

  if (isLoading) {
    return <LoadingPage />;
  }

  return (
    <div className='space-y-6'>
      <div>
        <h1 className='text-2xl font-bold tracking-tight'>
          {getGreeting()}, {name || 'there'}
        </h1>
        <p className='text-muted-foreground text-sm'>
          Here&apos;s a quick summary of how your school is performing
        </p>
      </div>

      <motion.div
        className='grid gap-4 sm:grid-cols-2 xl:grid-cols-4'
        variants={container}
        initial='hidden'
        animate='show'
      >
        {cards.map(({ label, value, trend, icon: Icon, viewAllHref }) => (
          <motion.div key={label} variants={item}>
            <Card>
              <CardContent className='pt-6'>
                <div className='flex items-center justify-between mb-3'>
                  <span className='flex h-9 w-9 items-center justify-center rounded-md bg-muted text-foreground'>
                    <Icon className='h-4 w-4' />
                  </span>
                </div>
                <p className='text-sm text-muted-foreground'>{label}</p>
                <p className='text-2xl font-bold mt-1'>{value}</p>
                <div className='mt-2'>
                  {viewAllHref ? (
                    <Link
                      href={viewAllHref}
                      className='inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline'
                    >
                      View all
                      <ArrowRight className='h-3 w-3' />
                    </Link>
                  ) : (
                    card.trend_term && trend !== null ? (
                      <span title={`Change since ${card.trend_term.label} began`}>
                        <TrendBadge value={trend} />
                        <span className='text-xs text-muted-foreground ml-1.5'>
                          vs last term
                        </span>
                      </span>
                    ) : (
                      <span className='text-xs text-muted-foreground'>
                        Set up a term to compare
                      </span>
                    )
                  )}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </motion.div>

      <Card>
        <CardContent className='pt-6'>
          <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4'>
            <h3 className='font-semibold'>Attendance Performance</h3>
            <div className='flex items-center gap-4'>
              <div className='flex items-center gap-4 text-xs'>
                <span className='flex items-center gap-1.5'>
                  <span className='h-2 w-2 rounded-full bg-primary' />
                  Students
                </span>
                <span className='flex items-center gap-1.5'>
                  <span className='h-2 w-2 rounded-full bg-success' />
                  Staff
                </span>
              </div>
              <Select value={termUuid} onValueChange={handleTermChange} disabled={!terms.length}>
                <SelectTrigger size='sm' className='w-auto min-w-52 max-w-full' aria-label='Term'>
                  <SelectValue placeholder='No terms yet'>
                    {selectedTerm
                      ? `${termName(selectedTerm)}${selectedTerm.status === 'ACTIVE' ? ' (current)' : ''}`
                      : undefined}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {terms.map((t) => (
                    <SelectItem key={t.uuid} value={t.uuid}>
                      {termName(t)}
                      {t.status === 'ACTIVE' ? ' (current)' : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className='relative h-72 w-full'>
            {!performance.length && (
              <p className='absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-muted-foreground'>
                {selectedTerm
                  ? 'No attendance yet: the term needs an opening date in Calendar, and attendance taken.'
                  : 'Add a term in Calendar to see attendance through it.'}
              </p>
            )}
            <ResponsiveContainer width='100%' height='100%'>
              <LineChart
                data={performance}
                margin={{ top: 5, right: 10, left: -20, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray='3 3'
                  vertical={false}
                  className='stroke-muted'
                />
                <XAxis
                  dataKey='week'
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 12 }}
                  className='fill-muted-foreground'
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 12 }}
                />
                <Tooltip content={<CustomTooltip />} />
                <Line
                  type='monotone'
                  dataKey='students'
                  stroke='var(--primary)'
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type='monotone'
                  dataKey='staff'
                  stroke='var(--success)'
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
