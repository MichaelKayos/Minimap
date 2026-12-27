import type { callRefusals as German, sessionRefusals as GermanSession } from '../de/call-refusals'

export const callRefusals: typeof German = {
  'not-installed': 'Program missing',
  'too-large': 'Prompt too long',
  'program-incompatible': 'Program incompatible',
  'flag-locked': 'Flag locked',
  'flag-unknown': 'Flag unknown',
  'value-invalid': 'Value invalid',
  'path-unsupported': 'Call unavailable',
  'account-missing': 'Account missing',
  'account-duplicate': 'Duplicate account',
  'account-unreachable': 'Account unreachable',
  'account-off': 'Account off in this project',
  'project-unknown': 'Cannot tell which project this worktree belongs to'
}

export const sessionRefusals: typeof GermanSession = {
  'session-options-unreadable': 'Start options of the session unreadable',
  'session-bypass': 'Session runs with “Allow everything”',
  'session-empty': 'Session without history',
  'session-unreachable': 'Session unreachable'
}
