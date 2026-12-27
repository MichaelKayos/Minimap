import type { Messages } from '../de'

/** Knowledge sources of a session (M15, ticket 63; clickdummy route 04): target, version, usage, revocation. */
export const workContextSources: Messages['workContextSources'] = {
  title: 'Knowledge sources',
  open: (count) => `Sources · ${count}`,
  chooseSession: 'Choose target session',
  noSessions: 'No session',
  target: (session) => `Target · ${session}`,
  foreign: 'Other project',
  readOnly: 'Read only',
  link: 'Link',
  remove: (name) => `Remove source ${name}`,
  version: (name) => `Version · ${name}`,
  dynamic: 'Dynamic',
  fixed: (revision, name) => `Fixed · V${revision}${name ? ` ${name}` : ''}`,
  load: 'Load',
  revoke: 'Revoke',
  statuses: {
    linked: 'Linked · Not yet released',
    released: 'Not yet used',
    prepared: (revision) => `Confirmed · V${revision} · Not yet sent`,
    used: (revision) => `Used · V${revision}`,
    unclear: (revision) => `Delivery uncertain · V${revision}`,
    revoked: 'Access revoked'
  },
  lastUsed: (revision) => `Last used · V${revision}`,
  withdrawn: 'Access withdrawn',
  newer: 'New version available',
  earlier: 'Earlier knowledge sources',
  earlierUsed: (revision) => `Earlier knowledge source · V${revision} used`,
  earlierUnclear: (revision) => `Earlier knowledge source · V${revision} delivery uncertain`,
  removed: 'Source deleted',
  confirmLoad: 'Confirm loading',
  loadFor: (name, revision, session) => `${name} · V${revision} → ${session}`,
  noSections: 'No readable sections',
  confirm: 'Release selection and load',
  cancel: 'Cancel',
  done: 'Done',
  readOnlyFrom: (project) => `Knowledge source · Read only · ${project}`
}
