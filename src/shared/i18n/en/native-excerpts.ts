import type { Messages } from '../de'

export const nativeExcerpts: Messages['nativeExcerpts'] = {
  title: 'Work context from chat',
  choose: 'Choose excerpts',
  user: 'You',
  assistant: 'Agent',
  none: 'No messages yet',
  selected: (count: number) => `${count} selected`,
  review: 'Review draft',
  back: 'Back',
  cancel: 'Cancel',
  name: 'Name',
  goal: 'Goal and description',
  create: 'Create',
  created: (title: string) => `${title} created`,
  open: 'Open',
  handoff: 'Continue with another agent',
  close: 'Close',
  failed: 'Not created. Selection and draft are kept.'
}
