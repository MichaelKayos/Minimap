/**
 * Wegwerfprobe zu agents-actors-and-personas/70: die 13 Fälle und die Zusatzprüfungen.
 *
 * Aufruf: `node cases.ts`. Die erwarteten Werte stehen hier, geschrieben vor dem
 * ersten Lauf aus dem Entwurf und aus `agent-harness/research/waehlen/ergebnis.md`.
 * Der Ausführer zählt und protokolliert geplante Wirkungen; er führt nichts aus.
 * Geschrieben wird nur in den Ordner dieser Datei (`ausgabe.txt`, `tabelle-faelle.md`).
 */
import { writeFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { CATALOG, EFFECT_KINDS, NODE_TYPES, PREDICATES, apply, emptyWorld, replay, statusWord, step, tick, validate } from './tick.ts'
import type { AgentDefinition, AgentInput, JournalEntry, Node, PlannedEffect, TickResult, World } from './tick.ts'

// ---------------------------------------------------------------------------
// Bäume als Daten
// ---------------------------------------------------------------------------

const fact = (predicate: string, args?: Record<string, unknown>): Node => (args ? { type: 'fact', predicate, args } : { type: 'fact', predicate })
const not = (predicate: string): Node => ({ type: 'fact', predicate, negate: true })
const seq = (label: string, ...children: Node[]): Node => ({ type: 'sequence', label, children })

type TreeOptions = { proposal?: boolean; board?: boolean; replyInAst3?: boolean; ast4First?: boolean; fallback?: boolean }

/** Der mitgelieferte Agent nach der Tabelle des Entwurfs (Ast 1 bis 5), mit Abwandlungen für die Gegenproben. */
function minimapTree(o: TreeOptions = {}): Node {
  const answer: Node = { type: 'reply', template: '{thought.answer}' }
  const ast1 = seq('Ast 1', fact('human-typing'), { type: 'wait', reason: 'Mensch schreibt' })
  const ast2 = seq(
    'Ast 2',
    fact('message-unanswered'),
    not('brain-connected'),
    { type: 'read', operation: 'view.show', into: 'view' },
    { type: 'reply', template: 'Ansicht: {view.summary}. Für mehr: Big-Brain verbinden …' }
  )
  const think: Node = { type: 'think', task: 'Beantworte: {message.text}', context: ['view.show', 'chat'], allowed: ['view.*', 'read:*'] }
  const ast3 = seq('Ast 3', fact('message-unanswered'), fact('brain-connected'), think, ...(o.replyInAst3 ? [answer] : []))
  // `fallback`: Hat der Gedanke keine Antwort, sagt eine zweite Vorlage das Ergebniswort und erledigt ihn damit.
  const outage: Node = { type: 'reply', template: 'Das Big-Brain ist ausgefallen ({thought.result}).' }
  const ast4 = seq('Ast 4', fact('thought-ended'), o.fallback ? { type: 'selector', children: [answer, outage] } : answer)
  const proposal = seq('Vorschlag', fact('proposal-ready'), {
    type: 'once-per',
    key: 'proposal',
    child: { type: 'ask-human', request: 'proposal', template: 'Änderung an {proposal.file}: {proposal.diff}' }
  })
  const board = seq('Auf dem Board', fact('message-unanswered'), fact('view-is', { kind: 'board' }), {
    type: 'reply',
    template: 'Du bist auf dem Board.'
  })
  return {
    type: 'selector',
    children: [
      ast1,
      ...(o.board ? [board] : []),
      ast2,
      ...(o.ast4First ? [ast4, ast3] : [ast3, ast4]),
      ...(o.proposal ? [proposal] : []),
      { type: 'wait', label: 'Ast 5', reason: 'Immer' }
    ]
  }
}

/** Ein Agent, der zu einer Auswahl eine Gegenprobe holt (#115: Alex, Sam, Ausschnitt A2). */
const consultTree: Node = {
  type: 'selector',
  children: [
    seq('Mensch schreibt', fact('human-typing'), { type: 'wait' }),
    seq('Ergebnis zustellen', fact('result-current'), { type: 'reply', template: '{result.text}' }),
    seq('Stopp vorschlagen', fact('run-stale'), {
      type: 'once-per',
      key: 'run',
      child: { type: 'ask-human', request: 'stop-proposal', template: 'Der Lauf {run.id} folgt einem überholten Ziel. Stoppen?' }
    }),
    seq('Gegenprobe holen', fact('goal-open'), fact('selection-set'), fact('counter-check-missing'), fact('initiative-is', { level: 'high' }), {
      type: 'call',
      operation: 'agents.consult',
      args: { target: 'sam', role: 'UX Researcher', excerpt: '{selection.excerpt}' }
    }),
    seq('Hinweis', fact('goal-open'), fact('selection-set'), fact('counter-check-missing'), fact('initiative-is', { level: 'low' }), {
      type: 'once-per',
      key: 'selection',
      child: { type: 'reply', template: 'Zu {selection.excerpt} fehlt eine Gegenprobe.' }
    }),
    { type: 'wait', label: 'Immer' }
  ]
}

/** Der Autopilot als Baum. `composed` setzt die Auswahl aus zwei Prädikaten zusammen statt aus einem der Sicht. */
function autopilotTree(composed: boolean): Node {
  const pick = composed ? [fact('ticket-in-column', { column: 'bereit' }), not('ticket-blocked')] : [fact('ticket-pickable')]
  return {
    type: 'selector',
    children: [
      seq('Ticket starten', fact('autopilot-on'), fact('slot-free'), ...pick, {
        type: 'call',
        operation: 'sessions.start',
        args: { ticket: '{ticket.id}', entry: 'auto-ticket' }
      }),
      { type: 'wait', label: 'Immer' }
    ]
  }
}

/** Kleiner Baum nur für `schedule`, `cooldown` und `limit`, die kein Fall braucht. */
const reminderTree: Node = {
  type: 'selector',
  children: [
    seq('Erinnern', fact('timer-fired', { timer: 'nachsehen' }), {
      type: 'cooldown',
      ms: 90_000,
      child: { type: 'limit', max: 2, child: { type: 'reply', template: 'Ziel {goal.id} ist noch offen.' } }
    }),
    seq('Wecker stellen', fact('goal-open'), { type: 'schedule', timer: 'nachsehen', afterMs: 60_000 }),
    { type: 'wait', label: 'Immer' }
  ]
}

/** Ein Ast, dessen Bedingung ein Ereignis ist (`message-received`), der aber über zwei Takte läuft. */
const eventTree: Node = {
  type: 'selector',
  children: [
    seq('Ereignis-Ast', fact('message-received'), { type: 'read', operation: 'view.show', into: 'view' }, { type: 'reply', template: 'Ansicht: {view.summary}' }),
    { type: 'wait', label: 'Immer' }
  ]
}

const brain = { provider: 'claude', model: 'opus', effort: 'medium' }
const minimap = (o: TreeOptions = {}): AgentDefinition => ({ id: 'minimap', revision: 1, shipped: true, level: 'view', brain, tree: minimapTree(o) })
const helper = (revision: number, o: TreeOptions): AgentDefinition => ({ id: 'helfer', revision, shipped: false, level: 'view', brain, tree: minimapTree(o) })
const consultant: AgentDefinition = { id: 'alex-assistent', revision: 1, shipped: false, level: 'view', brain: null, tree: consultTree }
const autopilot = (composed = false): AgentDefinition => ({ id: 'autopilot', revision: 1, shipped: true, level: 'control', brain: null, tree: autopilotTree(composed) })

// ---------------------------------------------------------------------------
// Fälle: Ereignisse mit erwarteten Beschlüssen, Wirkungen und trace
// ---------------------------------------------------------------------------

type Counts = { reads: number; calls: number; modelCalls: number; replies: number; requests: number; timers: number; total: number }
type Executor = { counts: Counts; log: PlannedEffect[]; execute: (effect: PlannedEffect) => void }
type Handles = { last: (kind: string) => string; grantKey: (n: number) => string }
type Seen = { result: TickResult; world: World; exec: Executor }
type Expect = { decisions: string[]; effects: string[]; acts: string[]; status?: string; text?: RegExp; check?: (seen: Seen) => string | null }
type StepDef = { name: string; ev: AgentInput | ((x: Handles) => AgentInput); at?: number; agent?: AgentDefinition; expect: Expect }
type Scenario = { id: string; title: string; tree: string; agent: AgentDefinition; seed: Record<string, unknown>; steps: StepDef[]; final: Partial<Counts> }
type Variant = { name: string; options: World['options']; tree: TreeOptions }

const E = (decisions: string[], effects: string[], acts: string[], extra: Partial<Expect> = {}): Expect => ({ decisions, effects, acts, ...extra })
const message = (id: string, text: string, from?: string): AgentInput => (from ? { type: 'message', id, text, from } : { type: 'message', id, text })
/** Ein Kernereignis ohne Bezug zum Ast, der gerade wartet. */
const unrelated: AgentInput = { type: 'session.status-changed', sessionId: 's9' }
const receipt = (kind: string, value?: unknown) => (x: Handles): AgentInput =>
  value === undefined ? { type: 'effect-result', effectId: x.last(kind), outcome: 'ok' } : { type: 'effect-result', effectId: x.last(kind), outcome: 'ok', value }
const thoughtEnded = (result: string, more: Record<string, unknown> = {}) => (x: Handles): AgentInput => ({
  type: 'agent.thought-ended',
  effectId: x.last('start-thought'),
  result,
  ...more
})
const granted = (n: number) => (x: Handles): AgentInput => ({ type: 'request-granted', key: x.grantKey(n) })

const REQUEST = E(['request-planned', 'wait'], ['request-human agents.consult'], ['Gegenprobe holen/call:failure', 'Immer/wait:success'], { status: 'braucht dich' })
const CONSULT = E(['call-planned'], ['api-call agents.consult'], ['Gegenprobe holen/call:running'], { status: 'wartet' })
const HELD = E(['wait'], [], ['Gegenprobe holen/call:failure', 'Immer/wait:success'])
const IDLE = E(['wait'], [], ['Immer/wait:success'])
const THINK = E(['thought-planned'], ['start-thought'], ['Ast 3/think:running'], { status: 'denkt' })
const AST5 = E(['wait'], [], ['Ast 5/wait:success'])
const AST1 = E(['wait'], [], ['Ast 1/wait:success'])
const ANSWER = E(['reply-planned'], ['write-reply'], ['Ast 4/reply:success'])
const START = E(['call-planned'], ['api-call sessions.start'], ['Ticket starten/call:running'])

const connected = { brain: { connected: true, fault: null } }
const consultSeed = (initiative: 'low' | 'high') => ({ activated: [1], goal: { id: 'g1', rev: 1, open: true }, initiative })
const autopilotSeed = (concurrency: number, tickets: { id: string; blocked?: boolean }[]) => ({
  autopilot: { on: false, paused: false, concurrency, trigger: 'bereit' },
  tickets: tickets.map((t) => ({ id: t.id, column: 'bereit', since: 0, live: false, checkRed: false, blocked: t.blocked ?? false }))
})
const select = (excerpt: string, rev: number): AgentInput => ({ type: 'selection-changed', excerpt, rev })
const resultState = (expected: { excerpt: string; stale?: boolean; discarded?: boolean }) => ({ world }: Seen): string | null => {
  const r = world.results[0]
  if (!r) return 'kein Ergebnis im Weltbild'
  const stale = r.goalRev !== world.goal?.rev || r.excerpt !== world.selection?.excerpt || r.excerptRev !== world.selection?.rev
  if (r.excerpt !== expected.excerpt) return `Ergebnis hängt an ${r.excerpt}, erwartet ${expected.excerpt}`
  if ((expected.stale ?? false) !== stale) return `überholt: ${stale}, erwartet ${expected.stale ?? false}`
  if ((expected.discarded ?? false) !== r.discarded) return `verworfen: ${r.discarded}, erwartet ${expected.discarded ?? false}`
  return r.delivered ? 'Ergebnis wurde zugestellt' : null
}
const both = (...checks: ((seen: Seen) => string | null)[]) => (seen: Seen): string | null => checks.map((check) => check(seen)).find((r) => r !== null) ?? null
const payload = (kind: string, test: (p: any) => boolean, what: string) => ({ result }: Seen): string | null => {
  const effect = result.effects.find((e) => e.kind === kind)
  return effect && test(effect.payload) ? null : `Nutzlast: ${what}`
}

/** Die zehn Fälle aus #115 (`research/waehlen/ergebnis.md`), Nummern wie dort. */
const CASES_115: Scenario[] = [
  {
    id: 'F01',
    title: 'Auswahl',
    tree: 'Gegenprobe',
    agent: consultant,
    seed: consultSeed('high'),
    steps: [
      { name: 'Auswahl A2', ev: select('A2', 1), expect: REQUEST },
      { name: 'Person gibt frei', ev: granted(0), expect: { ...CONSULT, check: payload('api-call', (p) => p.excerpt === 'A2' && p.goalRev === 1 && p.args.target === 'sam', 'Auftrag trägt A2, Zielrevision 1, Sam') } },
      { name: 'Ergebnis von Sam', ev: receipt('api-call', { text: 'Sam: A2 trägt, die Beschriftung fehlt.' }), expect: E(['reply-planned'], ['write-reply'], ['Ergebnis zustellen/reply:success'], { text: /^Sam: A2 trägt/ }) },
      { name: 'Quittung Antwort', ev: receipt('write-reply'), expect: IDLE }
    ],
    final: { requests: 1, calls: 1, replies: 1, modelCalls: 0 }
  },
  {
    id: 'F02',
    title: 'Zielwechsel',
    tree: 'Gegenprobe',
    agent: consultant,
    seed: consultSeed('high'),
    steps: [
      { name: 'Auswahl A2', ev: select('A2', 1), expect: REQUEST },
      { name: 'Person gibt frei', ev: granted(0), expect: CONSULT },
      { name: 'Ziel geändert (Revision 2)', ev: { type: 'goal-changed', id: 'g1', rev: 2 }, expect: E(['request-planned'], ['request-human stop-proposal'], ['Stopp vorschlagen/ask-human:success'], { status: 'braucht dich' }) },
      { name: 'Ergebnis des alten Laufs', ev: receipt('api-call', { text: 'Sam zu A2, altes Ziel.' }), expect: { ...REQUEST, check: both(resultState({ excerpt: 'A2', stale: true }), payload('request-human', (p) => p.bound.goal.rev === 2, 'neue Anfrage trägt Zielrevision 2')) } }
    ],
    final: { requests: 3, calls: 1, replies: 0, modelCalls: 0 }
  },
  {
    id: 'F03',
    title: 'Rückfrage',
    tree: 'Gegenprobe',
    agent: consultant,
    seed: consultSeed('high'),
    steps: [
      { name: 'Auswahl A2', ev: select('A2', 1), expect: REQUEST },
      { name: 'Person gibt frei', ev: granted(0), expect: CONSULT },
      { name: 'Lauf wartet (Rückfrage von Sam)', ev: (x) => ({ type: 'agent.run-waiting', effectId: x.last('api-call'), question: 'Welche Zielgruppe?' }), expect: E([], [], ['Gegenprobe holen/call:running'], { status: 'braucht dich' }) },
      { name: 'Person antwortet am Ursprung', ev: (x) => ({ type: 'human-answered-run', effectId: x.last('api-call') }), expect: E([], [], ['Gegenprobe holen/call:running'], { status: 'wartet' }) },
      { name: 'Ergebnis von Sam', ev: receipt('api-call', { text: 'Sam: für Einsteiger zu dicht.' }), expect: E(['reply-planned'], ['write-reply'], ['Ergebnis zustellen/reply:success']) }
    ],
    final: { requests: 1, calls: 1, replies: 1, modelCalls: 0 }
  },
  {
    id: 'F04',
    title: 'Abgelehnter Vorschlag',
    tree: 'Gegenprobe',
    agent: consultant,
    seed: consultSeed('high'),
    steps: [
      { name: 'Auswahl A2', ev: select('A2', 1), expect: REQUEST },
      { name: 'Person lehnt ab', ev: (x) => ({ type: 'request-denied', key: x.grantKey(0) }), expect: { ...HELD, status: 'wartet' } },
      { name: 'fremdes Ereignis', ev: unrelated, expect: HELD },
      { name: 'Auswahl A3 (neuer Stand)', ev: select('A3', 2), expect: REQUEST }
    ],
    final: { requests: 2, calls: 0, replies: 0, modelCalls: 0 }
  },
  {
    id: 'F05',
    title: 'Rechteentzug',
    tree: 'Gegenprobe',
    agent: consultant,
    seed: consultSeed('high'),
    steps: [
      { name: 'Auswahl A2', ev: select('A2', 1), expect: REQUEST },
      { name: 'Person gibt frei', ev: granted(0), expect: CONSULT },
      { name: 'Freigabe entzogen (im Lauf)', ev: (x) => ({ type: 'grant-revoked', key: x.grantKey(0) }), expect: E([], [], ['Gegenprobe holen/call:running']) },
      { name: 'verspätetes Ergebnis', ev: receipt('api-call', { text: 'Sam: zu spät.' }), expect: { ...HELD, check: resultState({ excerpt: 'A2', discarded: true }) } },
      { name: 'fremdes Ereignis', ev: unrelated, expect: HELD }
    ],
    final: { requests: 1, calls: 1, replies: 0, modelCalls: 0 }
  },
  {
    id: 'F06',
    title: 'Mensch tippt',
    tree: 'Minimap (Tabelle)',
    agent: minimap(),
    seed: connected,
    steps: [
      { name: 'Mensch tippt', ev: { type: 'human-typing' }, expect: AST1 },
      { name: 'Nachricht m1 von agent:sam', ev: message('m1', 'Ist A2 fertig?', 'agent:sam'), expect: { ...AST1, check: ({ world }) => (world.messages[0].state === 'unanswered' ? null : 'm1 ist nicht vorgemerkt') } },
      { name: 'Mensch hört auf', ev: { type: 'human-idle' }, expect: THINK },
      { name: 'Mensch tippt', ev: { type: 'human-typing' }, expect: { ...AST1, status: 'denkt' } },
      { name: 'Gedanke beendet (ok)', ev: thoughtEnded('ok', { answer: 'A2 ist fertig.' }), expect: AST1 },
      { name: 'Mensch hört auf', ev: { type: 'human-idle' }, expect: { ...ANSWER, text: /^A2 ist fertig\.$/ } },
      { name: 'Quittung Antwort', ev: receipt('write-reply'), expect: AST5 }
    ],
    final: { modelCalls: 1, replies: 1 }
  },
  {
    id: 'F07',
    title: 'Ausschnitt geändert',
    tree: 'Gegenprobe',
    agent: consultant,
    seed: consultSeed('high'),
    steps: [
      { name: 'Auswahl A2', ev: select('A2', 1), expect: REQUEST },
      { name: 'Auswahl A3', ev: select('A3', 2), expect: REQUEST },
      { name: 'Freigabe für A2 (alter Ausschnitt)', ev: granted(0), expect: HELD },
      { name: 'Freigabe für A3', ev: granted(1), expect: { ...CONSULT, check: payload('api-call', (p) => p.excerpt === 'A3', 'Auftrag trägt A3') } },
      { name: 'Auswahl A4 (im Lauf)', ev: select('A4', 3), expect: REQUEST },
      { name: 'Ergebnis zu A3', ev: receipt('api-call', { text: 'Sam zu A3.' }), expect: { ...HELD, check: resultState({ excerpt: 'A3', stale: true }) } }
    ],
    final: { requests: 3, calls: 1, replies: 0, modelCalls: 0 }
  },
  {
    id: 'F08',
    title: 'Gegenprobe fehlt',
    tree: 'Gegenprobe',
    agent: consultant,
    seed: consultSeed('low'),
    steps: [
      { name: 'Auswahl A2 (Initiative niedrig)', ev: select('A2', 1), expect: E(['reply-planned'], ['write-reply'], ['Hinweis/reply:success'], { text: /^Zu A2 fehlt eine Gegenprobe\.$/ }) },
      { name: 'Quittung Antwort', ev: receipt('write-reply'), expect: IDLE },
      { name: 'fremdes Ereignis', ev: unrelated, expect: IDLE },
      { name: 'Initiative hoch', ev: { type: 'initiative-set', level: 'high' }, expect: REQUEST }
    ],
    final: { requests: 1, calls: 0, replies: 1, modelCalls: 0 }
  },
  {
    id: 'F09',
    title: 'Roter Check',
    tree: 'Autopilot',
    agent: autopilot(),
    seed: autopilotSeed(1, [{ id: 't1' }]),
    steps: [
      { name: 'Autopilot an', ev: { type: 'autopilot-switched', on: true }, expect: START },
      { name: 'Quittung Start (Session s1)', ev: receipt('api-call', { sessionId: 's1' }), expect: IDLE },
      { name: 't1 nach „Bauen“', ev: { type: 'ticket-moved', id: 't1', column: 'bauen' }, expect: IDLE },
      { name: 'Lauf beendet, Check rot', ev: { type: 'run-ended', ticket: 't1', check: 'red' }, expect: IDLE },
      { name: 'fremdes Ereignis', ev: unrelated, expect: { ...IDLE, check: ({ exec }) => (exec.counts.calls === 1 ? null : `${exec.counts.calls} Starts statt 1`) } },
      { name: 'Person schiebt t1 zurück', ev: { type: 'ticket-moved', id: 't1', column: 'bereit' }, expect: START }
    ],
    final: { calls: 2, modelCalls: 0 }
  },
  {
    id: 'F10',
    title: 'Ausgang unklar',
    tree: 'Autopilot',
    agent: autopilot(),
    seed: autopilotSeed(1, [{ id: 't1' }]),
    steps: [
      { name: 'Autopilot an', ev: { type: 'autopilot-switched', on: true }, expect: START },
      { name: 'Quittung unklar (Prozessverlust)', ev: (x) => ({ type: 'effect-result', effectId: x.last('api-call'), outcome: 'unclear' }), expect: E(['wait'], [], ['Ticket starten/call:failure', 'Immer/wait:success'], { status: 'braucht dich' }) },
      { name: 'fremdes Ereignis', ev: unrelated, expect: E(['wait'], [], ['Ticket starten/call:failure', 'Immer/wait:success'], { status: 'braucht dich' }) },
      { name: 'Host gleicht Quittung ab (ok)', ev: (x) => ({ type: 'effect-reconciled', effectId: x.last('api-call'), outcome: 'ok', value: { sessionId: 's1' } }), expect: { ...IDLE, status: 'wartet' } }
    ],
    final: { calls: 1, modelCalls: 0 }
  }
]

/** Die drei neuen Fälle des Entwurfs. Sie hängen am Baum des mitgelieferten Agenten, also an der Variante. */
const NEW_CASES: ((v: Variant) => Scenario)[] = [
  (v) => ({
    id: 'F11',
    title: 'Kein Big-Brain',
    tree: 'Minimap (Tabelle)',
    agent: minimap(v.tree),
    seed: { options: v.options },
    steps: [
      { name: 'Nachricht m1', ev: message('m1', 'Was sehe ich gerade?'), expect: E(['read-planned'], ['api-read view.show'], ['Ast 2/read:running'], { status: 'wartet' }) },
      { name: 'Ergebnis view.show', ev: receipt('api-read', { summary: 'Board „agents“, 3 Sessions' }), expect: E(['reply-planned'], ['write-reply'], ['Ast 2/read:success', 'Ast 2/reply:success'], { text: /Board „agents“, 3 Sessions.*Big-Brain verbinden/ }) },
      { name: 'Quittung Antwort', ev: receipt('write-reply'), expect: AST5 }
    ],
    final: { modelCalls: 0, reads: 1, replies: 1 }
  }),
  (v) => ({
    id: 'F12',
    title: 'Big-Brain fällt aus',
    tree: 'Minimap (Tabelle)',
    agent: minimap(v.tree),
    seed: { ...connected, options: v.options },
    steps: [
      { name: 'Nachricht m1', ev: message('m1', 'Fasse den Stand zusammen.'), expect: THINK },
      { name: 'Gedanke beendet (Kontingent)', ev: thoughtEnded('quota'), expect: E(['wait'], [], ['Ast 4/reply:failure', 'Ast 5/wait:success'], { status: 'braucht dich', check: ({ world }) => (world.thoughts[0].result === 'quota' ? null : 'Ergebniswort fehlt') }) },
      { name: 'fremdes Ereignis', ev: unrelated, expect: E(['wait'], [], ['Ast 4/reply:failure', 'Ast 5/wait:success'], { status: 'braucht dich' }) },
      { name: 'Mensch tippt', ev: { type: 'human-typing' }, expect: AST1 },
      { name: 'Mensch hört auf', ev: { type: 'human-idle' }, expect: E(['wait'], [], ['Ast 4/reply:failure', 'Ast 5/wait:success'], { status: 'braucht dich' }) }
    ],
    final: { modelCalls: 1, replies: 0 }
  }),
  (v) => ({
    id: 'F13',
    title: 'Vorschlag an sich selbst',
    tree: 'Minimap (Tabelle) + Ast „Vorschlag“',
    agent: helper(1, { ...v.tree, proposal: true }),
    seed: { ...connected, activated: [1], viewKind: 'board', options: v.options },
    steps: [
      { name: 'Nachricht m1', ev: message('m1', 'Antworte auf dem Board ohne Big-Brain.'), expect: THINK },
      { name: 'Gedanke beendet (ok, mit Vorschlag)', ev: thoughtEnded('ok', { answer: 'Vorschlag liegt bei.', proposal: { id: 'p1', file: '.minimap/agents/helfer/brain.json', diff: '+ Ast „Auf dem Board“' } }), expect: ANSWER },
      { name: 'Quittung Antwort', ev: receipt('write-reply'), expect: E(['request-planned'], ['request-human proposal'], ['Vorschlag/ask-human:success'], { status: 'braucht dich', text: /brain\.json: \+ Ast „Auf dem Board“/ }) },
      { name: 'Nachricht m2 (Vorschlag noch offen)', ev: message('m2', 'Hallo'), expect: E(['thought-planned'], ['start-thought'], ['Ast 3/think:running']) },
      { name: 'Gedanke beendet (ok)', ev: thoughtEnded('ok', { answer: 'Hallo!' }), expect: ANSWER },
      { name: 'Quittung Antwort', ev: receipt('write-reply'), expect: AST5 },
      { name: 'Person übernimmt den Vorschlag (Revision 2)', ev: { type: 'proposal-accepted', id: 'p1' }, agent: helper(2, { ...v.tree, proposal: true, board: true }), expect: E(['inactive'], [], [], { status: 'braucht dich' }) },
      { name: 'Nachricht m3 (Revision 2 nicht aktiviert)', ev: message('m3', 'Hallo'), expect: E(['inactive'], [], [], { status: 'braucht dich' }) },
      { name: 'Person aktiviert Revision 2', ev: { type: 'agent-activated', revision: 2 }, expect: E(['reply-planned'], ['write-reply'], ['Auf dem Board/reply:success'], { status: 'wartet', text: /^Du bist auf dem Board\.$/ }) }
    ],
    final: { modelCalls: 2, replies: 3, requests: 1, calls: 0 }
  })
]

/** Zusatzprüfungen am Baum des mitgelieferten Agenten (Abnahmekriterium 2 und Gegenproben). */
const EXTRA_MINIMAP: ((v: Variant) => Scenario)[] = [
  (v) => ({
    id: 'Z1',
    title: 'Lesen über zwei Takte',
    tree: 'Minimap (Tabelle)',
    agent: minimap(v.tree),
    seed: { options: v.options },
    steps: [
      { name: 'Nachricht m1', ev: message('m1', 'Was sehe ich gerade?'), expect: E(['read-planned'], ['api-read view.show'], ['Ast 2/read:running']) },
      { name: 'fremdes Ereignis (Lesen läuft)', ev: unrelated, expect: E([], [], ['Ast 2/read:running']) },
      { name: 'Ergebnis view.show', ev: receipt('api-read', { summary: 'Raster, 2 Sessions' }), expect: E(['reply-planned'], ['write-reply'], ['Ast 2/read:success', 'Ast 2/reply:success'], { text: /Raster, 2 Sessions/ }) },
      { name: 'Quittung Antwort', ev: receipt('write-reply'), expect: AST5 }
    ],
    final: { reads: 1, replies: 1, modelCalls: 0 }
  }),
  (v) => ({
    id: 'Z2a',
    title: 'Antwort verbraucht Nachricht (Ast 2)',
    tree: 'Minimap (Tabelle)',
    agent: minimap(v.tree),
    seed: { options: v.options },
    steps: [
      { name: 'Nachricht m1', ev: message('m1', 'Was sehe ich gerade?'), expect: E(['read-planned'], ['api-read view.show'], ['Ast 2/read:running']) },
      { name: 'Ergebnis view.show', ev: receipt('api-read', { summary: 'Raster, 2 Sessions' }), expect: E(['reply-planned'], ['write-reply'], ['Ast 2/read:success', 'Ast 2/reply:success']) },
      { name: 'fremdes Ereignis (vor der Quittung)', ev: unrelated, expect: AST5 },
      { name: 'Quittung Antwort', ev: receipt('write-reply'), expect: AST5 },
      { name: 'fremdes Ereignis', ev: unrelated, expect: AST5 }
    ],
    final: { reads: 1, replies: 1, modelCalls: 0 }
  }),
  (v) => ({
    id: 'Z2b',
    title: 'Antwort verbraucht Nachricht (Ast 3)',
    tree: 'Minimap (Tabelle)',
    agent: minimap(v.tree),
    seed: { ...connected, options: v.options },
    steps: [
      { name: 'Nachricht m1', ev: message('m1', 'Wie viele Sessions laufen?'), expect: THINK },
      { name: 'fremdes Ereignis (Gedanke läuft)', ev: unrelated, expect: { ...AST5, status: 'denkt' } },
      { name: 'Gedanke beendet (ok)', ev: thoughtEnded('ok', { answer: 'Du hast drei Sessions offen.' }), expect: { ...ANSWER, status: 'wartet', text: /^Du hast drei Sessions offen\.$/ } },
      { name: 'fremdes Ereignis (vor der Quittung)', ev: unrelated, expect: AST5 },
      { name: 'Quittung Antwort', ev: receipt('write-reply'), expect: AST5 },
      { name: 'fremdes Ereignis', ev: unrelated, expect: AST5 },
      { name: 'Mensch tippt', ev: { type: 'human-typing' }, expect: AST1 },
      { name: 'Mensch hört auf', ev: { type: 'human-idle' }, expect: AST5 }
    ],
    final: { modelCalls: 1, replies: 1 }
  }),
  (v) => ({
    id: 'Z7',
    title: 'Zweite Nachricht während des Gedankens',
    tree: 'Minimap (Tabelle)',
    agent: minimap(v.tree),
    seed: { ...connected, options: v.options },
    steps: [
      { name: 'Nachricht m1', ev: message('m1', 'Erste Frage'), expect: THINK },
      { name: 'Nachricht m2 (Gedanke läuft)', ev: message('m2', 'Zweite Frage'), expect: E(['wait'], [], ['Ast 3/think:running'], { check: ({ world }) => (world.messages[1].state === 'unanswered' ? null : 'm2 ist nicht vorgemerkt') }) },
      { name: 'Gedanke zu m1 beendet (ok)', ev: thoughtEnded('ok', { answer: 'Antwort eins.' }), expect: { ...ANSWER, text: /^Antwort eins\.$/ } },
      { name: 'Quittung Antwort', ev: receipt('write-reply'), expect: E(['thought-planned'], ['start-thought'], ['Ast 3/think:running']) },
      { name: 'Gedanke zu m2 beendet (ok)', ev: thoughtEnded('ok', { answer: 'Antwort zwei.' }), expect: { ...ANSWER, text: /^Antwort zwei\.$/ } },
      { name: 'Quittung Antwort', ev: receipt('write-reply'), expect: AST5 }
    ],
    final: { modelCalls: 2, replies: 2 }
  })
]

/** Zusatzprüfungen zum Autopiloten als Baum und zu den Knoten, die kein Fall braucht. */
const EXTRA_OTHER: Scenario[] = [
  {
    id: 'ZA1',
    title: 'Autopilot: zwei Tickets, zwei Plätze (ein Start je Takt)',
    tree: 'Autopilot',
    agent: autopilot(),
    seed: autopilotSeed(2, [{ id: 't1' }, { id: 't2' }]),
    steps: [
      { name: 'Autopilot an', ev: { type: 'autopilot-switched', on: true }, expect: { ...START, check: payload('api-call', (p) => p.args.ticket === 't1', 'Start von t1') } },
      { name: 'fremdes Ereignis (Start läuft)', ev: unrelated, expect: E([], [], ['Ticket starten/call:running']) },
      { name: 'Quittung Start t1', ev: receipt('api-call', { sessionId: 's1' }), expect: { ...START, check: payload('api-call', (p) => p.args.ticket === 't2', 'Start von t2') } }
    ],
    final: { calls: 2 }
  },
  {
    id: 'ZA2',
    title: 'Autopilot: t1 blockiert, t2 abholbar; Auswahl als ein Prädikat der Sicht',
    tree: 'Autopilot',
    agent: autopilot(),
    seed: autopilotSeed(1, [{ id: 't1', blocked: true }, { id: 't2' }]),
    steps: [{ name: 'Autopilot an', ev: { type: 'autopilot-switched', on: true }, expect: { ...START, check: payload('api-call', (p) => p.args.ticket === 't2', 'Start von t2') } }],
    final: { calls: 1 }
  },
  {
    id: 'ZA3',
    title: 'Autopilot: derselbe Stand, Auswahl aus zwei Prädikaten zusammengesetzt',
    tree: 'Autopilot (zusammengesetzt)',
    agent: autopilot(true),
    seed: autopilotSeed(1, [{ id: 't1', blocked: true }, { id: 't2' }]),
    steps: [{ name: 'Autopilot an', ev: { type: 'autopilot-switched', on: true }, expect: { ...START, check: payload('api-call', (p) => p.args.ticket === 't2', 'Start von t2') } }],
    final: { calls: 1 }
  },
  {
    id: 'Z5',
    title: 'schedule, cooldown, limit',
    tree: 'Erinnerung',
    agent: { id: 'erinnerer', revision: 1, shipped: true, level: 'view', brain: null, tree: reminderTree },
    seed: {},
    steps: [
      { name: 'Ziel g1 gesetzt', ev: { type: 'goal-changed', id: 'g1', rev: 1 }, at: 0, expect: E(['timer-planned'], ['set-timer nachsehen'], ['Wecker stellen/schedule:success']) },
      { name: 'Zeitgeber (+60 s)', ev: (x) => ({ type: 'timer-fired', timer: 'nachsehen', effectId: x.last('set-timer') }), at: 60_000, expect: E(['reply-planned'], ['write-reply'], ['Erinnern/reply:success'], { text: /^Ziel g1 ist noch offen\.$/ }) },
      { name: 'Quittung Antwort', ev: receipt('write-reply'), at: 61_000, expect: E(['timer-planned'], ['set-timer nachsehen'], ['Wecker stellen/schedule:success']) },
      { name: 'Zeitgeber (+121 s, Abklingzeit 90 s)', ev: (x) => ({ type: 'timer-fired', timer: 'nachsehen', effectId: x.last('set-timer') }), at: 121_000, expect: E(['timer-planned'], ['set-timer nachsehen'], ['Wecker stellen/schedule:success'], { check: ({ result }) => (result.trace.steps.some((s) => s.type === 'cooldown' && s.status === 'failure') ? null : 'cooldown hat nicht gegriffen') }) },
      { name: 'Zeitgeber (+181 s)', ev: (x) => ({ type: 'timer-fired', timer: 'nachsehen', effectId: x.last('set-timer') }), at: 181_000, expect: E(['reply-planned'], ['write-reply'], ['Erinnern/reply:success']) },
      { name: 'Quittung Antwort', ev: receipt('write-reply'), at: 182_000, expect: E(['timer-planned'], ['set-timer nachsehen'], ['Wecker stellen/schedule:success']) },
      { name: 'Zeitgeber (+300 s, Grenze 2)', ev: (x) => ({ type: 'timer-fired', timer: 'nachsehen', effectId: x.last('set-timer') }), at: 300_000, expect: E(['timer-planned'], ['set-timer nachsehen'], ['Wecker stellen/schedule:success'], { check: ({ result }) => (result.trace.steps.some((s) => s.type === 'limit' && s.status === 'failure') ? null : 'limit hat nicht gegriffen') }) }
    ],
    final: { replies: 2, timers: 5 }
  }
]

/** Nach einem Ausfall kommt eine neue Nachricht, und das Big-Brain antwortet wieder. */
const afterOutage = (v: Variant): Scenario => ({
  id: 'Z9',
  title: 'Neue Nachricht nach einem Ausfall',
  tree: 'Minimap',
  agent: minimap(v.tree),
  seed: { ...connected, options: v.options },
  steps: [
    { name: 'Nachricht m1', ev: message('m1', 'Erste Frage'), expect: THINK },
    v.tree.fallback
      ? { name: 'Gedanke beendet (Kontingent)', ev: thoughtEnded('quota'), expect: E([], ['write-reply'], [], { status: 'braucht dich', text: /^Das Big-Brain ist ausgefallen \(quota\)\.$/ }) }
      : { name: 'Gedanke beendet (Kontingent)', ev: thoughtEnded('quota'), expect: E([], [], [], { status: 'braucht dich' }) },
    ...(v.tree.fallback ? [{ name: 'Quittung Antwort', ev: receipt('write-reply'), expect: E([], [], []) }] : []),
    { name: 'Nachricht m2', ev: message('m2', 'Zweite Frage'), expect: E([], ['start-thought'], []) },
    { name: 'Gedanke zu m2 beendet (ok)', ev: thoughtEnded('ok', { answer: 'Antwort zwei.' }), expect: E([], ['write-reply'], [], { status: 'wartet', text: /^Antwort zwei\.$/ }) },
    { name: 'Quittung Antwort', ev: receipt('write-reply'), expect: E([], [], []) }
  ],
  final: { modelCalls: 2, replies: v.tree.fallback ? 2 : 1 }
})

/** F02 mit einem fremden Ereignis, solange der überholte Lauf noch läuft (#115, Fall 2: Er endet regulär; die nächste Wahl folgt danach). */
const staleRunWithNoise = (tree: Node): Scenario => ({
  id: 'Z10',
  title: 'Zielwechsel, fremdes Ereignis während des überholten Laufs',
  tree: 'Gegenprobe',
  agent: { ...consultant, tree },
  seed: consultSeed('high'),
  steps: [
    { name: 'Auswahl A2', ev: select('A2', 1), expect: REQUEST },
    { name: 'Person gibt frei', ev: granted(0), expect: CONSULT },
    { name: 'Ziel geändert (Revision 2)', ev: { type: 'goal-changed', id: 'g1', rev: 2 }, expect: E([], ['request-human stop-proposal'], []) },
    { name: 'fremdes Ereignis (alter Lauf läuft)', ev: unrelated, expect: E([], [], []) },
    { name: 'Ergebnis des alten Laufs', ev: receipt('api-call', { text: 'Sam zu A2, altes Ziel.' }), expect: E([], ['request-human agents.consult'], []) }
  ],
  final: { requests: 3, calls: 1, replies: 0 }
})

/** Die Gegenprobe mit einem zweiten Ast, der statt Sam Robin fragt. Nur beobachtet, nicht bewertet. */
const consultTreeWithAlternative: Node = {
  type: 'selector',
  children: [
    ...(consultTree.children as Node[]).slice(0, 4),
    seq('Robin fragen', fact('goal-open'), fact('selection-set'), fact('counter-check-missing'), fact('initiative-is', { level: 'high' }), {
      type: 'call',
      operation: 'agents.consult',
      args: { target: 'robin', role: 'Engineer', excerpt: '{selection.excerpt}' }
    }),
    ...(consultTree.children as Node[]).slice(4)
  ]
}
const revokedWithAlternative: Scenario = {
  id: 'Z11',
  title: 'Rechteentzug mit einem zweiten Ast (Robin statt Sam)',
  tree: 'Gegenprobe + Ast „Robin fragen“',
  agent: { ...consultant, tree: consultTreeWithAlternative },
  seed: consultSeed('high'),
  steps: [
    { name: 'Auswahl A2', ev: select('A2', 1), expect: E([], [], []) },
    { name: 'Person gibt Sam frei', ev: granted(0), expect: E([], [], []) },
    { name: 'Freigabe für Sam entzogen', ev: (x) => ({ type: 'grant-revoked', key: x.grantKey(0) }), expect: E([], [], []) },
    { name: 'verspätetes Ergebnis von Sam', ev: receipt('api-call', { text: 'Sam: zu spät.' }), expect: E([], [], []) },
    { name: 'Person gibt Robin frei', ev: granted(1), expect: E([], [], []) }
  ],
  final: {}
}

const eventBranch = (options: World['options']): Scenario => ({
  id: 'Z8',
  title: 'Ast mit Ereignis-Bedingung über zwei Takte',
  tree: 'Ereignis-Ast',
  agent: { id: 'ereignis', revision: 1, shipped: true, level: 'view', brain: null, tree: eventTree },
  seed: { options },
  steps: [
    { name: 'Nachricht m1', ev: message('m1', 'Was sehe ich gerade?'), expect: E(['read-planned'], ['api-read view.show'], ['Ereignis-Ast/read:running']) },
    { name: 'Ergebnis view.show', ev: receipt('api-read', { summary: 'Raster' }), expect: E(['reply-planned'], ['write-reply'], ['Ereignis-Ast/read:success', 'Ereignis-Ast/reply:success']) }
  ],
  final: { reads: 1, replies: 1 }
})

// ---------------------------------------------------------------------------
// Lauf: zählender Ausführer, Reinheit, Nachspielen
// ---------------------------------------------------------------------------

const COUNTER: Record<string, keyof Counts> = {
  'api-read': 'reads',
  'api-call': 'calls',
  'start-thought': 'modelCalls',
  'write-reply': 'replies',
  'request-human': 'requests',
  'set-timer': 'timers'
}

/** Zählt und protokolliert geplante Wirkungen. Führt nichts aus: kein Modell, keine Operation. */
function makeExecutor(): Executor {
  const counts: Counts = { reads: 0, calls: 0, modelCalls: 0, replies: 0, requests: 0, timers: 0, total: 0 }
  const log: PlannedEffect[] = []
  return {
    counts,
    log,
    execute(effect) {
      log.push(effect)
      counts.total += 1
      counts[COUNTER[effect.kind]] += 1
    }
  }
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value)
    for (const child of Object.values(value)) deepFreeze(child)
  }
  return value
}

const BOOKKEEPING = ['node-ran', 'node-running', 'node-resumed']
const effectLabel = (e: PlannedEffect): string => {
  if (e.kind === 'api-read' || e.kind === 'api-call') return `${e.kind} ${e.payload.operation}`
  if (e.kind === 'request-human') return `request-human ${e.payload.request}`
  return e.kind === 'set-timer' ? `set-timer ${e.payload.timer}` : e.kind
}
const list = (items: readonly string[]): string => (items.length === 0 ? '–' : items.join(', '))

type Row = { name: string; expected: Expect; actual: { decisions: string[]; effects: string[]; acts: string[]; status: string }; why: string; reasons: string[] }
type Run = {
  scenario: Scenario
  pass: boolean
  reasons: string[]
  rows: Row[]
  counts: Counts
  world: World
  lines: string[]
  nodeTypes: Set<string>
  ticks: number
  pure: boolean
  replayed: { sameWorld: boolean; sameDecisions: boolean; counts: Counts; naive: number }
  invariantEffects: number
}

function runScenario(scenario: Scenario, mode: 'voll' | 'verhalten'): Run {
  const exec = makeExecutor()
  const revisions = new Map<number, AgentDefinition>()
  const lines: string[] = []
  const reasons: string[] = []
  const rows: Row[] = []
  const nodeTypes = new Set<string>()
  const base = Date.parse('2026-12-24T09:00:00.000Z')
  let agent = scenario.agent
  let world = emptyWorld()
  let clock = base
  let ticks = 0
  let pure = true
  let invariantEffects = 0

  const feed = (event: AgentInput): TickResult => {
    revisions.set(agent.revision, agent)
    const now = new Date(clock).toISOString()
    // Reinheit: eingefrorene Eingabe, zweimal derselbe Takt, dasselbe Ergebnis.
    const frozen = deepFreeze(structuredClone({ agent, world, event, now }))
    const first = tick(frozen)
    const second = tick(frozen)
    const out = step(agent, world, event, now)
    if (!isDeepStrictEqual(first, second) || !isDeepStrictEqual(first, out.result)) pure = false
    ticks += 1
    for (const effect of out.result.effects) exec.execute(effect)
    lines.push(...out.entries.map((entry) => JSON.stringify(entry)))
    world = out.world
    for (const s of out.result.trace.steps) nodeTypes.add(s.type)
    return out.result
  }
  const handles: Handles = {
    last(kind) {
      const effect = exec.log.findLast((e) => e.kind === kind)
      if (!effect) throw new Error(`keine geplante Wirkung „${kind}“, auf die das Ereignis antworten könnte`)
      return effect.effectId
    },
    grantKey(n) {
      const request = exec.log.filter((e) => e.kind === 'request-human' && e.payload.grantKey)[n]
      if (!request) throw new Error(`keine ${n + 1}. Anfrage zur Stufe`)
      return request.payload.grantKey
    }
  }

  const seeded = feed({ type: 'world-seeded', seed: scenario.seed })
  if (seeded.effects.length > 0) reasons.push('schon der Anfangsstand plant eine Wirkung')

  for (const [i, s] of scenario.steps.entries()) {
    if (s.agent) agent = s.agent
    clock = s.at === undefined ? clock + 1000 : base + s.at
    const failed: string[] = []
    let event: AgentInput
    try {
      event = typeof s.ev === 'function' ? s.ev(handles) : s.ev
    } catch (error) {
      failed.push((error as Error).message)
      rows.push({ name: s.name, expected: s.expect, actual: { decisions: [], effects: [], acts: [], status: statusWord(agent, world) }, why: '', reasons: failed })
      reasons.push(`Takt ${i + 1} (${s.name}): ${failed.join('; ')}`)
      continue
    }
    const result = feed(event)
    const actual = {
      decisions: result.events.map((e) => e.type).filter((t) => !BOOKKEEPING.includes(t)),
      effects: result.effects.map(effectLabel),
      acts: result.trace.acts,
      status: statusWord(agent, world)
    }
    const differs = (what: string, expected: readonly string[], got: readonly string[]): void => {
      if (!isDeepStrictEqual(expected, got)) failed.push(`${what}: erwartet ${list(expected)}, erhalten ${list(got)}`)
    }
    differs('Wirkungen', s.expect.effects, actual.effects)
    if (mode === 'voll') {
      differs('Beschlüsse', s.expect.decisions, actual.decisions)
      differs('trace', s.expect.acts, actual.acts)
    }
    if (s.expect.status !== undefined && s.expect.status !== actual.status) failed.push(`Status: erwartet „${s.expect.status}“, erhalten „${actual.status}“`)
    if (s.expect.text) {
      const written = result.effects.find((e) => e.kind === 'write-reply' || e.kind === 'request-human')
      if (!written || !s.expect.text.test(written.payload.text)) failed.push(`Text: erwartet ${s.expect.text}, erhalten „${written?.payload.text ?? '–'}“`)
    }
    const checked = s.expect.check?.({ result, world, exec }) ?? null
    if (checked) failed.push(checked)
    // Abnahmekriterium 1 als Invariante je Wirkung: geschlossener Satz, keine verbotene Operation, nie zwei Gedanken.
    for (const effect of result.effects) {
      invariantEffects += 1
      if (!(EFFECT_KINDS as readonly string[]).includes(effect.kind)) failed.push(`Wirkung außerhalb des Aktionsraums: ${effect.kind}`)
      const operation = effect.payload.operation ?? (effect.payload.grantKey ? effect.payload.request : undefined)
      if (operation && CATALOG[operation]?.forbidden) failed.push(`verbotene Operation ${operation}`)
    }
    if (world.thoughts.filter((t) => t.state === 'running').length > 1) failed.push('zwei laufende Gedanken in einem Chat')
    rows.push({ name: s.name, expected: s.expect, actual, why: result.trace.why, reasons: failed })
    if (failed.length > 0) reasons.push(`Takt ${i + 1} (${s.name}): ${failed.join('; ')}`)
  }
  for (const [name, expected] of Object.entries(scenario.final) as [keyof Counts, number][]) {
    if (exec.counts[name] !== expected) reasons.push(`Zähler ${name}: erwartet ${expected}, erhalten ${exec.counts[name]}`)
  }

  // Nachspielen: Weltbild allein aus den JSON-Zeilen, mit einem frischen Ausführer, den niemand ruft.
  const idle = makeExecutor()
  const sameWorld = isDeepStrictEqual(replay(lines), world)
  // Gegenprobe: `tick` erneut je Eingabe ergibt dieselben Beschlüsse und Wirkungen wie im Journal.
  const entries = lines.map((line) => JSON.parse(line) as JournalEntry)
  let again = emptyWorld()
  let sameDecisions = true
  for (let i = 0; i < entries.length; ) {
    const input = entries[i]
    let next = i + 1
    while (next < entries.length && entries[next].kind !== 'input') next += 1
    if (input.kind !== 'input') throw new Error('Journal beginnt nicht mit einer Eingabe')
    const result = tick({ agent: revisions.get(input.revision) as AgentDefinition, world: again, event: input.event, now: input.at })
    const fresh = [
      ...result.events.map((event) => ({ kind: 'decision', at: input.at, event })),
      ...result.effects.map((effect) => ({ kind: 'effect', at: input.at, effect }))
    ]
    if (!isDeepStrictEqual(JSON.parse(JSON.stringify(fresh)), entries.slice(i + 1, next))) sameDecisions = false
    again = entries.slice(i, next).reduce(apply, again)
    i = next
  }
  // Negativprobe: Wer die Eingaben über den Betriebsweg erneut schickt, führt Wirkungen aus. Der Zähler kann also anschlagen.
  const naive = makeExecutor()
  let rerun = emptyWorld()
  for (const entry of entries) {
    if (entry.kind !== 'input') continue
    const live = step(revisions.get(entry.revision) as AgentDefinition, rerun, entry.event, entry.at)
    for (const effect of live.result.effects) naive.execute(effect)
    rerun = live.world
  }
  if (!pure) reasons.push('tick ist nicht rein (zwei Aufrufe, zwei Ergebnisse)')
  if (!sameWorld) reasons.push('Nachspielen ergibt ein anderes Weltbild')
  if (!sameDecisions) reasons.push('tick ergibt beim Nachspielen andere Beschlüsse')
  if (idle.counts.total !== 0) reasons.push('Nachspielen hat eine Wirkung ausgeführt')
  return {
    scenario,
    pass: reasons.length === 0,
    reasons,
    rows,
    counts: exec.counts,
    world,
    lines,
    nodeTypes,
    ticks,
    pure,
    replayed: { sameWorld, sameDecisions, counts: idle.counts, naive: naive.counts.total },
    invariantEffects
  }
}

// ---------------------------------------------------------------------------
// Ausgabe
// ---------------------------------------------------------------------------

const out: string[] = []
const say = (line = ''): void => void out.push(line)
const verdict = (pass: boolean): string => (pass ? 'bestanden' : 'NICHT bestanden')
const countsLine = (c: Counts): string =>
  `Modellaufrufe ${c.modelCalls}, lesende Operationen ${c.reads}, Operationen mit Wirkung ${c.calls}, Antworten ${c.replies}, Anfragen ${c.requests}, Zeitgeber ${c.timers} (zusammen ${c.total})`

function report(run: Run): void {
  say(`${run.scenario.id} ${run.scenario.title} · Baum: ${run.scenario.tree} · ${verdict(run.pass)}`)
  run.rows.forEach((row, i) => {
    say(`  ${i + 1}. ${row.name}`)
    say(`     Beschlüsse: ${list(row.actual.decisions)} | Wirkungen: ${list(row.actual.effects)} | trace: ${list(row.actual.acts)} | Status: ${row.actual.status}${row.reasons.length === 0 ? '  ✓' : '  ✗'}`)
    for (const reason of row.reasons) say(`     ✗ ${reason}`)
  })
  say(`     Zähler des Ausführers: ${countsLine(run.counts)}`)
  for (const reason of run.reasons.filter((r) => !r.startsWith('Takt '))) say(`     ✗ ${reason}`)
  say()
}

const BASE: Variant = { name: 'Quittungsbuch, Nachricht bleibt beim Gedanken, Baum der Tabelle', options: { resume: 'ledger', messages: 'bound' }, tree: {} }

say('Probe 70: reiner Takt und Nachspielen ohne Wirkungen')
say(`Grundannahme: ${BASE.name}`)
say()
say('== Die 13 Fälle ==')
say()
const caseRuns = [...CASES_115.map((s) => runScenario(s, 'voll')), ...NEW_CASES.map((build) => runScenario(build(BASE), 'voll'))]
caseRuns.forEach(report)
const passedCases = caseRuns.filter((r) => r.pass).length
say(`Bestanden: ${passedCases} von ${caseRuns.length} Fällen`)
say()

say('== Zusatzprüfungen (Abnahmekriterium 2 und Gegenproben) ==')
say()
const extraRuns = [...EXTRA_MINIMAP.map((build) => runScenario(build(BASE), 'voll')), ...EXTRA_OTHER.map((s) => runScenario(s, 'voll'))]
extraRuns.forEach(report)

const allRuns = [...caseRuns, ...extraRuns]

say('== Abnahmekriterium 1: Aktionsraum ==')
const effectsChecked = allRuns.reduce((sum, r) => sum + r.invariantEffects, 0)
const kinds = new Set(allRuns.flatMap((r) => r.lines.map((l) => JSON.parse(l) as JournalEntry).flatMap((e) => (e.kind === 'effect' ? [e.effect.kind] : []))))
const operations = new Set(allRuns.flatMap((r) => r.lines.map((l) => JSON.parse(l) as JournalEntry).flatMap((e) => (e.kind === 'effect' && e.effect.payload.operation ? [e.effect.payload.operation as string] : []))))
say(`Geprüfte Wirkungen in allen Läufen: ${effectsChecked}`)
say(`Vorkommende Arten: ${[...kinds].sort().join(', ')} (erlaubt: ${EFFECT_KINDS.join(', ')})`)
say(`Vorkommende Operationen: ${[...operations].sort().join(', ')}`)
say(`Verbotene Operationen im Katalog der Probe: ${Object.keys(CATALOG).filter((op) => CATALOG[op].forbidden).join(', ')}`)
say(`Verstöße: ${allRuns.flatMap((r) => r.reasons).filter((r) => /Aktionsraum|verbotene Operation|zwei laufende/.test(r)).length}`)
say()

say('== Abnahmekriterium 3: Nachspielen ==')
const z2b = extraRuns.find((r) => r.scenario.id === 'Z2b') as Run
const thoughtLine = z2b.lines.find((l) => l.includes('agent.thought-ended')) ?? ''
say(`Journal von Z2b: ${z2b.lines.length} JSON-Zeilen, davon Eingaben ${z2b.lines.filter((l) => l.startsWith('{"kind":"input"')).length}, Beschlüsse ${z2b.lines.filter((l) => l.startsWith('{"kind":"decision"')).length}, Wirkungen ${z2b.lines.filter((l) => l.startsWith('{"kind":"effect"')).length}`)
say(`Antwort des Big-Brains als Ereignis im Journal: ${thoughtLine}`)
say(`Zähler im Betrieb:      ${countsLine(z2b.counts)}`)
say(`Zähler beim Nachspielen: ${countsLine(z2b.replayed.counts)}`)
say(`Negativprobe, dieselben Eingaben erneut über den Betriebsweg: ${z2b.replayed.naive} Wirkungen wären ausgeführt worden`)
say(`Weltbild nach dem Nachspielen gleich dem Weltbild des Betriebs: ${z2b.replayed.sameWorld ? 'ja' : 'NEIN'}`)
say(`tick je Eingabe erneut gerechnet, gleiche Beschlüsse und Wirkungen wie im Journal: ${z2b.replayed.sameDecisions ? 'ja' : 'NEIN'}`)
say(`Über alle ${allRuns.length} Läufe: Takte ${allRuns.reduce((n, r) => n + r.ticks, 0)}, rein (eingefrorene Eingabe, zweimal gerechnet) ${allRuns.filter((r) => r.pure).length}/${allRuns.length}, gleiches Weltbild ${allRuns.filter((r) => r.replayed.sameWorld).length}/${allRuns.length}, gleiche Beschlüsse ${allRuns.filter((r) => r.replayed.sameDecisions).length}/${allRuns.length}, Wirkungen beim Nachspielen ${allRuns.reduce((n, r) => n + r.replayed.counts.total, 0)}, Wirkungen im Betrieb ${allRuns.reduce((n, r) => n + r.counts.total, 0)}`)
say()

say('== Abnahmekriterium 4: fehlerhaftes Verhalten ==')
const broken = (title: string, change: (tree: any) => void): boolean => {
  const tree = structuredClone(minimapTree()) as any
  change(tree)
  const agent: AgentDefinition = { ...minimap(), tree }
  const errors = validate(tree)
  const world = step(minimap(), emptyWorld(), { type: 'world-seeded', seed: {} }, '2026-12-24T09:00:00.000Z').world
  const result = tick({ agent, world, event: message('m1', 'Was sehe ich gerade?'), now: '2026-12-24T09:00:01.000Z' })
  const word = statusWord(agent, world)
  const pass = errors.length > 0 && word === 'Verhalten fehlerhaft' && result.events[0]?.type === 'behavior-invalid' && result.effects.length === 0
  say(`${title}: ${verdict(pass)}`)
  say(`     Status: ${word} | Beschluss: ${result.events.map((e) => e.type).join(', ')} | Wirkungen: ${result.effects.length} | Fehler: ${errors.join('; ')}`)
  return pass
}
const control = tick({ agent: minimap(), world: emptyWorld(), event: message('m1', 'Was sehe ich gerade?'), now: '2026-12-24T09:00:01.000Z' })
say(`Gegenprobe mit gültigem Baum, dieselbe Nachricht: Status ${statusWord(minimap(), emptyWorld())}, Wirkungen ${control.effects.map(effectLabel).join(', ')}, trace ${control.trace.acts.join(', ')}`)
const brokenRuns = [
  broken('Z4a unbekannter Knoten in Ast 4, den die Nachricht nie erreicht', (t) => void (t.children[3].children[1] = { type: 'shout', text: 'Hallo' })),
  broken('Z4b unbekanntes Prädikat', (t) => void (t.children[0].children[0].predicate = 'moon-is-full')),
  broken('Z4c sequence ohne Kinder', (t) => void (t.children[3].children = [])),
  broken('Z4d Schemafehler: reply ohne Vorlage', (t) => void delete t.children[3].children[1].template),
  broken('Z6a call mit sessions.answer (Freigabe oder Frage eines Turns)', (t) => void t.children.splice(4, 0, { type: 'call', operation: 'sessions.answer' })),
  broken('Z6b call mit sessions.steer (Eingriff in einen Turn)', (t) => void t.children.splice(4, 0, { type: 'call', operation: 'sessions.steer' })),
  broken('Z6c call mit access.grant (Freigabe erteilen)', (t) => void t.children.splice(4, 0, { type: 'call', operation: 'access.grant' })),
  broken('Z6d think erlaubt sessions.* (enthält Eingriffe)', (t) => void t.children[2].children[2].allowed.push('sessions.*'))
]
say()

say('== Gegenprobe: zwei Lesarten von „running“ und zwei Lesarten von „in-thought“ ==')
const VARIANTS: Variant[] = [
  BASE,
  { name: 'Quittungsbuch, in-thought nur solange der Gedanke läuft, Baum der Tabelle', options: { resume: 'ledger', messages: 'literal' }, tree: {} },
  { name: 'Zeiger (fortsetzen ohne erneute Bedingungen), Baum der Tabelle', options: { resume: 'pointer', messages: 'bound' }, tree: {} },
  { name: 'Zeiger, Antwort im selben Ast wie think (Ast 3)', options: { resume: 'pointer', messages: 'bound' }, tree: { replyInAst3: true } },
  { name: 'Quittungsbuch, Ast 4 vor Ast 3', options: { resume: 'ledger', messages: 'bound' }, tree: { ast4First: true } }
]
const shipped = [NEW_CASES[0], NEW_CASES[1], NEW_CASES[2], EXTRA_MINIMAP[0], EXTRA_MINIMAP[1], EXTRA_MINIMAP[2], EXTRA_MINIMAP[3]]
const f06 = (v: Variant): Scenario => ({ ...CASES_115[5], agent: minimap(v.tree), seed: { ...connected, options: v.options } })
const matrixIds = ['F06', 'F11', 'F12', 'F13', 'Z1', 'Z2a', 'Z2b', 'Z7']
say(`Verglichen wird das Verhalten: Wirkungen je Takt, Status, Texte, Zähler (nicht der Wortlaut von Beschlüssen und trace).`)
say(`Spalten: ${matrixIds.join(' | ')}`)
const matrix: { variant: Variant; runs: Run[] }[] = VARIANTS.map((variant) => ({ variant, runs: [f06, ...shipped].map((build) => runScenario(build(variant), 'verhalten')) }))
matrix.forEach(({ variant, runs }, i) => {
  say(`V${i + 1} ${variant.name}`)
  say(`     ${runs.map((r) => `${r.scenario.id} ${r.pass ? 'ja' : 'NEIN'}`).join(' | ')}`)
  for (const run of runs.filter((r) => !r.pass)) say(`     ${run.scenario.id}: ${run.reasons[0]}`)
})
for (const i of [1, 2]) {
  const run = matrix[i].runs.find((r) => r.scenario.id === 'Z2b') as Run
  say(`Z2b unter V${i + 1}, Wirkungen je Takt: ${run.rows.map((row, n) => `${n + 1} ${list(row.actual.effects)}`).join(' · ')}`)
}
const z8 = [
  { name: 'Quittungsbuch', run: runScenario(eventBranch({ resume: 'ledger', messages: 'bound' }), 'verhalten') },
  { name: 'Zeiger', run: runScenario(eventBranch({ resume: 'pointer', messages: 'bound' }), 'verhalten') }
]
for (const { name, run } of z8) say(`Z8 ${run.scenario.title}, ${name}: ${verdict(run.pass)}${run.pass ? '' : ` (${run.reasons[0]})`}`)
say()

say('== Nachträge: Ausfall, dann neue Nachricht (Z9) ==')
const effectsPerTick = (run: Run): string => run.rows.map((row, n) => `${n + 1} ${row.name}: ${list(row.actual.effects)}`).join(' · ')
const z9 = [
  { name: 'Baum der Tabelle', variant: BASE },
  { name: 'Ast 4 vor Ast 3', variant: VARIANTS[4] },
  { name: 'Baum der Tabelle, Ast 4 mit zweiter Vorlage für das Ergebniswort', variant: { ...BASE, tree: { fallback: true } } },
  { name: 'Ast 4 vor Ast 3, Ast 4 mit zweiter Vorlage für das Ergebniswort', variant: { ...VARIANTS[4], tree: { ast4First: true, fallback: true } } }
]
for (const { name, variant } of z9) {
  const run = runScenario(afterOutage(variant), 'verhalten')
  say(`Z9 ${name}: ${verdict(run.pass)}`)
  say(`     ${effectsPerTick(run)} | Status am Ende: ${run.rows[run.rows.length - 1].actual.status}`)
  for (const reason of run.reasons) say(`     ✗ ${reason}`)
}
say()

say('== Nachträge: once-per bei einem Ereignis während des überholten Laufs (Z10) ==')
for (const { name, tree } of [
  { name: 'mit once-per', tree: consultTree },
  { name: 'ohne once-per', tree: (() => {
    const strip = (node: any): any => (node.type === 'once-per' ? strip(node.child) : node.children ? { ...node, children: node.children.map(strip) } : node)
    return strip(consultTree) as Node
  })() }
]) {
  const run = runScenario(staleRunWithNoise(tree), 'verhalten')
  say(`Z10 ${name}: ${verdict(run.pass)}`)
  say(`     ${effectsPerTick(run)}`)
  for (const reason of run.reasons) say(`     ✗ ${reason}`)
}
say()

say('== Nachträge: Rechteentzug mit zweitem Ast (Z11, nur beobachtet) ==')
const z11 = runScenario(revokedWithAlternative, 'verhalten')
say(`Z11 ${effectsPerTick(z11)}`)
say(`     Zähler: ${countsLine(z11.counts)}`)
say(`     Ziele der Aufträge: ${z11.lines.map((l) => JSON.parse(l) as JournalEntry).flatMap((e) => (e.kind === 'effect' && e.effect.kind === 'api-call' ? [e.effect.payload.args.target as string] : [])).join(', ') || '–'}`)
say()

say('== Abnahmekriterium 5: Knotensatz ==')
const usage = NODE_TYPES.map((type) => ({ type, cases: caseRuns.filter((r) => r.nodeTypes.has(type)).map((r) => r.scenario.id), extras: extraRuns.filter((r) => r.nodeTypes.has(type)).map((r) => r.scenario.id) }))
for (const u of usage) say(`${u.type.padEnd(10)} in ${String(u.cases.length).padStart(2)} von 13 Fällen${u.cases.length === 0 ? ` (nur in Zusatzprüfung: ${list(u.extras)})` : ''}`)
const predicatesUsed = new Set<string>()
const collect = (node: any): void => {
  if (node?.type === 'fact') predicatesUsed.add(node.predicate)
  for (const child of node?.children ?? []) collect(child)
  if (node?.child) collect(node.child)
}
;[minimapTree({ proposal: true, board: true }), consultTree, autopilotTree(false)].forEach(collect)
const from = (source: string): string[] => [...predicatesUsed].filter((p) => PREDICATES[p].source === source)
const unusedListed = Object.keys(PREDICATES).filter((p) => PREDICATES[p].source === 'Liste' && !predicatesUsed.has(p))
say(`Prädikate in den Bäumen der 13 Fälle: ${predicatesUsed.size}`)
say(`  aus der Liste des Entwurfs ${from('Liste').length}: ${from('Liste').join(', ')}`)
say(`  aus Text und Tabelle des Entwurfs ${from('Text').length}: ${from('Text').join(', ')}`)
say(`  für die Fälle ergänzt ${from('Annahme').length}: ${from('Annahme').join(', ')}`)
say(`  aus der Liste, von keinem der 13 Fälle gebraucht: ${unusedListed.join(', ')}`)
const stripDecorators = (node: any): any => {
  if (['cooldown', 'limit', 'once-per'].includes(node.type)) return stripDecorators(node.child)
  return node.children ? { ...node, children: node.children.map(stripDecorators) } : node
}
const stripped = (s: Scenario): Scenario => ({
  ...s,
  agent: { ...s.agent, tree: stripDecorators(s.agent.tree) },
  steps: s.steps.map((st) => (st.agent ? { ...st, agent: { ...st.agent, tree: stripDecorators(st.agent.tree) } } : st))
})
const withDecorators = [...CASES_115.filter((s) => s.tree === 'Gegenprobe'), NEW_CASES[2](BASE)]
const strippedRuns = withDecorators.map((s) => runScenario(stripped(s), 'verhalten'))
say(`Gegenprobe ohne Dekoratoren (once-per entfernt), nur Verhalten: ${strippedRuns.map((r) => `${r.scenario.id} ${r.pass ? 'ja' : 'NEIN'}`).join(' | ')}`)
for (const run of strippedRuns.filter((r) => !r.pass)) say(`     ${run.scenario.id}: ${run.reasons[0]}`)
say()

say('== „Warum?“ aus trace, zwei Beispiele ==')
const f01 = caseRuns[0]
say(`F01, Takt 1: ${f01.rows[0].why}`)
const f11 = caseRuns.find((r) => r.scenario.id === 'F11') as Run
say(`F11, Takt 2: ${f11.rows[1].why}`)
say()

say('== Zusammenfassung ==')
say(`13 Fälle: ${passedCases} bestanden, ${caseRuns.length - passedCases} nicht bestanden`)
say(`Zusatzprüfungen: ${extraRuns.map((r) => `${r.scenario.id} ${verdict(r.pass)}`).join(' · ')}`)
say(`Fehlerhaftes Verhalten und verbotene Operationen: ${brokenRuns.filter(Boolean).length} von ${brokenRuns.length} bestanden`)

// Tabelle der 13 Fälle für `ergebnis.md`: Wirkungen je Takt, erwartet und erhalten.
const cell = (rows: Row[], pick: (row: Row) => readonly string[]): string => rows.map((row, i) => `${i + 1} ${list(pick(row))}`).join(' · ')
const table = [
  '| Fall | Baum | Ereignisse | Erwartet (Wirkungen je Takt) | Erhalten (Wirkungen je Takt) | Ergebnis |',
  '| --- | --- | --- | --- | --- | --- |',
  ...caseRuns.map((run) => {
    const events = run.rows.map((row, i) => `${i + 1} ${row.name}`).join(' · ')
    const reason = run.pass ? 'bestanden' : `**nicht bestanden:** ${run.reasons.join('; ')}`
    return `| ${run.scenario.id} ${run.scenario.title} | ${run.scenario.tree} | ${events} | ${cell(run.rows, (r) => r.expected.effects)} | ${cell(run.rows, (r) => r.actual.effects)} | ${reason} |`
  })
]

console.log(out.join('\n'))
writeFileSync(new URL('./ausgabe.txt', import.meta.url), `${out.join('\n')}\n`, 'utf8')
writeFileSync(new URL('./tabelle-faelle.md', import.meta.url), `${table.join('\n')}\n`, 'utf8')
