/**
 * The separate Penlumen apps a school can connect. Each is its own project
 * and repository; this system is the hub they sign in through and read
 * school data from (see docs/integrations.md).
 *
 * Keys were ams and vls until December 2026; migration
 * 20261209090000_rename_app_keys renamed the stored ones.
 */
export const APP_CATALOG = [
  {
    key: 'aes',
    name: 'Assessment',
    full_name: 'Assessment and Exam System',
    description:
      'Assessment and examination management, marked and fed into report cards.',
    icon: 'clipboard-check',
  },
  {
    key: 'lms',
    name: 'Learning',
    full_name: 'Learning Management System',
    description: 'Lessons, assignments and course materials for each class.',
    icon: 'book-open',
  },
  {
    key: 'mpl',
    name: 'Lab',
    full_name: 'Multi Purpose Lab',
    description: 'Hands-on science and computing experiments in the browser.',
    icon: 'flask-conical',
  },
] as const;

export type AppKey = (typeof APP_CATALOG)[number]['key'];
