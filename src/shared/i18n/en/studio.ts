import { designSystems } from './studio-design-systems'
import { handoffDocument } from './studio-handoff-document'
import { sessionDialogs } from './sessionDialogs'
import { dialogs } from './dialogs'
import type { StudioMessages } from '../de/studio'

export const studio: StudioMessages = {
  designSystems,
  title: 'Design Studio',
  area: 'Studio',
  leaveMode: 'Stop marking',
  heading: 'Prototypes',
  add: 'Add prototype',
  empty: 'No prototypes',
  unset: (count) => `Not set up (${count})`,
  noSource: 'no source',
  noSession: 'no session',
  openNotes: (count) => `${count} open`,
  newer: 'Saved by a newer version',
  origin: (version: number, at: string) => `From version ${version}, ${at}`,
  originOf: (title: string, version: number, at: string) => `From “${title}”, version ${version}, ${at}`,
  problems: (count) => (count === 1 ? '1 file has errors' : `${count} files have errors`),
  problem: {
    conflicted: 'Conflict in the file',
    'invalid-format': 'Not valid JSON',
    'invalid-fields': 'Invalid fields'
  },
  menu: {
    label: (name) => `Actions for ${name}`,
    plusLabel: 'Add prototype',
    open: 'Open',
    assign: 'Assign session …',
    change: 'Change session …',
    newSession: 'New session …',
    chooseDesignSystem: 'Choose design system …',
    remove: 'Remove',
    addDevUrl: 'Add dev URL …',
    create: 'Create prototype …',
    offer: 'Put up for decision …'
  },
  sidebar: {
    noSession: 'No session',
    openInPane: 'Open in pane'
  },
  remove: {
    title: (name) => `Remove “${name}”?`,
    action: 'Remove'
  },
  devUrl: {
    title: 'Add dev URL',
    name: 'Name',
    address: 'Address',
    save: 'Save and open',
    cancel: 'Cancel',
    reasons: {
      invalid: 'Not an http address',
      'not-loopback': 'Only localhost or 127.0.0.1',
      credentials: 'Without user name and password',
      query: 'Without query and fragment'
    }
  },
  assign: {
    title: 'Assign session',
    none: 'No sessions',
    assign: 'Assign',
    cancel: 'Cancel'
  },
  start: {
    pending: 'Session started. Studio assignment pending.',
    conflict: (name, session) =>
      `Session ${session} started. Studio kept the newer assignment for “${name}”. You can choose a session from the prototype menu in Studio.`,
    retry: 'Retry assignment',
    createName: 'Prototype',
    prompt: (name, source) => `Work on the prototype “${name}” (${source}).`
  },
  notes: {
    heading: (count) => `Feedback (${count})`,
    chat: 'Chat',
    tabs: 'Right sidebar',
    close: 'Close column',
    scope: { label: 'Scope', page: 'This page', prototype: 'Whole prototype', all: 'All prototypes' },
    status: { label: 'Status', active: 'Open and in review', done: 'Done', all: 'All' },
    search: 'Search',
    searchLabel: 'Search comments',
    count: (count) => (count === 1 ? '1 item' : `${count} items`),
    hiddenSelected: (count) => `${count} selected, hidden`,
    selected: (count) => `${count} selected`,
    empty: 'No feedback',
    noMatch: 'No matching feedback',
    choose: (no) => `Select feedback ${no}`,
    review: { open: 'open', 'in-review': 'in review', resolved: 'done' },
    ambiguous: 'ambiguous',
    area: 'Area',
    targets: (count) => (count === 1 ? '1 target' : `${count} targets`),
    anchor: {
      group: {
        attached: 'Target found',
        hidden: 'hidden',
        suggested: 'Suggestion',
        ambiguous: 'ambiguous',
        missing: 'Target missing',
        unsupported: 'Not supported',
        partial: 'partly assigned'
      },
      target: {
        attached: 'found',
        hidden: 'hidden',
        suggested: 'suggestion',
        ambiguous: 'ambiguous',
        missing: 'missing',
        unsupported: 'not supported'
      },
      targets: 'Targets',
      accept: 'Accept',
      acceptLabel: (target) => `Accept suggestion for ${target}`,
      candidates: (target) => `Candidates for ${target}`,
      assign: (candidate) => `Assign ${candidate}`,
      unavailable: 'Page not responding'
    },
    revision: (revision) => `r${revision}`,
    newer: 'Saved by a newer version',
    replaced: 'Changed from outside',
    restoreMine: 'Restore my version',
    saved: 'Saved',
    openInEditor: 'Open in editor',
    actions: (no) => `Actions for feedback ${no}`,
    edit: 'Edit',
    resolve: 'Mark done',
    reopen: 'Reopen',
    delete: 'Delete …',
    remove: { title: (no) => `Delete feedback ${no}?`, action: 'Delete' },
    marker: (no, more) => (more ? `Feedback ${no} and ${more} more` : `Feedback ${no}`),
    editor: {
      fresh: 'New feedback',
      edit: (no) => `Edit feedback ${no}`,
      route: 'Route',
      viewport: 'Viewport',
      target: 'Target',
      targetNamed: (role: string, name: string) => `${role} “${name}”`,
      comment: 'Comment',
      chars: (count) => `${count} / 2,000`,
      save: 'Save',
      cancel: 'Discard',
      discardFailed: 'Draft not discarded. The local change could not be saved.',
      retryDiscard: 'Retry discard',
      areaAt: (width, height, x, y) => `Area ${width} × ${height} at ${x}, ${y}`,
      changed: (revision) => `Changed in the meantime · r${revision}`,
      loadCurrent: 'Load current version',
      saveAsNew: 'Save as new feedback',
      gone: 'Deleted in the meantime',
      restore: 'Restore'
    }
  },
  /** Request and delivery to a terminal session (design-studio/17, Q10, N2, N5). */
  handoff: {
    closing: (count) =>
      count === 1 ? '1 studio request will not be delivered.' : `${count} studio requests will not be delivered.`,
    create: 'Create request …',
    heading: 'Request',
    back: 'Back to the list',
    session: 'Session',
    noSession: 'No session assigned',
    file: 'File',
    instruction: 'Instruction',
    defaultInstruction: (name: string) => `Revise ${name} according to these notes.`,
    items: (count: number) => `Notes (${count})`,
    tooMany: (count: number) => `At most 10 notes per request (${count} selected)`,
    text: 'Text of the file',
    cancel: 'Cancel',
    send: 'Send',
    enqueue: 'Queue',
    resumeAndSend: 'Resume and send',
    hold: 'Hold back',
    discard: 'Discard',
    ended: 'Session ended',
    assigned: 'assigned',
    agentNote: (handoff: string) => `Agent note · ${handoff}`,
    noAgentNote: 'No agent note',
    checked: { tab: 'checked in the check tab', none: 'not checked' },
    result: { change: 'Change', files: 'Files', check: 'Check', open: 'Open' },
    outcome: { interrupted: 'Run interrupted', unknown: 'Result unknown' },
    sentItems: 'Notes in the request',
    sentRevision: (revision: number) => `sent r${revision}`,
    current: (revision: number) => `Current version · r${revision}`,
    way: { tool: 'Result via report_result', file: 'Result via the file' },
    fileReasons: { 'not-studio-started': 'not started from the Studio', unavailable: 'tool not available' },
    refused: (reason: string) => `refused: ${reason}`,
    refusals: {
      'unknown-token': 'unknown token',
      'no-token': 'no token',
      replay: 'token already redeemed',
      'already-bound': 'already connected',
      'not-bound': 'not redeemed',
      expired: 'token expired',
      revoked: 'revoked',
      superseded: 'replaced',
      'wrong-environment': 'other environment',
      'foreign-session': 'other session',
      'outside-environment': 'file outside the environment',
      invalid: 'invalid input',
      gone: 'request file missing',
      busy: 'request file busy',
      failed: 'request file not writable',
      'unknown-tool': 'unknown tool',
      'gateway-unreachable': 'Minimap unreachable',
      'gateway-gone': 'connection to Minimap ended',
      'no-approval': 'no check tab approval',
      'approval-expired': 'approval expired',
      'approval-revoked': 'approval ended',
      'outside-scope': 'needs “Read and test”',
      'no-check-tab': 'no check tab open',
      'no-prototype': 'no prototype of the session',
      'ambiguous-prototype': 'several prototypes, none chosen',
      'no-window': 'no window of the environment open',
      'draft-open': 'draft open in the studio',
      'view-failed': 'view not opened',
      'no-view': 'no view open'
    },
    missingFile: 'File not found',
    state: { waiting: 'Waiting', sent: 'Sent', held: 'Held back', discarded: 'Discarded' },
    reasons: {
      queued: 'A request is already waiting',
      changed: 'Note changed in the meantime',
      gone: 'No longer there',
      other: 'Not created'
    },
    /** The text of the request file and the typed reference. */
    document: handoffDocument
  },
  check: {
    title: 'Approve check tab',
    open: 'Approve check tab …',
    again: 'Approve again …',
    approve: 'Approve',
    cancel: 'Cancel',
    revoke: 'Revoke',
    show: 'Go to check tab',
    newSession: 'New session …',
    facts: {
      session: 'Session',
      prototype: 'Prototype',
      source: 'Source',
      duration: 'Duration',
      durationValue: '15 minutes',
      storage: 'Storage',
      storageValue: 'fresh, no sign-ins'
    },
    scopeLabel: 'Scope',
    scope: { observe: 'Observe only', test: 'Read and test' },
    tab: 'Check tab',
    active: 'active',
    until: (time: string) => `until ${time}`,
    ended: 'Access ended',
    ends: { revoked: 'revoked', expired: 'expired', identity: 'session ended', tab: 'check tab closed' },
    off: 'not available',
    offReasons: {
      'not-studio-started': 'not started from the Studio',
      unavailable: 'tool not available',
      'provider-pending': 'not yet for this provider',
      'no-mcp': 'provider without MCP'
    },
    reasons: {
      'no-check-tab': 'Check tab not open',
      'no-identity': 'Session not connected',
      tab: 'Check tab not opened'
    },
    evidence: {
      heading: 'Evidence from the check tab',
      visible: (name: string) => `“${name}” visible`,
      route: (route: string) => `Route ${route}`,
      capture: 'Capture',
      passed: 'met',
      failed: 'not met',
      viewport: (width: number, height: number) => `${width} × ${height}`
    }
  },
  openInStudio: dialogs.entryMenu.openInStudio,
  failed: 'Studio',
  reasons: {
    changed: 'Changed in the meantime',
    gone: 'Deleted in the meantime',
    exists: 'Already exists',
    'newer-version': 'Saved by a newer version',
    locked: 'Locked',
    'unsupported-session': sessionDialogs.newSession.unsupportedStudio,
    'invalid-source': 'Source rejected',
    other: 'Not saved'
  }
}
