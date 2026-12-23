import type { Messages } from '../de'

export const clientTokens: Messages['clientTokens'] = {
  section: 'Client tokens',
  none: 'No clients',
  created: (when) => `created ${when}`,
  add: 'New client',
  name: 'Name',
  create: 'Create',
  cancel: 'Cancel',
  once: 'Visible only now',
  token: 'Token',
  variable: 'Variable',
  entry: 'Entry',
  copy: 'Copy',
  copied: 'Copied',
  copyFailed: 'Not copied',
  done: 'Done',
  revoke: 'Revoke',
  revokeTitle: (name) => `Revoke the token of “${name}”?`,
  reasons: {
    'invalid-name': 'Name missing',
    'not-loaded': 'Tokens not read',
    'write-failed': 'Not saved',
    'no-environment': 'No folder open',
    'unknown-client': 'Unknown client'
  }
}
