import type { Messages } from '../de'
export const externalImages: Messages['externalImages'] = {
  ask: 'External image awaiting approval',
  loading: 'Loading image…',
  ready: 'External image loaded',
  blocked: 'External image blocked',
  failed: 'Image unavailable',
  type: 'Unsupported image type',
  'too-large': 'Image too large',
  once: 'Load once',
  allow: 'Allow domain in this environment',
  block: 'Block domain',
  revoke: 'Revoke',
  revokeHost: (host) => `Revoke approval for ${host}`
}
