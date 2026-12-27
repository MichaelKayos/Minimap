/**
 * Der Stand des Zugriffs im Clickdummy (agenten-zugriff/04): offene Anfragen, erteilte Zugriffe, Vorab-Freigaben und
 * der Vorschlag statt Wechsel der Ansicht (Spec Q2, Q3, Q8, Q9, Q10). In der App hält ihn das Register im
 * Hauptprozess (Ticket 07); hier ein reaktives Modul, das die Zustände des Panels setzen. Was die App schreiben
 * würde, geht ins Protokoll des Panels (`record`).
 */
import { reactive } from 'vue'

/** Die Stufen über „Aus“ (GLOSSARY: Zugriff); jede schließt die vorige ein. */
export type Level = 'view' | 'see' | 'control'
export const LEVELS: readonly Level[] = ['view', 'see', 'control']
/** Die Frist (Q10), Vorgabe 15 Minuten. */
export type Term = '15m' | '1h' | 'app'
export const TERMS: readonly Term[] = ['15m', '1h', 'app']

/** Ein Minimap-Agent (`agent`) oder ein fremder Client mit benanntem Client-Token (`client`, Q3). */
export interface Caller {
  name: string
  kind: 'agent' | 'client'
  folder: string
  /** Zeit des Verbindens: Der Name ist unbelegt, Ordner und Zeit unterscheiden. */
  connectedAt: number
}

export interface AccessRequest {
  id: number
  caller: Caller
  level: Level
}

export interface Grant {
  id: number
  caller: Caller
  level: Level
  /** Ablauf in ms seit 1970; `undefined`: bis zum Beenden der App. */
  until: number | undefined
}

/** Vorab erteilt je Agent oder Client (Q9); eigene Agenten lesen die Ansicht immer (Q2), darum ohne „Aus“. */
export interface Pregrant {
  name: string
  kind: 'agent' | 'client'
  level: Level | 'off'
}

export interface Suggestion {
  caller: string
  /** Was die Aktion öffnen würde, als Name der Seite. */
  target: string
}

const MINUTE = 60_000

export const access = reactive({
  requests: [] as AccessRequest[],
  grants: [] as Grant[],
  pregrants: [] as Pregrant[],
  suggestion: undefined as Suggestion | undefined,
  /** Rahmen um das Fenster, solange jemand steuert (Option der Spec, Randfall `rahmen`). */
  frame: false
})

let nextId = 1
let record: (what: string, detail: unknown) => void = () => {}

/** Woher das Protokoll kommt; der Rahmen setzt es einmal. */
export function logTo(write: (what: string, detail: unknown) => void): void {
  record = write
}

const termMinutes: Record<Term, number | undefined> = { '15m': 15, '1h': 60, app: undefined }

export function grant(request: AccessRequest, term: Term): void {
  access.requests = access.requests.filter((one) => one.id !== request.id)
  const minutes = termMinutes[term]
  access.grants = [
    { id: nextId++, caller: request.caller, level: request.level, until: minutes && Date.now() + minutes * MINUTE },
    ...access.grants
  ]
  record('access.grant', { caller: request.caller.name, level: request.level, term })
}

export function decline(request: AccessRequest): void {
  access.requests = access.requests.filter((one) => one.id !== request.id)
  record('access.decline', { caller: request.caller.name, level: request.level })
}

export function end(item: Grant): void {
  access.grants = access.grants.filter((one) => one.id !== item.id)
  record('access.revoke', { caller: item.caller.name })
}

export function endAll(): void {
  record('access.revoke', { all: access.grants.length })
  access.grants = []
}

export function setPregrant(name: string, level: Level | 'off'): void {
  const one = access.pregrants.find((item) => item.name === name)
  if (one) one.level = level
  record('settings.set', { key: 'agentAccessPregrants', name, level })
}

/** Die Restzeit in Minuten, aufgerundet; `undefined` bis zum Beenden. */
export const minutesLeft = (item: Grant, now: number): number | undefined =>
  item.until === undefined ? undefined : Math.max(1, Math.ceil((item.until - now) / MINUTE))

/** Höchste Stufe zuerst, bei gleicher die jüngste: so nennt die Statusleiste, wer am meisten darf. */
export const byWeight = (grants: readonly Grant[]): Grant[] =>
  [...grants].sort((a, b) => LEVELS.indexOf(b.level) - LEVELS.indexOf(a.level))

// --- Beispieldaten -----------------------------------------------------------------------------------------------

export interface Scene {
  requests: [name: string, kind: Caller['kind'], level: Level, minutesAgo: number][]
  grants: [name: string, kind: Caller['kind'], level: Level, minutesLeft: number | undefined][]
  suggestion?: Suggestion | undefined
}

/** Randfall `lange-namen`: Clients nennen sich selbst, auch so lang. */
export const longName = (name: string): string => `${name} · feature/agenten-zugriff-mit-sehr-langem-branch-namen`

/** Setzt den Stand für eine Szene; `now` ist die Zeit des Wechsels. */
export function applyScene(scene: Scene, folder: string, long: boolean): void {
  const now = Date.now()
  const caller = (name: string, kind: Caller['kind'], minutesAgo: number): Caller => ({
    name: long && kind === 'client' ? longName(name) : name,
    kind,
    folder,
    connectedAt: now - minutesAgo * MINUTE
  })
  access.requests = scene.requests.map(([name, kind, level, ago]) => ({ id: nextId++, caller: caller(name, kind, ago), level }))
  access.grants = scene.grants.map(([name, kind, level, left]) => ({
    id: nextId++,
    caller: caller(name, kind, 20),
    level,
    until: left === undefined ? undefined : now + left * MINUTE - 30_000
  }))
  access.suggestion = scene.suggestion
}

/** Vorab-Freigaben ab Werk: eigene Agenten mit Ansicht (Q2), Clients aus. */
export function defaultPregrants(long: boolean): Pregrant[] {
  return [
    { name: 'Minimap', kind: 'agent', level: 'view' },
    { name: 'Reviewer', kind: 'agent', level: 'see' },
    { name: 'Codex', kind: 'client', level: 'off' },
    { name: long ? longName('Claude Code (Terminal)') : 'Claude Code (Terminal)', kind: 'client', level: 'off' },
    { name: 'Gemini CLI', kind: 'client', level: 'off' }
  ]
}

/** Zwölf Zugriffe für `#last`: Die Statusleiste nennt einen, „+11“, die Liste rollt. */
export const loadGrants: Scene['grants'] = [
  ['Minimap', 'agent', 'control', 48],
  ['Codex', 'client', 'see', 12],
  ['Claude Code (Terminal)', 'client', 'see', 3],
  ['Reviewer', 'agent', 'see', undefined],
  ['Gemini CLI', 'client', 'view', undefined],
  ['Codex', 'client', 'view', undefined],
  ['Claude Code (Terminal)', 'client', 'view', undefined],
  ['Planer', 'agent', 'see', 9],
  ['Tester', 'agent', 'see', 14],
  ['Cursor', 'client', 'view', undefined],
  ['Aider', 'client', 'view', undefined],
  ['Zed', 'client', 'view', undefined]
]
