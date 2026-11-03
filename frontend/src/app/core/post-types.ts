/** The four post types, with what each changes for readers: the composer's chips (R-30) and the feed filter (R-23). */
export const POST_TYPES = [
  { value: 'GENERAL', label: 'General', hint: 'A post to read and discuss.' },
  { value: 'ACHIEVEMENT', label: 'Achievement', hint: 'Something you finished or won. Shows an Achievement label in the feed.' },
  { value: 'PROJECT', label: 'Project', hint: 'Something you built. Shows a Project label in the feed.' },
  { value: 'JOB', label: 'Job', hint: 'A role or gig on offer. Shows a Job label in the feed.' },
] as const;

export type PostTypeValue = typeof POST_TYPES[number]['value'];
