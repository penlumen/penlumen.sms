import { BadRequestException, Injectable } from '@nestjs/common';
import { compareTerms } from '../common/term-order.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CacheService } from '../cache/cache.service.js';

const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
  ) {}

  /**
   * % change since the current term began: the count when the term opened
   * stands in for last term's total, worked out from created_at timestamps.
   */
  private trend(currentTotal: number, createdThisTerm: number) {
    const previousTotal = currentTotal - createdThisTerm;
    if (previousTotal <= 0) {
      return currentTotal > 0 ? 100 : 0;
    }
    return Math.round(((currentTotal - previousTotal) / previousTotal) * 100);
  }

  async cards(branchUuid: string | undefined) {
    if (!branchUuid) {
      throw new BadRequestException({
        status: 400,
        success: false,
        message: 'Unauthorized branch',
      });
    }

    const data = await this.cache.remember(
      `dashboard:cards:${branchUuid}`,
      60,
      async () => {
        // The current term: the active one, else the latest that has opened.
        const term =
          (await this.prisma.calendar.findFirst({
            where: {
              branch_uuid: branchUuid,
              status: 'ACTIVE',
              open_date: { not: null },
            },
            orderBy: { open_date: 'desc' },
          })) ??
          (await this.prisma.calendar.findFirst({
            where: { branch_uuid: branchUuid, open_date: { lte: new Date() } },
            orderBy: { open_date: 'desc' },
          }));
        // Without a term there's nothing to compare with; trends come back null.
        const termStart = term?.open_date ?? new Date(8.64e15);

        const [
          total_students,
          students_this_term,
          total_parents,
          parents_this_term,
          total_staffs,
          staffs_this_term,
          total_classes,
          classes_this_term,
        ] = await Promise.all([
          this.prisma.student.count({ where: { branch_uuid: branchUuid } }),
          this.prisma.student.count({
            where: {
              branch_uuid: branchUuid,
              created_at: { gte: termStart },
            },
          }),
          this.prisma.branchAccess.count({
            where: { branch_uuid: branchUuid, role: 'PARENT' },
          }),
          this.prisma.branchAccess.count({
            where: {
              branch_uuid: branchUuid,
              role: 'PARENT',
              created_at: { gte: termStart },
            },
          }),
          this.prisma.branchAccess.count({
            where: {
              branch_uuid: branchUuid,
              OR: [{ role: 'ROOT' }, { role: 'ADMIN' }, { role: 'STAFF' }],
            },
          }),
          this.prisma.branchAccess.count({
            where: {
              branch_uuid: branchUuid,
              OR: [{ role: 'ROOT' }, { role: 'ADMIN' }, { role: 'STAFF' }],
              created_at: { gte: termStart },
            },
          }),
          this.prisma.class.count({ where: { branch_uuid: branchUuid } }),
          this.prisma.class.count({
            where: {
              branch_uuid: branchUuid,
              created_at: { gte: termStart },
            },
          }),
        ]);

        const trend = (total: number, added: number) =>
          term ? this.trend(total, added) : null;
        return {
          total_parents,
          total_parents_trend: trend(total_parents, parents_this_term),
          total_staffs,
          total_staffs_trend: trend(total_staffs, staffs_this_term),
          total_classes,
          total_classes_trend: trend(total_classes, classes_this_term),
          total_students: total_students || 0,
          total_students_trend: trend(total_students, students_this_term),
          // What the trends compare against, for the dashboard's label.
          trend_term: term
            ? {
                label: [term.term, term.session].filter(Boolean).join(' '),
                started: term.open_date,
              }
            : null,
        };
      },
    );

    return { status: 200, success: true, message: 'Dashboard', data };
  }

  /** Monthly PRESENT-attendance counts (students vs staff) for a given year, for the dashboard chart. */
  /**
   * Attendance through one term (the branch's current term unless another
   * is asked for): students and staff marked present, week by week from the
   * term's opening date to its close (or today, while it's running).
   */
  async attendancePerformance(
    branchUuid: string | undefined,
    calendarUuid: string | undefined,
  ) {
    if (!branchUuid) {
      throw new BadRequestException({
        status: 400,
        success: false,
        message: 'Unauthorized branch',
      });
    }

    const terms = await this.prisma.calendar.findMany({
      where: { branch_uuid: branchUuid },
      select: {
        uuid: true,
        session: true,
        term: true,
        status: true,
        open_date: true,
        close_date: true,
        created_at: true,
      },
    });
    terms.sort(compareTerms);
    const term =
      (calendarUuid && terms.find((t) => t.uuid === calendarUuid)) ||
      terms.find((t) => t.status === 'ACTIVE') ||
      terms[0] ||
      null;

    let performance: {
      week: string;
      dates: string;
      students: number;
      staff: number;
    }[] = [];
    if (term?.open_date) {
      const day = 24 * 60 * 60 * 1000;
      const start = new Date(term.open_date);
      start.setUTCHours(0, 0, 0, 0);
      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);
      const close = term.close_date ? new Date(term.close_date) : today;
      close.setUTCHours(0, 0, 0, 0);
      // Up to the last day of the term, or today if it hasn't ended.
      const last = new Date(Math.min(close.getTime(), today.getTime()));
      const cacheKey = `dashboard:attendance:${branchUuid}:${term.uuid}:${last.toISOString().slice(0, 10)}`;

      performance = await this.cache.remember(cacheKey, 300, async () => {
        if (last < start) return [];
        const endExclusive = new Date(last.getTime() + day);
        const where = {
          branch_uuid: branchUuid,
          status: 'PRESENT' as const,
          date: { gte: start, lt: endExclusive },
        };
        const [studentRecords, staffRecords] = await Promise.all([
          this.prisma.studentAttendance.findMany({
            where,
            select: { date: true },
          }),
          this.prisma.staffAttendance.findMany({
            where,
            select: { date: true },
          }),
        ]);

        const weeks =
          Math.floor((last.getTime() - start.getTime()) / (7 * day)) + 1;
        const students = new Array(weeks).fill(0);
        const staff = new Array(weeks).fill(0);
        const weekOf = (date: Date) =>
          Math.min(
            weeks - 1,
            Math.floor(
              (new Date(date).getTime() - start.getTime()) / (7 * day),
            ),
          );
        studentRecords.forEach((r) => students[weekOf(r.date)]++);
        staffRecords.forEach((r) => staff[weekOf(r.date)]++);

        const short = (d: Date) =>
          `${d.getUTCDate()} ${MONTH_LABELS[d.getUTCMonth()]}`;
        return students.map((_, i) => {
          const from = new Date(start.getTime() + i * 7 * day);
          const to = new Date(
            Math.min(from.getTime() + 6 * day, last.getTime()),
          );
          return {
            week: `Wk ${i + 1}`,
            dates: `${short(from)} – ${short(to)}`,
            students: students[i],
            staff: staff[i],
          };
        });
      });
    }

    return {
      status: 200,
      success: true,
      message: 'Attendance performance',
      data: {
        term: term
          ? {
              uuid: term.uuid,
              session: term.session,
              term: term.term,
              open_date: term.open_date,
              close_date: term.close_date,
            }
          : null,
        terms: terms.map((t) => ({
          uuid: t.uuid,
          session: t.session,
          term: t.term,
          status: t.status,
        })),
        performance,
      },
    };
  }
}
