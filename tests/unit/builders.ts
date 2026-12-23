/**
 * Bausteine für Testdaten: je Typ eine Funktion `xxx(fields?)` mit
 * brauchbaren Vorgaben, die der Test nur an der Stelle überschreibt, auf die es
 * ankommt.
 */
import { activate, single, split, type Content } from '../../src/renderer/src/frame/layout'
import type { View } from '../../src/renderer/src/frame/view-history'
import { entryPath } from '../../src/shared/brands'
import { sid, sids } from '../fakes/session-id'
import type { Session } from '../../src/shared/session'
import type { Feature, Ticket, WorkflowSnapshot } from '../../src/shared/workflow/model'

type OpenView = Extract<View, { kind: 'open' }>

/**
 * Eine offene Ansicht (app-rahmen/46): `base` im Feld `p1`, mit `beside` ein
 * zweites Feld `p2` an der Seite `side`, aktiv ohne Angabe das zweite.
 */
export function openView(
  base: Content,
  beside?: { side: 'left' | 'right' | 'top' | 'bottom'; content: Content; active?: 'base' | 'beside' },
  via?: OpenView['via']
): OpenView {
  const layout = beside ? split(single('p1', base), 'p1', beside.side, 'p2', beside.content) : single('p1', base)
  const active = beside?.active === 'base' ? activate(layout, 'p1') : layout
  return { kind: 'open', layout: active, ...(via ? { via } : {}) }
}

/** Felder zum Überschreiben; die IDs als Text, die Marke setzt der Baustein (`sid`). */
type SessionFields = Partial<Omit<Session, 'id' | 'replaces' | 'startedFrom'>> & {
  id?: string
  replaces?: string[] | undefined
  startedFrom?: string | undefined
}

export function session({ id = 'session-1', replaces, startedFrom, ...fields }: SessionFields = {}): Session {
  return {
    id: sid(id),
    cwd: '/umgebung',
    lastActivity: 0,
    archived: false,
    ...fields,
    ...(replaces ? { replaces: sids(...replaces) } : {}),
    ...(startedFrom ? { startedFrom: sid(startedFrom) } : {})
  }
}

/** Felder zum Überschreiben; `path` und `sessions` als Text, die Marken setzt der Baustein. */
type Fields<T extends { path: string; sessions: string[] }> = Partial<Omit<T, 'path' | 'sessions'>> & {
  path?: string
  sessions?: string[]
}

export function ticket({
  path = '.scratch/alpha/issues/01-ticket.md',
  sessions = [],
  ...fields
}: Fields<Ticket> = {}): Ticket {
  return {
    path: entryPath(path),
    sessions: sids(...sessions),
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

export function feature({ path = '.scratch/alpha', sessions = [], ...fields }: Fields<Feature> = {}): Feature {
  return {
    id: 'alpha',
    path: entryPath(path),
    sessions: sids(...sessions),
    title: 'Alpha',
    description: '',
    hasSpec: true,
    hasMap: false,
    hasIssues: true,
    sunset: false,
    sunsetReason: '',
    epic: '',
    specHash: '',
    autopilot: false,
    ...fields
  }
}

/** Der Stand des Boards, wie der Store ihn aus dem Hauptprozess bekommt. */
export function snapshot(fields: Partial<WorkflowSnapshot> = {}): WorkflowSnapshot {
  return { root: '.scratch', features: [feature()], tickets: [], unreadable: [], ...fields }
}
