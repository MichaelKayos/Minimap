/** The “Reviews” tab of a work context (M15, ticket 76; D49). */
export const workContextReviews = {
  tab: 'Reviews',
  heading: 'To review',
  nothing: 'Nothing to review',
  unlinked: 'No tickets assigned',
  unavailable: 'No review state in this folder',
  decided: 'Decided',
  outcomes: { accepted: 'Accepted', returned: 'Returned' },
  other: 'Not in the review list',
  missing: 'Source missing',
  unclear: 'Not clearly assigned',
  candidates: 'Suggestions from linked features',
  assign: 'Assign',
  assignTicket: (title: string) => `Assign ${title}`,
  backlog: 'To the review list in the backlog',
  back: (name: string) => `Back to ${name}`,
  backFallback: 'Back to the work context',
  lost: 'The work context no longer exists'
}
