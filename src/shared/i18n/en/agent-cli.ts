import type { Messages } from '../de'

export const agentCli: Messages['agentCli'] = {
  usage: 'Usage',
  commands: 'Commands',
  options: 'Options',
  none: 'none',
  fixed: {
    json: 'Answer as one line of JSON',
    folder: 'Folder of the call (default: working folder)',
    out: 'Image to this file, - for stdout',
    help: 'Help'
  },
  reasons: {
    'unknown-operation': 'Unknown command',
    'invalid-input': 'Invalid input',
    'no-caller': 'Caller unknown',
    'no-access': 'No access',
    'access-pending': 'Access requested',
    'access-expired': 'Access expired',
    'access-revoked': 'Access ended',
    'outside-scope': 'Other environment',
    'user-active': 'User is working',
    'app-not-running': 'Minimap is not running',
    'server-disabled': 'Server minimap off',
    'api-version-mismatch': 'Version does not match',
    'reply-too-large': 'Answer too large',
    'operation-failed': 'Failed',
    'no-window': 'No window',
    'window-hidden': 'Window hidden',
    'not-found': 'Not found',
    'capture-failed': 'Capture failed',
    'revision-changed': 'Conflict',
    'out-failed': 'Image not written'
  }
}
