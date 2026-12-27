/** Sessions and base context of a work context (M15, ticket 58; clickdummy route 03, D47, D48, D54). */
export const workContextSessions = {
  tab: 'Sessions',
  heading: 'Sessions for this work context',
  none: 'No sessions for this work context yet',
  newSession: 'New session',
  newChat: 'New chat',
  openMain: (title: string) => `Open ${title} in main view`,
  draft: 'Draft',
  empty: 'Share your thoughts',
  notSent: 'Attached · Not sent yet',
  view: 'View base context',
  remove: 'Remove context',
  review: 'Review again',
  without: 'Without context',
  choose: 'Choose work context',
  retarget: 'Change write target',
  sendWithContext: 'Send with context',
  reasons: { ticket: 'Ticket', feature: 'Feature', checkout: 'Working copy', recent: 'Recently used' },
  writePaused: 'Write access paused',
  relations: {
    attached: (revision: number) => `Context attached · V${revision}`,
    used: (revision: number) => `Used · V${revision}`,
    unclear: (revision: number) => `Delivery unclear · V${revision}`,
    'earlier-used': (revision: number) => `Earlier work context · V${revision} used`,
    recheck: 'Review context again',
    revoked: 'Access revoked',
    without: 'Without context',
    'started-here': 'Started here · Without context',
    earlier: 'Previously assigned · Without context'
  }
}
