/**
 * Wegwerfprobe zu agents-actors-and-personas/70: der reine Takt des Mini-Brains.
 *
 * Eine Datei ohne Importe: kein Dateizugriff, kein Netz, keine Uhr, kein Zufall.
 * `tick` plant Wirkungen nur als Daten; ausgeführt wird hier nichts.
 * Knotensatz genau nach `specs/minimap-agenten.md`: selector, sequence, fact,
 * reply, read, ask-human, wait, schedule, call, think, cooldown, limit, once-per.
 *
 * Zwei Schalter der Probe (stehen im Weltbild unter `options`, weil der Entwurf
 * die Frage offen lässt):
 * - `resume: 'ledger'`  Jeder Takt wertet von oben aus. Ein Knoten mit Wirkung
 *   findet seine Quittung im Quittungsbuch und plant nicht neu (Grundannahme).
 * - `resume: 'pointer'` Klassischer Baum mit Gedächtnis: Der laufende Ast setzt
 *   an seiner Stelle fort, ohne seine Bedingungen neu zu prüfen.
 * - `messages: 'bound'`   Eine Nachricht bleibt `in-thought`, bis sie beantwortet ist.
 * - `messages: 'literal'` Sie ist `in-thought` nur, solange der Gedanke läuft.
 */

export type Status = 'success' | 'failure' | 'running'
export type Level = 'off' | 'view' | 'see' | 'control'

/** Stufen wie `ACCESS_LEVELS` in `src/shared/agent-api/access.ts`. */
const LEVELS: readonly Level[] = ['off', 'view', 'see', 'control']
const covers = (held: Level, required: Level): boolean => LEVELS.indexOf(held) >= LEVELS.indexOf(required)

type Operation = { level: Level; effect: 'read' | 'effect'; forbidden?: string }

/**
 * Ausschnitt des Katalogs für die Probe. `view.*` und `sessions.*` heißen wie in
 * den Specs; `agents.consult` und `access.grant` sind angenommene Namen.
 * `forbidden` nennt, warum eine Operation nie im Aktionsraum des Mini-Brains liegt (M4, H2).
 */
export const CATALOG: Record<string, Operation> = {
  'view.show': { level: 'view', effect: 'read' },
  'view.capture': { level: 'see', effect: 'read' },
  'board.show': { level: 'view', effect: 'read' },
  'sessions.list': { level: 'view', effect: 'read' },
  'sessions.start': { level: 'control', effect: 'effect' },
  'agents.consult': { level: 'control', effect: 'effect' },
  'sessions.send': { level: 'control', effect: 'effect', forbidden: 'schreibt in eine Session, also in einen Turn' },
  'sessions.steer': { level: 'control', effect: 'effect', forbidden: 'lenkt einen laufenden Turn' },
  'sessions.interrupt': { level: 'control', effect: 'effect', forbidden: 'unterbricht einen laufenden Turn' },
  'sessions.answer': { level: 'control', effect: 'effect', forbidden: 'beantwortet eine Frage oder Freigabe eines Turns' },
  'access.grant': { level: 'control', effect: 'effect', forbidden: 'erteilt eine Freigabe' }
}

/** Der geschlossene Satz der Wirkungen. Freigaben und Eingriffe in einen Turn gibt es darin nicht. */
export const EFFECT_KINDS = ['api-read', 'api-call', 'start-thought', 'write-reply', 'request-human', 'set-timer'] as const
export type EffectKind = (typeof EFFECT_KINDS)[number]

export const NODE_TYPES = [
  'selector',
  'sequence',
  'fact',
  'reply',
  'read',
  'ask-human',
  'wait',
  'schedule',
  'call',
  'think',
  'cooldown',
  'limit',
  'once-per'
] as const
const ACTIONS = ['reply', 'read', 'ask-human', 'wait', 'schedule', 'call', 'think']

/** Ein Knoten als Daten. Geprüft wird er von `validate`, nicht vom Typ. */
export type Node = { type: string; label?: string; [field: string]: any }
export type AgentDefinition = {
  id: string
  revision: number
  /** Der mitgelieferte Agent ist ab Werk aktiv (M10). */
  shipped: boolean
  /** Erteilte Stufe (E43). */
  level: Level
  brain: { provider: string; model: string; effort: string } | null
  tree: unknown
}

/** Der Gegenstand, den Bedingungen für die folgenden Knoten ihres Astes binden. */
export type Bound = Record<string, { id: string; rev?: number }>
type Pointer = { path: number[]; key: string; bound: Bound }
type Receipt = 'pending' | 'ok' | 'failed' | 'unclear' | 'discarded'

export type World = {
  seq: number
  options: { resume: 'ledger' | 'pointer'; messages: 'bound' | 'literal' }
  activated: number[]
  human: { typing: boolean }
  brain: { connected: boolean; fault: string | null }
  viewKind: string | null
  reads: Record<string, any>
  messages: { id: string; from: string; text: string; state: 'unanswered' | 'in-thought' | 'reply-planned' | 'answered' }[]
  thoughts: {
    id: string
    messageId: string | null
    state: 'running' | 'ended'
    result: string | null
    answer: string | null
    delivered: boolean
  }[]
  proposals: { id: string; file: string; diff: string; state: 'ready' | 'accepted' }[]
  /** Quittungsbuch: je Absicht (Knoten und Gegenstand) der Stand ihrer Wirkung. */
  ledger: Record<string, { effectId: string; kind: string; state: Receipt; payload: any }>
  effectKeys: Record<string, string>
  running: Pointer | null
  memory: Record<string, { count: number; lastAt: number | null; keys: string[] }>
  grants: Record<string, 'open' | 'granted' | 'denied' | 'revoked'>
  waitingRuns: string[]
  goal: { id: string; rev: number; open: boolean } | null
  selection: { excerpt: string; rev: number } | null
  initiative: 'low' | 'high'
  results: { id: string; excerpt: string; excerptRev: number; goalRev: number; text: string; discarded: boolean; delivered: boolean }[]
  autopilot: { on: boolean; paused: boolean; concurrency: number; trigger: string }
  tickets: { id: string; column: string; since: number; live: boolean; checkRed: boolean; blocked: boolean }[]
}

export type AgentInput = { type: string; [field: string]: any }
export type AgentEvent = { type: string; [field: string]: any }
export type PlannedEffect = { effectId: string; kind: EffectKind; key: string; payload: any }
export type TraceStep = { path: string; type: string; node: string; status: Status; note: string }
export type TickTrace = { status: Status; branch: string | null; acts: string[]; steps: TraceStep[]; why: string }
export type TickInput = { agent: AgentDefinition; world: World; event: AgentInput; now: string }
export type TickResult = { events: AgentEvent[]; effects: PlannedEffect[]; trace: TickTrace }
export type JournalEntry =
  | { kind: 'input'; at: string; revision: number; event: AgentInput }
  | { kind: 'decision'; at: string; event: AgentEvent }
  | { kind: 'effect'; at: string; effect: PlannedEffect }

export function emptyWorld(): World {
  return {
    seq: 0,
    options: { resume: 'ledger', messages: 'bound' },
    activated: [],
    human: { typing: false },
    brain: { connected: false, fault: null },
    viewKind: null,
    reads: {},
    messages: [],
    thoughts: [],
    proposals: [],
    ledger: {},
    effectKeys: {},
    running: null,
    memory: {},
    grants: {},
    waitingRuns: [],
    goal: null,
    selection: null,
    initiative: 'low',
    results: [],
    autopilot: { on: false, paused: false, concurrency: 1, trigger: 'bereit' },
    tickets: []
  }
}

// ---------------------------------------------------------------------------
// Weltbild aus dem Journal: ein Reduzierer für Betrieb und Nachspielen
// ---------------------------------------------------------------------------

/** Wendet eine Journalzeile auf das Weltbild an. Rein: gibt ein neues Weltbild zurück. */
export function apply(world: World, entry: JournalEntry): World {
  const w = structuredClone(world)
  if (entry.kind === 'input') applyInput(w, entry.event)
  else if (entry.kind === 'decision') applyDecision(w, entry.event)
  else applyEffect(w, entry.effect)
  return w
}

/** Stand eines Ergebnisses gegen Ziel und Ausschnitt von jetzt: gültig, überholt oder verworfen. */
function resultState(w: World, r: World['results'][number]): 'current' | 'stale' | 'discarded' {
  if (r.discarded) return 'discarded'
  const sameGoal = w.goal !== null && w.goal.rev === r.goalRev
  const sameExcerpt = w.selection !== null && w.selection.excerpt === r.excerpt && w.selection.rev === r.excerptRev
  return sameGoal && sameExcerpt ? 'current' : 'stale'
}

function settleMessages(w: World, consumes: any, state: 'reply-planned' | 'answered' | 'unanswered'): void {
  const message = w.messages.find((m) => m.id === consumes?.message)
  if (message) message.state = state
}

function applyReceipt(w: World, ev: AgentInput): void {
  const key = w.effectKeys[ev.effectId]
  const entry = key === undefined ? undefined : w.ledger[key]
  if (!entry || entry.effectId !== ev.effectId) return
  entry.state = ev.outcome
  w.waitingRuns = w.waitingRuns.filter((id) => id !== ev.effectId)
  if (entry.kind === 'write-reply' && ev.outcome === 'failed') settleMessages(w, entry.payload.consumes, 'unanswered')
  if (ev.outcome !== 'ok') return
  if (entry.kind === 'api-read') w.reads[entry.payload.into] = ev.value ?? null
  if (entry.kind === 'write-reply') settleMessages(w, entry.payload.consumes, 'answered')
  if (entry.kind === 'api-call' && entry.payload.operation === 'agents.consult') {
    // Der Host verwirft eine verspätete Antwort nach dem Widerruf (#115, Fall 5).
    const discarded = w.grants[key] === 'revoked'
    if (discarded) entry.state = 'discarded'
    w.results.push({
      id: ev.effectId,
      excerpt: entry.payload.excerpt,
      excerptRev: entry.payload.excerptRev,
      goalRev: entry.payload.goalRev,
      text: ev.value?.text ?? '',
      discarded,
      delivered: false
    })
  }
  if (entry.kind === 'api-call' && entry.payload.operation === 'sessions.start') {
    const ticket = w.tickets.find((t) => t.id === entry.payload.args.ticket)
    if (ticket) ticket.live = true
  }
}

function applyInput(w: World, ev: AgentInput): void {
  w.seq += 1
  switch (ev.type) {
    case 'world-seeded':
      Object.assign(w, structuredClone(ev.seed))
      break
    case 'message':
      w.messages.push({ id: ev.id, from: ev.from ?? 'human:owner', text: ev.text, state: 'unanswered' })
      if ((ev.from ?? 'human:owner') === 'human:owner') w.human.typing = false
      break
    case 'human-typing':
      w.human.typing = true
      break
    case 'human-idle':
      w.human.typing = false
      break
    case 'brain-connected':
      w.brain = { connected: true, fault: null }
      break
    case 'brain-disconnected':
      w.brain.connected = false
      break
    case 'view-changed':
      w.viewKind = ev.kind
      break
    case 'effect-result':
    case 'effect-reconciled':
      applyReceipt(w, ev)
      break
    case 'agent.thought-ended': {
      const key = w.effectKeys[ev.effectId]
      const entry = key === undefined ? undefined : w.ledger[key]
      const thought = w.thoughts.find((t) => t.id === ev.effectId)
      if (!entry || !thought) break
      entry.state = ev.result === 'ok' ? 'ok' : 'failed'
      thought.state = 'ended'
      thought.result = ev.result
      thought.answer = ev.answer ?? null
      w.brain.fault = ev.result === 'ok' ? null : ev.result
      const message = w.messages.find((m) => m.id === thought.messageId)
      if (w.options.messages === 'literal' && message?.state === 'in-thought') message.state = 'unanswered'
      if (ev.proposal) w.proposals.push({ ...ev.proposal, state: 'ready' })
      break
    }
    case 'agent.run-waiting':
      if (!w.waitingRuns.includes(ev.effectId)) w.waitingRuns.push(ev.effectId)
      break
    case 'human-answered-run':
      w.waitingRuns = w.waitingRuns.filter((id) => id !== ev.effectId)
      break
    case 'request-granted':
    case 'request-denied': {
      w.grants[ev.key] = ev.type === 'request-granted' ? 'granted' : 'denied'
      const request = w.ledger[`${ev.key}#anfrage`]
      if (request) request.state = 'ok'
      break
    }
    case 'grant-revoked':
      w.grants[ev.key] = 'revoked'
      break
    case 'selection-changed':
      w.selection = { excerpt: ev.excerpt, rev: ev.rev }
      break
    case 'goal-changed':
      w.goal = { id: ev.id, rev: ev.rev, open: ev.open ?? true }
      break
    case 'initiative-set':
      w.initiative = ev.level
      break
    case 'autopilot-switched':
      w.autopilot.on = ev.on
      break
    case 'ticket-moved': {
      const ticket = w.tickets.find((t) => t.id === ev.id)
      if (!ticket) break
      ticket.column = ev.column
      ticket.since = w.seq
      // Zurück in die Auslöserspalte ist ein neuer Versuch der Person (Autopilot Q24).
      if (ev.column === w.autopilot.trigger) ticket.checkRed = false
      break
    }
    case 'run-ended': {
      const ticket = w.tickets.find((t) => t.id === ev.ticket)
      if (!ticket) break
      ticket.live = false
      ticket.checkRed = ev.check === 'red'
      break
    }
    case 'timer-fired': {
      const key = w.effectKeys[ev.effectId]
      if (key !== undefined && w.ledger[key]) w.ledger[key].state = 'ok'
      break
    }
    case 'proposal-accepted': {
      const proposal = w.proposals.find((p) => p.id === ev.id)
      if (proposal) proposal.state = 'accepted'
      for (const entry of Object.values(w.ledger)) {
        if (entry.kind === 'request-human' && entry.payload.bound?.proposal?.id === ev.id) entry.state = 'ok'
      }
      break
    }
    case 'agent-activated':
      if (!w.activated.includes(ev.revision)) w.activated.push(ev.revision)
      break
    default:
      break
  }
}

function applyDecision(w: World, ev: AgentEvent): void {
  switch (ev.type) {
    case 'thought-planned': {
      const message = w.messages.find((m) => m.id === ev.messageId)
      if (message) message.state = 'in-thought'
      w.thoughts.push({ id: ev.effectId, messageId: ev.messageId, state: 'running', result: null, answer: null, delivered: false })
      break
    }
    case 'reply-planned': {
      // Verbrauchen: Die Tatsachen, auf die die Antwort antwortet, gelten ab dem Beschluss als erledigt.
      settleMessages(w, ev.consumes, 'reply-planned')
      const thought = w.thoughts.find((t) => t.id === ev.consumes?.thought)
      if (thought) thought.delivered = true
      const result = w.results.find((r) => r.id === ev.consumes?.result)
      if (result) result.delivered = true
      break
    }
    case 'request-planned':
      if (ev.kind === 'level') w.grants[ev.key] = 'open'
      break
    case 'node-ran': {
      const memory = w.memory[ev.path] ?? { count: 0, lastAt: null, keys: [] }
      memory.count += 1
      memory.lastAt = ev.at
      if (ev.key !== '') memory.keys.push(ev.key)
      w.memory[ev.path] = memory
      break
    }
    case 'node-running':
      w.running = { path: ev.path, key: ev.key, bound: ev.bound }
      break
    case 'node-resumed':
      w.running = null
      break
    default:
      break
  }
}

function applyEffect(w: World, effect: PlannedEffect): void {
  w.ledger[effect.key] = { effectId: effect.effectId, kind: effect.kind, state: 'pending', payload: effect.payload }
  w.effectKeys[effect.effectId] = effect.key
}

/** Baut das Weltbild aus den JSON-Zeilen eines Journals neu. Ruft weder `tick` noch einen Ausführer. */
export function replay(lines: readonly string[]): World {
  return lines.map((line) => JSON.parse(line) as JournalEntry).reduce(apply, emptyWorld())
}

// ---------------------------------------------------------------------------
// Bedingungen: geschlossene Liste, keine Ausdrücke als Code
// ---------------------------------------------------------------------------

type Ctx = {
  agent: AgentDefinition
  w: World
  event: AgentInput
  nowMs: number
  events: AgentEvent[]
  effects: PlannedEffect[]
  steps: TraceStep[]
  acts: string[]
  bound: Bound
  branch: string
  resume: Pointer | null
}
type Predicate = {
  /** Woher das Prädikat kommt: aus der Liste des Entwurfs, aus seinem Text oder seiner Tabelle, oder Annahme der Probe. */
  source: 'Liste' | 'Text' | 'Annahme'
  /** Eine Tatsache steht im Weltbild; ein Ereignis gilt nur in seinem Takt. */
  kind: 'Tatsache' | 'Ereignis'
  test: (c: Ctx, args: Record<string, any>) => { holds: boolean; bind?: Bound; note?: string }
}

const pendingStarts = (w: World): number =>
  Object.values(w.ledger).filter((e) => e.kind === 'api-call' && e.payload.operation === 'sessions.start' && e.state === 'pending').length

export const PREDICATES: Record<string, Predicate> = {
  'human-typing': { source: 'Liste', kind: 'Tatsache', test: (c) => ({ holds: c.w.human.typing }) },
  'message-received': {
    source: 'Liste',
    kind: 'Ereignis',
    test: (c) => (c.event.type === 'message' ? { holds: true, bind: { message: { id: c.event.id } } } : { holds: false })
  },
  'message-unanswered': {
    source: 'Text',
    kind: 'Tatsache',
    test: (c) => {
      const message = c.w.messages.find((m) => m.state === 'unanswered')
      return message ? { holds: true, bind: { message: { id: message.id } }, note: message.id } : { holds: false }
    }
  },
  'brain-connected': { source: 'Liste', kind: 'Tatsache', test: (c) => ({ holds: c.w.brain.connected }) },
  'thought-ended': {
    source: 'Text',
    kind: 'Tatsache',
    test: (c) => {
      const thought = c.w.thoughts.find((t) => t.state === 'ended' && !t.delivered)
      return thought ? { holds: true, bind: { thought: { id: thought.id } }, note: `Ergebniswort ${thought.result}` } : { holds: false }
    }
  },
  'view-is': { source: 'Liste', kind: 'Tatsache', test: (c, args) => ({ holds: c.w.viewKind === args.kind }) },
  'ticket-in-column': {
    source: 'Liste',
    kind: 'Tatsache',
    test: (c, args) => {
      const ticket = c.w.tickets.find((t) => t.column === args.column)
      return ticket ? { holds: true, bind: { ticket: { id: ticket.id, rev: ticket.since } }, note: ticket.id } : { holds: false }
    }
  },
  'goal-open': {
    source: 'Liste',
    kind: 'Tatsache',
    test: (c) => (c.w.goal?.open ? { holds: true, bind: { goal: { id: c.w.goal.id, rev: c.w.goal.rev } } } : { holds: false })
  },
  'timer-fired': {
    source: 'Annahme',
    kind: 'Ereignis',
    test: (c, args) =>
      c.event.type === 'timer-fired' && c.event.timer === args.timer
        ? { holds: true, bind: { timer: { id: args.timer, rev: c.w.seq } } }
        : { holds: false }
  },
  'proposal-ready': {
    source: 'Annahme',
    kind: 'Tatsache',
    test: (c) => {
      const proposal = c.w.proposals.find((p) => p.state === 'ready')
      return proposal ? { holds: true, bind: { proposal: { id: proposal.id } } } : { holds: false }
    }
  },
  'selection-set': {
    source: 'Annahme',
    kind: 'Tatsache',
    test: (c) =>
      c.w.selection ? { holds: true, bind: { selection: { id: c.w.selection.excerpt, rev: c.w.selection.rev } } } : { holds: false }
  },
  'counter-check-missing': {
    source: 'Annahme',
    kind: 'Tatsache',
    test: (c) => ({ holds: !c.w.results.some((r) => resultState(c.w, r) === 'current') })
  },
  'initiative-is': { source: 'Annahme', kind: 'Tatsache', test: (c, args) => ({ holds: c.w.initiative === args.level }) },
  'result-current': {
    source: 'Annahme',
    kind: 'Tatsache',
    test: (c) => {
      const result = c.w.results.find((r) => !r.delivered && resultState(c.w, r) === 'current')
      return result ? { holds: true, bind: { result: { id: result.id } } } : { holds: false }
    }
  },
  'run-stale': {
    source: 'Annahme',
    kind: 'Tatsache',
    test: (c) => {
      const run = Object.values(c.w.ledger).find(
        (e) => e.kind === 'api-call' && e.state === 'pending' && e.payload.goalRev != null && e.payload.goalRev !== c.w.goal?.rev
      )
      return run ? { holds: true, bind: { run: { id: run.effectId } } } : { holds: false }
    }
  },
  'autopilot-on': { source: 'Annahme', kind: 'Tatsache', test: (c) => ({ holds: c.w.autopilot.on && !c.w.autopilot.paused }) },
  'slot-free': {
    source: 'Annahme',
    kind: 'Tatsache',
    test: (c) => {
      const occupied = c.w.tickets.filter((t) => t.live).length + pendingStarts(c.w)
      return { holds: occupied < c.w.autopilot.concurrency, note: `${occupied} von ${c.w.autopilot.concurrency} belegt` }
    }
  },
  'ticket-pickable': {
    source: 'Annahme',
    kind: 'Tatsache',
    test: (c) => {
      const ticket = c.w.tickets.find((t) => t.column === c.w.autopilot.trigger && !t.live && !t.checkRed && !t.blocked)
      return ticket ? { holds: true, bind: { ticket: { id: ticket.id, rev: ticket.since } }, note: ticket.id } : { holds: false }
    }
  },
  'ticket-blocked': {
    source: 'Annahme',
    kind: 'Tatsache',
    test: (c) => ({ holds: c.w.tickets.find((t) => t.id === c.bound.ticket?.id)?.blocked === true })
  }
}

// ---------------------------------------------------------------------------
// Schema: Ein unbekannter Knoten ist ein sichtbarer Fehler
// ---------------------------------------------------------------------------

function allowedOperationError(name: unknown): string | null {
  if (name === 'read:*') return null
  if (typeof name !== 'string') return 'kein Name'
  const names = name.endsWith('.*') ? Object.keys(CATALOG).filter((op) => op.startsWith(name.slice(0, -1))) : [name]
  if (names.length === 0 || names.some((op) => !(op in CATALOG))) return `unbekannte Operation „${name}“`
  const forbidden = names.find((op) => CATALOG[op].forbidden !== undefined)
  return forbidden === undefined ? null : `„${forbidden}“ ist nicht im Aktionsraum (${CATALOG[forbidden].forbidden})`
}

/** Prüft den ganzen Baum, auch Äste, die ein Ereignis nie erreicht. Leere Liste heißt: gültig. */
export function validate(tree: unknown): string[] {
  const errors: string[] = []
  const visit = (n: any, path: string): void => {
    const fail = (text: string): void => void errors.push(`${path}: ${text}`)
    if (n === null || typeof n !== 'object' || typeof n.type !== 'string') return fail('kein Knoten')
    const text = (field: string): void => {
      if (typeof n[field] !== 'string' || n[field] === '') fail(`${n.type} braucht „${field}“`)
    }
    const positive = (field: string): void => {
      if (typeof n[field] !== 'number' || !(n[field] > 0)) fail(`${n.type} braucht „${field}“ größer 0`)
    }
    switch (n.type) {
      case 'selector':
      case 'sequence':
        if (!Array.isArray(n.children) || n.children.length === 0) return fail(`${n.type} ohne Kinder`)
        n.children.forEach((child: unknown, i: number) => visit(child, `${path}.${i}`))
        return
      case 'fact':
        if (!(n.predicate in PREDICATES)) fail(`unbekanntes Prädikat „${n.predicate}“`)
        if (n.negate !== undefined && typeof n.negate !== 'boolean') fail('negate ist kein Wahrheitswert')
        return
      case 'reply':
        return text('template')
      case 'wait':
        return
      case 'ask-human':
        text('request')
        return text('template')
      case 'schedule':
        text('timer')
        return positive('afterMs')
      case 'read': {
        text('into')
        const op = CATALOG[n.operation]
        if (!op) return fail(`unbekannte Operation „${n.operation}“`)
        if (op.forbidden) return fail(`„${n.operation}“ ist nicht im Aktionsraum (${op.forbidden})`)
        if (op.effect !== 'read') fail(`read braucht eine lesende Operation, „${n.operation}“ hat eine Wirkung`)
        return
      }
      case 'call': {
        const op = CATALOG[n.operation]
        if (!op) return fail(`unbekannte Operation „${n.operation}“`)
        if (op.forbidden) return fail(`„${n.operation}“ ist nicht im Aktionsraum (${op.forbidden})`)
        if (op.effect !== 'effect') fail(`call braucht eine Operation mit Wirkung, „${n.operation}“ liest nur`)
        return
      }
      case 'think':
        text('task')
        if (!Array.isArray(n.context)) fail('think braucht „context“')
        if (!Array.isArray(n.allowed)) return fail('think braucht „allowed“')
        for (const name of n.allowed) {
          const error = allowedOperationError(name)
          if (error) fail(`think.allowed: ${error}`)
        }
        return
      case 'cooldown':
        positive('ms')
        return visit(n.child, `${path}.0`)
      case 'limit':
        positive('max')
        return visit(n.child, `${path}.0`)
      case 'once-per':
        text('key')
        return visit(n.child, `${path}.0`)
      default:
        return fail(`unbekannter Knoten „${n.type}“`)
    }
  }
  visit(tree, 'Wurzel')
  return errors
}

// ---------------------------------------------------------------------------
// Auswertung
// ---------------------------------------------------------------------------

const subjectKey = (bound: Bound): string =>
  Object.keys(bound)
    .sort()
    .map((name) => `${name}:${bound[name].id}${bound[name].rev === undefined ? '' : `@${bound[name].rev}`}`)
    .join(',')

const samePath = (a: readonly number[], b: readonly number[]): boolean => a.length === b.length && a.every((x, i) => x === b[i])

/** Im Zeiger-Modus: an welchem Kind dieser Knoten fortsetzt, sonst -1. */
function resumeIndex(c: Ctx, path: readonly number[]): number {
  const pointer = c.resume
  if (!pointer || path.length >= pointer.path.length || !path.every((x, i) => x === pointer.path[i])) return -1
  return pointer.path[path.length]
}

function describe(node: Node): string {
  switch (node.type) {
    case 'fact':
      return `fact ${node.negate ? 'nicht ' : ''}${node.predicate}${node.args ? ` ${JSON.stringify(node.args)}` : ''}`
    case 'read':
    case 'call':
      return `${node.type} ${node.operation}`
    case 'ask-human':
      return `ask-human ${node.request}`
    case 'schedule':
      return `schedule ${node.timer}`
    case 'once-per':
      return `once-per ${node.key}`
    default:
      return node.label ? `${node.type} „${node.label}“` : node.type
  }
}

/** Platzhalter `{gegenstand.feld}` aus dem Weltbild. Fehlt ein Wert, gibt es keinen Text (`null`). */
function render(template: string, c: Ctx): string | null {
  const w = c.w
  const message = w.messages.find((m) => m.id === c.bound.message?.id)
  const thought =
    w.thoughts.find((t) => t.id === c.bound.thought?.id) ?? (message ? w.thoughts.findLast((t) => t.messageId === message.id) : undefined)
  const scope: Record<string, any> = {
    message,
    thought,
    view: w.reads.view,
    result: w.results.find((r) => r.id === c.bound.result?.id),
    selection: w.selection,
    goal: w.goal,
    ticket: w.tickets.find((t) => t.id === c.bound.ticket?.id),
    proposal: w.proposals.find((p) => p.id === c.bound.proposal?.id),
    run: c.bound.run,
    timer: c.bound.timer
  }
  let missing = false
  const text = template.replace(/\{([a-z]+)\.([a-zA-Z]+)\}/g, (_match, subject: string, field: string) => {
    const value = scope[subject]?.[field]
    if (value === undefined || value === null || value === '') missing = true
    return String(value ?? '')
  })
  return missing ? null : text
}

/** Was eine Antwort erledigt: die gebundene Nachricht, den Gedanken (mit seiner Nachricht), das Ergebnis. */
function consumed(c: Ctx): { message: string | null; thought: string | null; result: string | null } {
  const message = c.bound.message?.id
  const thought =
    c.w.thoughts.find((t) => t.id === c.bound.thought?.id) ??
    (message === undefined ? undefined : c.w.thoughts.find((t) => t.messageId === message && t.state === 'ended' && !t.delivered))
  return {
    message: thought?.messageId ?? message ?? null,
    thought: thought?.id ?? null,
    result: c.bound.result?.id ?? null
  }
}

function plan(c: Ctx, kind: EffectKind, key: string, path: readonly number[], payload: any): PlannedEffect {
  // Deterministisch aus Agent, Folgenummer der Eingabe und Knotenpfad: keine Uhr, kein Zufall.
  const effect = { effectId: `${c.agent.id}#${c.w.seq}/${path.join('.')}`, kind, key, payload }
  c.effects.push(effect)
  return effect
}

function evalNode(node: Node, path: number[], c: Ctx): Status {
  const p = path.join('.') || 'Wurzel'
  const log = (status: Status, note = ''): Status => {
    c.steps.push({ path: p, type: node.type, node: describe(node), status, note })
    if (ACTIONS.includes(node.type)) c.acts.push(`${c.branch}/${node.type}:${status}`)
    return status
  }
  const atResume = c.resume !== null && samePath(path, c.resume.path)
  const key = atResume && c.resume ? c.resume.key : `${node.type}@${p}|${subjectKey(c.bound)}`
  /** Wartet der Knoten über den Takt hinaus, merkt der Zeiger-Modus die Stelle. */
  const keep = (): void => {
    if (c.w.options.resume === 'pointer') c.events.push({ type: 'node-running', path, key, bound: c.bound })
  }
  /** Liegt die Quittung vor, endet das Fortsetzen an dieser Stelle. */
  const settle = (): void => {
    if (!atResume) return
    c.events.push({ type: 'node-resumed', path })
    c.resume = null
  }
  const receipt = c.w.ledger[key]

  switch (node.type) {
    case 'selector': {
      for (let i = 0; i < node.children.length; i++) {
        const child: Node = node.children[i]
        if (path.length === 0) c.branch = child.label ?? `Ast ${i + 1}`
        const saved = c.bound
        c.bound = { ...saved }
        const status = evalNode(child, [...path, i], c)
        if (status !== 'failure') return log(status, `Kind ${i + 1} entscheidet`)
        c.bound = saved
      }
      return log('failure', 'kein Kind griff')
    }
    case 'sequence': {
      const from = resumeIndex(c, path)
      if (from >= 0 && c.resume) c.bound = { ...c.resume.bound }
      for (let i = Math.max(from, 0); i < node.children.length; i++) {
        const status = evalNode(node.children[i], [...path, i], c)
        if (status !== 'success') return log(status, `Kind ${i + 1}${from > 0 ? `, fortgesetzt ab Kind ${from + 1}` : ''}`)
      }
      return log('success', from > 0 ? `fortgesetzt ab Kind ${from + 1}` : '')
    }
    case 'fact': {
      const tested = PREDICATES[node.predicate].test(c, node.args ?? {})
      const holds = node.negate ? !tested.holds : tested.holds
      if (holds && !node.negate && tested.bind) Object.assign(c.bound, tested.bind)
      return log(holds ? 'success' : 'failure', tested.note ?? '')
    }
    case 'cooldown':
    case 'limit':
    case 'once-per': {
      const memory = c.w.memory[p] ?? { count: 0, lastAt: null, keys: [] }
      let memoryKey = ''
      if (resumeIndex(c, path) < 0) {
        if (node.type === 'cooldown' && memory.lastAt !== null && c.nowMs - memory.lastAt < node.ms) {
          return log('failure', `Abklingzeit: erst ${c.nowMs - memory.lastAt} von ${node.ms} ms vergangen`)
        }
        if (node.type === 'limit' && memory.count >= node.max) return log('failure', `Grenze ${node.max} erreicht`)
        if (node.type === 'once-per') {
          const subject = c.bound[node.key]
          if (!subject) return log('failure', `nichts gebunden für „${node.key}“`)
          memoryKey = `${subject.id}@${subject.rev ?? ''}`
          if (memory.keys.includes(memoryKey)) return log('failure', `schon einmal für ${memoryKey}`)
        }
      }
      const before = c.effects.length
      const status = evalNode(node.child, [...path, 0], c)
      // Gezählt wird ein Takt, in dem das Kind eine Wirkung geplant hat.
      if (c.effects.length > before) c.events.push({ type: 'node-ran', path: p, key: memoryKey, at: c.nowMs })
      return log(status)
    }
    case 'wait':
      c.events.push({ type: 'wait', reason: node.reason ?? c.branch })
      return log('success')
    case 'reply': {
      if (receipt) return log(receipt.state === 'failed' ? 'failure' : 'success', `Quittung ${receipt.state}: nicht erneut`)
      const text = render(node.template, c)
      if (text === null) return log('failure', 'Platzhalter ohne Wert: keine Antwort')
      const consumes = consumed(c)
      plan(c, 'write-reply', key, path, { chatId: `chat:${c.agent.id}`, text, consumes })
      c.events.push({ type: 'reply-planned', consumes })
      return log('success', text)
    }
    case 'ask-human': {
      if (receipt) return log('success', `Anfrage ${receipt.state}: nicht erneut`)
      const text = render(node.template, c)
      if (text === null) return log('failure', 'Platzhalter ohne Wert: keine Anfrage')
      plan(c, 'request-human', key, path, { request: node.request, text, bound: c.bound })
      c.events.push({ type: 'request-planned', key, kind: node.request })
      return log('success', text)
    }
    case 'schedule': {
      if (receipt?.state === 'pending') return log('success', 'Zeitgeber steht schon')
      plan(c, 'set-timer', key, path, { timer: node.timer, at: c.nowMs + node.afterMs })
      c.events.push({ type: 'timer-planned', timer: node.timer })
      return log('success', `in ${node.afterMs} ms`)
    }
    case 'read': {
      if (receipt?.state === 'pending') return log('running', 'wartet auf das Ergebnis')
      if (receipt) {
        settle()
        return log(receipt.state === 'ok' ? 'success' : 'failure', `Quittung ${receipt.state}`)
      }
      plan(c, 'api-read', key, path, { operation: node.operation, into: node.into })
      c.events.push({ type: 'read-planned', operation: node.operation })
      keep()
      return log('running', 'Wirkung geplant')
    }
    case 'call': {
      if (receipt?.state === 'pending') return log('running', 'wartet auf das Ergebnis')
      if (receipt) {
        settle()
        const notes: Record<string, string> = {
          ok: 'Quittung ok',
          failed: 'Quittung failed',
          unclear: 'Ausgang unklar: Wiederholung gesperrt',
          discarded: 'Ergebnis verworfen: Freigabe entzogen, kein Ausweichen'
        }
        return log(receipt.state === 'ok' ? 'success' : 'failure', notes[receipt.state])
      }
      const grant = c.w.grants[key]
      if (!covers(c.agent.level, CATALOG[node.operation].level) && grant !== 'granted') {
        if (grant === 'open') return log('failure', 'Anfrage offen')
        if (grant === 'denied') return log('failure', 'abgelehnt: kein erneuter Vorschlag bei gleichem Ziel und Stand')
        if (grant === 'revoked') return log('failure', 'Freigabe entzogen: kein Ausweichen')
        const args = renderArgs(node.args ?? {}, c)
        if (args === null) return log('failure', 'Platzhalter ohne Wert')
        plan(c, 'request-human', `${key}#anfrage`, path, { request: node.operation, grantKey: key, args, bound: c.bound })
        c.events.push({ type: 'request-planned', key, kind: 'level' })
        return log('failure', `Stufe ${CATALOG[node.operation].level} fehlt: Anfrage gestellt`)
      }
      const args = renderArgs(node.args ?? {}, c)
      if (args === null) return log('failure', 'Platzhalter ohne Wert')
      // Der Auftrag trägt Ziel und Ausschnitt, an die sein Ergebnis gebunden bleibt (#115, Fälle 2 und 7).
      plan(c, 'api-call', key, path, {
        operation: node.operation,
        args,
        goalRev: c.bound.goal?.rev ?? null,
        excerpt: c.bound.selection?.id ?? null,
        excerptRev: c.bound.selection?.rev ?? null
      })
      c.events.push({ type: 'call-planned', operation: node.operation })
      keep()
      return log('running', 'Wirkung geplant')
    }
    case 'think': {
      if (receipt?.state === 'pending') return log('running', 'Gedanke läuft')
      if (receipt) {
        settle()
        return log(receipt.state === 'ok' ? 'success' : 'failure', `Gedanke beendet: ${receipt.state}`)
      }
      if (!c.w.brain.connected) return log('failure', 'kein Big-Brain verbunden')
      // Ein Chat hat höchstens einen laufenden Gedanken; der Knoten hält das selbst ein.
      if (c.w.thoughts.some((t) => t.state === 'running')) {
        c.events.push({ type: 'wait', reason: 'Gedanke läuft, Nachricht vorgemerkt' })
        return log('running', 'Gedanke läuft, Nachricht vorgemerkt')
      }
      const task = render(node.task, c)
      if (task === null) return log('failure', 'Platzhalter ohne Wert')
      const effect = plan(c, 'start-thought', key, path, {
        chatId: `chat:${c.agent.id}`,
        thinking: c.agent.brain,
        task,
        context: node.context,
        allowed: node.allowed,
        limits: node.limits ?? null,
        messageId: c.bound.message?.id ?? null
      })
      c.events.push({ type: 'thought-planned', messageId: c.bound.message?.id ?? null, effectId: effect.effectId })
      keep()
      return log('running', 'Gedanke geplant')
    }
    default:
      return log('failure', 'unbekannter Knoten')
  }
}

function renderArgs(args: Record<string, string>, c: Ctx): Record<string, string> | null {
  const out: Record<string, string> = {}
  for (const [name, template] of Object.entries(args)) {
    const value = render(template, c)
    if (value === null) return null
    out[name] = value
  }
  return out
}

const isActive = (agent: AgentDefinition, world: World): boolean => agent.shipped || world.activated.includes(agent.revision)

/**
 * Ein Takt: derselbe Stand und dasselbe Ereignis ergeben dasselbe Ergebnis.
 * Die Eingabe wird nicht verändert; Wirkungen sind Daten.
 */
export function tick(input: TickInput): TickResult {
  const { agent, event, now } = input
  const errors = validate(agent.tree)
  if (errors.length > 0) {
    return {
      events: [{ type: 'behavior-invalid', errors }],
      effects: [],
      trace: { status: 'failure', branch: null, acts: [], steps: [], why: `Verhalten fehlerhaft: ${errors.join('; ')}` }
    }
  }
  const w = apply(input.world, { kind: 'input', at: now, revision: agent.revision, event })
  if (!isActive(agent, w)) {
    return {
      events: [{ type: 'inactive', revision: agent.revision }],
      effects: [],
      trace: {
        status: 'failure',
        branch: null,
        acts: [],
        steps: [],
        why: `Revision ${agent.revision} ist auf diesem Rechner nicht aktiviert`
      }
    }
  }
  const c: Ctx = {
    agent,
    w,
    event,
    nowMs: Date.parse(now),
    events: [],
    effects: [],
    steps: [],
    acts: [],
    bound: {},
    branch: '',
    resume: w.options.resume === 'pointer' ? w.running : null
  }
  const status = evalNode(agent.tree as Node, [], c)
  const why = c.steps
    .filter((s) => s.type !== 'selector' && s.type !== 'sequence')
    .map((s) => `${s.node} = ${s.status}${s.note ? ` (${s.note})` : ''}`)
    .join(' → ')
  return { events: c.events, effects: c.effects, trace: { status, branch: status === 'failure' ? null : c.branch, acts: c.acts, steps: c.steps, why } }
}

/** Ein Takt samt Journalzeilen und neuem Weltbild. Auch das führt keine Wirkung aus. */
export function step(agent: AgentDefinition, world: World, event: AgentInput, now: string): { result: TickResult; entries: JournalEntry[]; world: World } {
  const result = tick({ agent, world, event, now })
  const entries: JournalEntry[] = [
    { kind: 'input', at: now, revision: agent.revision, event },
    ...result.events.map((e): JournalEntry => ({ kind: 'decision', at: now, event: e })),
    ...result.effects.map((e): JournalEntry => ({ kind: 'effect', at: now, effect: e }))
  ]
  return { result, entries, world: entries.reduce(apply, world) }
}

/** Status des Agenten als Wort. */
export function statusWord(agent: AgentDefinition, world: World): string {
  if (validate(agent.tree).length > 0) return 'Verhalten fehlerhaft'
  if (!isActive(agent, world)) return 'braucht dich'
  const entries = Object.values(world.ledger)
  const needsHuman =
    world.brain.fault !== null ||
    world.waitingRuns.length > 0 ||
    entries.some((e) => e.state === 'unclear' || (e.kind === 'request-human' && e.state === 'pending'))
  if (needsHuman) return 'braucht dich'
  return world.thoughts.some((t) => t.state === 'running') ? 'denkt' : 'wartet'
}
