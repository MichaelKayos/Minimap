/**
 * Bausteine für Testdaten: je Typ eine Funktion `xxx(fields?)` mit
 * brauchbaren Vorgaben, die der Test nur an der Stelle überschreibt, auf die es
 * ankommt.
 */
import type { Session } from '../../src/shared/session'
import type { Feature, Ticket, WorkflowSnapshot } from '../../src/shared/workflow/model'

export function session(fields: Partial<Session> = {}): Session {
  return { id: 'session-1', cwd: '/umgebung', lastActivity: 0, archived: false, ...fields }
}

export function ticket(fields: Partial<Ticket> = {}): Ticket {
  return {
    path: '.scratch/alpha/issues/01-ticket.md',
    feature: 'alpha',
    number: '01',
    title: 'Ticket',
    description: '',
    type: 'task',
    status: 'ready-for-agent',
    statusText: '',
    stage: '',
    blockedBy: [],
    criteria: [],
    references: [],
    sessions: [],
    archivedFrom: '',
    resolvedFrom: '',
    sunsetFrom: '',
    sections: [],
    comments: '',
    markdown: '',
    hash: '',
    ...fields
  }
}

export function feature(fields: Partial<Feature> = {}): Feature {
  return {
    id: 'alpha',
    path: '.scratch/alpha',
    title: 'Alpha',
    description: '',
    hasSpec: true,
    hasMap: false,
    hasIssues: true,
    sunset: false,
    sunsetReason: '',
    epic: '',
    specHash: '',
    ...fields
  }
}

/** Der Stand des Boards, wie der Store ihn aus dem Hauptprozess bekommt. */
export function snapshot(fields: Partial<WorkflowSnapshot> = {}): WorkflowSnapshot {
  return { root: '.scratch', features: [feature()], tickets: [], unreadable: [], ...fields }
}
