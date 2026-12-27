import { describe, expect, it } from 'vitest'
import { DEFAULT_AUTOPILOT, type AutopilotConfig } from '@src/shared/autopilot/config'
import { autopilotQueue, type AutopilotQueue, type HoldReason, type QueueInput } from '@src/shared/autopilot/queue'
import type { WorktreeView } from '@src/shared/git/worktrees'
import { defaultConfig } from '@src/shared/workflow/config'
import type { Feature, Ticket, WorkflowConfig } from '@src/shared/workflow/model'
import { chooseCopies, type BoardWorktree } from '@src/shared/workflow/worktree-tickets'
import { feature as buildFeature, session, ticket as buildTicket } from '../../builders'

const workflow = defaultConfig(
  { inbox: 'Eingang', clarify: 'Klären', ready: 'Bereit', build: 'Bauen', verify: 'Nachprüfen', closed: 'Geschlossen' },
  'P',
  'F',
  'B'
)

/** `feature/nn` oder nur `nn` im Feature `f`. */
const split = (id: string): [string, string] => {
  const [feature = 'f', number = id] = id.includes('/') ? id.split('/') : []
  return [feature, number]
}

/** Ein Ticket im Feature `f` (ohne Angabe), ab Werk ein freigegebener `task` in „Bereit“. */
function ticket(id: string, fields: Parameters<typeof buildTicket>[0] = {}): Ticket {
  const [feature, number] = split(id)
  return buildTicket({
    path: `.scratch/${feature}/issues/${number}-t.md`,
    feature,
    number,
    title: `T${number}`,
    stage: 'ready',
    ...fields
  })
}

/** Ein Feature, hier ab Werk für den Autopilot markiert (always-on-agents/20); das Board liest es sonst als aus. */
const feature = (id: string, fields: Parameters<typeof buildFeature>[0] = {}): Feature =>
  buildFeature({ id, path: `.scratch/${id}`, title: id, autopilot: true, ...fields })

type View = Pick<WorktreeView, 'path' | 'owner' | 'state' | 'since'>

/** Der Worktree eines Tickets, Branch `minimap/<feature>/<nn-slug>`. */
const ticketWorktree = (id: string, fields: Partial<View> = {}): View => {
  const [featureId, number] = split(id)
  return {
    path: `/wt/${featureId}-${number}`,
    owner: { kind: 'ticket', feature: featureId, number },
    state: { kind: 'clean' },
    since: 1,
    ...fields
  }
}

function queue(
  input: Partial<Omit<QueueInput, 'autopilot'>> & { autopilot?: Partial<AutopilotConfig> } = {}
): AutopilotQueue {
  return autopilotQueue({
    workflow,
    features: [feature('f')],
    tickets: [],
    worktrees: [],
    sessions: [],
    ...input,
    autopilot: { ...DEFAULT_AUTOPILOT, ...input.autopilot }
  })
}

const reasons = (result: AutopilotQueue): HoldReason[] => result.held.map(({ reason }) => reason)

const numbers = (entries: readonly { ticket: Ticket }[]): string[] =>
  entries.map(({ ticket: one }) => (one.feature === 'f' ? one.number : `${one.feature}/${one.number}`))

describe('Abholbar (Q2)', () => {
  it('ist ein freigegebener task in der Auslöserspalte, ohne Worktree', () => {
    const result = queue({ tickets: [ticket('01')] })
    expect(result.pickable).toEqual([{ ticket: ticket('01') }])
  })

  it('liest den Typ wie der Start: Groß- und Kleinschreibung zählt nicht', () => {
    const result = queue({ tickets: [ticket('01', { type: 'Bug' }), ticket('02', { type: 'TASK' })] })
    expect(numbers(result.pickable)).toEqual(['01', '02'])
  })

  it('ist auch ein bug', () => {
    expect(numbers(queue({ tickets: [ticket('01', { type: 'bug' })] }).pickable)).toEqual(['01'])
  })

  it('sind research, prototype, grilling und review nie, auch in der Auslöserspalte', () => {
    const tickets = ['research', 'prototype', 'grilling', 'review', 'chore'].map((type, index) =>
      ticket(`0${index + 1}`, { type })
    )
    const result = queue({ tickets })
    expect(result.pickable).toEqual([])
    expect(reasons(result)).toEqual(['type', 'type', 'type', 'type', 'type'])
  })

  it('ist kein Ticket außerhalb der Auslöserspalte', () => {
    const result = queue({ tickets: [ticket('01', { stage: 'build' }), ticket('02', { stage: 'verify' })] })
    expect(result.pickable).toEqual([])
    expect(result.held).toEqual([])
  })

  it('ist keins, solange ein Blocked by offen ist', () => {
    const result = queue({ tickets: [ticket('01', { blockedBy: ['02'] }), ticket('02', { stage: 'build' })] })
    expect(result.pickable).toEqual([])
    expect(result.held).toEqual([{ ticket: ticket('01', { blockedBy: ['02'] }), reason: 'blocked' }])
  })

  it('ist keins, wenn es ein Blocked by gar nicht gibt', () => {
    expect(queue({ tickets: [ticket('01', { blockedBy: ['09'] })] }).held.map(({ reason }) => reason)).toEqual([
      'blocked'
    ])
  })

  it('ist eins, wenn alle Blocked by resolved sind, auch archiviert nach dem Schließen', () => {
    const tickets = [
      ticket('01', { blockedBy: ['02', '03'] }),
      ticket('02', { status: 'resolved' }),
      ticket('03', { status: 'archived', archivedFrom: 'resolved' })
    ]
    expect(numbers(queue({ tickets }).pickable)).toEqual(['01'])
  })

  it('ist keins, solange ein Blocked by nur in seinem ungemergten Worktree resolved ist (Q50)', () => {
    const tickets = [ticket('01', { blockedBy: ['02'] }), ticket('02', { status: 'resolved', worktree: '/wt/f-02' })]
    expect(reasons(queue({ tickets, doneInMain: [] }))).toEqual(['blocked'])
  })

  it('ist eins, wenn ein Blocked by im Hauptordner resolved ist, auch wenn sein Worktree anderes sagt (Q50)', () => {
    const blocker = ticket('02', { stage: 'build', worktree: '/wt/f-02' })
    const result = queue({ tickets: [ticket('01', { blockedBy: ['02'] }), blocker], doneInMain: [blocker.path] })
    expect(numbers(result.pickable)).toEqual(['01'])
  })

  it('zählt Blocked by in nicht markierten Features mit', () => {
    const tickets = [ticket('01', { blockedBy: ['other/04'] }), ticket('other/04', { status: 'resolved' })]
    const result = queue({
      tickets,
      features: [feature('f'), feature('other', { autopilot: false })]
    })
    expect(numbers(result.pickable)).toEqual(['01'])
  })

  it('ist keins, solange an ihm eine Session lebt', () => {
    const result = queue({
      tickets: [ticket('01', { sessions: ['s1'] })],
      sessions: [session({ id: 's1', status: 'running', location: 'background' })]
    })
    expect(result.pickable).toEqual([])
    expect(reasons(result)).toEqual(['live'])
  })

  it('erkennt die Session auch unter einer früheren ID', () => {
    const result = queue({
      tickets: [ticket('01', { sessions: ['alt'] })],
      sessions: [session({ id: 'neu', replaces: ['alt'], status: 'free', location: 'app' })]
    })
    expect(reasons(result)).toEqual(['live'])
  })

  it('ist eins, wenn die verknüpfte Session beendet oder archiviert ist', () => {
    const result = queue({
      tickets: [ticket('01', { sessions: ['s1'] }), ticket('02', { sessions: ['s2'] })],
      sessions: [
        session({ id: 's1', status: 'ended', location: 'nowhere' }),
        session({ id: 's2', status: 'free', location: 'app', archived: true })
      ]
    })
    expect(numbers(result.pickable)).toEqual(['01', '02'])
  })

  it('ist keins in needs-triage oder needs-info, auch wenn es in der Auslöserspalte landet', () => {
    // needs-triage zeigt auf eine Spalte, die es nicht gibt: Das Ticket fällt in die Auffangspalte „Bereit“.
    const odd: WorkflowConfig = {
      ...workflow,
      fallback: 'ready',
      mapping: { ...workflow.mapping, 'needs-triage': 'weg', 'needs-info': 'weg' }
    }
    const result = queue({
      workflow: odd,
      tickets: [ticket('01', { status: 'needs-triage' }), ticket('02', { status: 'needs-info' })]
    })
    expect(result.pickable).toEqual([])
    expect(reasons(result)).toEqual(['triage', 'triage'])
  })

  it('ist keins in ready-for-human: Das setzt ein Mensch um, auch als task oder bug in der Auslöserspalte', () => {
    const result = queue({
      tickets: [ticket('01', { status: 'ready-for-human' }), ticket('02', { status: 'ready-for-human', type: 'bug' })]
    })
    expect(result.pickable).toEqual([])
    expect(reasons(result)).toEqual(['human', 'human'])
  })

  it('ist kein archiviertes oder eingestelltes (wontfix) Ticket, auch mit stage der Auslöserspalte', () => {
    const odd: WorkflowConfig = { ...workflow, fallback: 'ready' }
    const result = queue({
      workflow: odd,
      tickets: [ticket('01', { status: 'archived' }), ticket('02', { status: 'wontfix' })]
    })
    expect(result.pickable).toEqual([])
    expect(reasons(result)).toEqual(['closed', 'closed'])
  })
})

describe('Markierung „Autopilot“ (Q86, ändert Q3)', () => {
  const features = [
    feature('f', { autopilot: false }),
    feature('g', { epic: 'farm' }),
    feature('h', { epic: 'stadt', autopilot: false })
  ]
  const tickets = [ticket('01'), ticket('g/01'), ticket('h/01')]

  it('holt nur Tickets markierter Features, unabhängig von der alten lokalen Auswahl (Q3)', () => {
    expect(numbers(queue({ features, tickets }).pickable)).toEqual(['g/01'])
    const old: Partial<AutopilotConfig> = { scope: { kind: 'picked', features: ['f'], epics: ['stadt'] } }
    expect(numbers(queue({ features, tickets, autopilot: old }).pickable)).toEqual(['g/01'])
  })

  it('holt ohne markiertes Feature nichts, auch mit „alle Features“ in der alten lokalen Auswahl', () => {
    const none = features.map((one) => ({ ...one, autopilot: false }))
    const result = queue({ features: none, tickets, autopilot: { scope: { kind: 'all' } } })
    expect(result.pickable).toEqual([])
    expect(result.held).toEqual([])
    expect(numbers(result.unpicked)).toEqual(['g/01', 'h/01', '01'])
    // Auch nicht aus einem Feature, das das Board nicht kennt.
    expect(queue({ features: [], tickets: [ticket('01')] }).pickable).toEqual([])
  })

  it('hält Tickets markierter Features mit Grund zurück, die der anderen stehen unter unpicked (Q57)', () => {
    const result = queue({
      features,
      tickets: [ticket('g/02', { blockedBy: ['09'] }), ticket('02', { blockedBy: ['09'] })]
    })
    expect(reasons(result)).toEqual(['blocked'])
    expect(numbers(result.held)).toEqual(['g/02'])
    expect(result.unpicked).toEqual([{ ticket: ticket('02', { blockedBy: ['09'] }), reason: 'blocked' }])
  })

  it('begrenzt nur das Abholen: Beanspruchte und hängengebliebene Tickets nicht markierter Features bleiben (Q51)', () => {
    const missing = ticketWorktree('h/05', { state: { kind: 'missing' } })
    const result = queue({
      features: features.map((one) => ({ ...one, autopilot: false })),
      // h/04 in der Auslöserspalte ist weder abholbar noch zurückgehalten: Es holt sie nur nicht.
      tickets: [
        ticket('g/02', { stage: 'build' }),
        ticket('h/02', { stage: 'verify' }),
        ticket('h/04'),
        ticket('h/05')
      ],
      worktrees: [ticketWorktree('g/02'), ticketWorktree('h/02'), missing]
    })
    expect(numbers(result.stuck)).toEqual(['g/02'])
    expect(numbers(result.claimed)).toEqual(['h/02'])
    expect(result.pickable).toEqual([])
    // Nur der fehlende Worktree bleibt sichtbar: Er steht unter „Hängengeblieben“.
    expect(reasons(result)).toEqual(['worktree-missing'])
  })

  it('lässt eingestellte Features weg, auch markiert', () => {
    const result = queue({ features: [feature('f', { sunset: true })], tickets: [ticket('01')] })
    expect(result.pickable).toEqual([])
  })
})

describe('Beansprucht (Q12, Q24)', () => {
  it('ist ein Ticket mit Worktree außerhalb der Auslöserspalte', () => {
    const live = session({ id: 's1', status: 'running', location: 'background' })
    const result = queue({
      tickets: [ticket('01', { stage: 'build', sessions: ['s1'] }), ticket('02', { stage: 'verify' })],
      worktrees: [ticketWorktree('01'), ticketWorktree('02')],
      sessions: [live]
    })
    expect(result.claimed).toEqual([
      { ticket: ticket('01', { stage: 'build', sessions: ['s1'] }), worktree: '/wt/f-01' },
      { ticket: ticket('02', { stage: 'verify' }), worktree: '/wt/f-02' }
    ])
    expect(result.pickable).toEqual([])
  })

  it('erkennt den Worktree am Branch-Besitzer, auch mit Nummer ohne führende Null', () => {
    const result = queue({
      tickets: [ticket('07', { stage: 'verify' })],
      worktrees: [ticketWorktree('07', { owner: { kind: 'ticket', feature: 'f', number: '7' } })]
    })
    expect(numbers(result.claimed)).toEqual(['07'])
  })

  it('zählt den Worktree eines Features oder eines anderen Tickets nicht als Anspruch', () => {
    const result = queue({
      tickets: [ticket('01')],
      worktrees: [
        { path: '/wt/f-feature', owner: { kind: 'feature', feature: 'f' }, state: { kind: 'clean' }, since: 1 },
        ticketWorktree('g/01'),
        ticketWorktree('02'),
        { path: '/wt/frei', owner: { kind: 'none' }, state: null, since: 1 }
      ]
    })
    expect(result.pickable).toEqual([{ ticket: ticket('01') }])
  })

  it('ist wieder abholbar für denselben Worktree, wenn es zurück in der Auslöserspalte steht', () => {
    const result = queue({ tickets: [ticket('01')], worktrees: [ticketWorktree('01')] })
    expect(result.pickable).toEqual([{ ticket: ticket('01'), worktree: '/wt/f-01' }])
    expect(result.claimed).toEqual([])
  })

  it('ist zurück in der Auslöserspalte nicht abholbar, solange im Worktree eine Session lebt', () => {
    const result = queue({
      tickets: [ticket('01')],
      worktrees: [ticketWorktree('01')],
      sessions: [session({ id: 's9', status: 'running', location: 'background', worktree: '/wt/f-01' })]
    })
    expect(result.pickable).toEqual([])
    expect(reasons(result)).toEqual(['live'])
  })

  it('erkennt den Worktree wie der Start, auch wenn der Branch das Feature als Slug trägt', () => {
    const result = queue({
      features: [feature('Karte')],
      tickets: [ticket('Karte/01', { stage: 'build' })],
      worktrees: [ticketWorktree('Karte/01', { owner: { kind: 'ticket', feature: 'karte', number: '1' } })]
    })
    expect(result.stuck).toEqual([{ ticket: ticket('Karte/01', { stage: 'build' }), worktree: '/wt/Karte-01' }])
  })

  it('wählt unter mehreren Worktrees eines Tickets wie der Dialog „Session starten“ (Q48): mit Ordner, dann der neueste', () => {
    const result = queue({
      tickets: [ticket('01')],
      worktrees: [
        ticketWorktree('01', { path: '/a/erst', since: 1 }),
        ticketWorktree('01', { path: '/b/zweit', since: 5 }),
        ticketWorktree('01', { path: '/c/dritt', state: { kind: 'missing' }, since: 9 })
      ]
    })
    expect(result.pickable).toEqual([{ ticket: ticket('01'), worktree: '/b/zweit' }])
  })
})

describe('Hängengeblieben (Q13)', () => {
  it('ist ein Ticket mit Worktree, ohne lebende Session, nicht in Auslöser- oder Prüfspalte, offen', () => {
    const result = queue({ tickets: [ticket('01', { stage: 'build' })], worktrees: [ticketWorktree('01')] })
    expect(result.stuck).toEqual([{ ticket: ticket('01', { stage: 'build' }), worktree: '/wt/f-01' }])
    expect(result.claimed).toEqual([])
  })

  it('ist keins, solange eine Session am Ticket oder im Worktree lebt', () => {
    const result = queue({
      tickets: [ticket('01', { stage: 'build', sessions: ['s1'] }), ticket('02', { stage: 'build' })],
      worktrees: [ticketWorktree('01'), ticketWorktree('02')],
      sessions: [
        session({ id: 's1', status: 'needs-you', location: 'background' }),
        session({ id: 's2', status: 'running', location: 'background', worktree: '/wt/f-02' })
      ]
    })
    expect(result.stuck).toEqual([])
    expect(numbers(result.claimed)).toEqual(['01', '02'])
  })

  it('ist eins, wenn am Ticket und im Worktree nur freie oder beendete Sessions warten (roter Check)', () => {
    const result = queue({
      tickets: [ticket('01', { stage: 'build', sessions: ['s1'] })],
      worktrees: [ticketWorktree('01')],
      sessions: [
        session({ id: 's1', status: 'free', location: 'background', worktree: '/wt/f-01' }),
        session({ id: 's2', status: 'ended', location: 'nowhere', worktree: '/wt/f-01' })
      ]
    })
    expect(numbers(result.stuck)).toEqual(['01'])
  })

  it('hält in der Auslöserspalte auch eine freie Session im Worktree als lebend zurück: kein Start daneben', () => {
    const result = queue({
      tickets: [ticket('01')],
      worktrees: [ticketWorktree('01')],
      sessions: [session({ id: 's1', status: 'free', location: 'background', worktree: '/wt/f-01' })]
    })
    expect(reasons(result)).toEqual(['live'])
  })

  it('ist keins in der Prüfspalte oder geschlossen', () => {
    const result = queue({
      tickets: [ticket('01', { stage: 'verify' }), ticket('02', { status: 'resolved' })],
      worktrees: [ticketWorktree('01'), ticketWorktree('02')]
    })
    expect(result.stuck).toEqual([])
    expect(numbers(result.claimed)).toEqual(['01', '02'])
  })

  it('ist keins, wenn das Ticket archiviert oder wontfix ist', () => {
    const result = queue({
      tickets: [
        ticket('01', { status: 'archived', stage: 'build' }),
        ticket('02', { status: 'wontfix', stage: 'build' })
      ],
      worktrees: [ticketWorktree('01'), ticketWorktree('02')]
    })
    expect(result.stuck).toEqual([])
    expect(numbers(result.claimed)).toEqual(['01', '02'])
  })

  it('wird nie von selbst abholbar', () => {
    const result = queue({ tickets: [ticket('01', { stage: 'build' })], worktrees: [ticketWorktree('01')] })
    expect(result.pickable).toEqual([])
  })
})

describe('Aufgeräumter oder entfernter Worktree (Q37)', () => {
  it('macht ein Ticket wieder abholbar, sobald Git den Worktree nicht mehr nennt', () => {
    const tickets = [ticket('01')]
    expect(queue({ tickets, worktrees: [] }).pickable).toEqual([{ ticket: ticket('01') }])
  })

  it('hält ein Ticket mit fehlendem Ordner zurück, solange Git den Eintrag noch führt', () => {
    const result = queue({ tickets: [ticket('01')], worktrees: [ticketWorktree('01', { state: { kind: 'missing' } })] })
    expect(result.pickable).toEqual([])
    expect(reasons(result)).toEqual(['worktree-missing'])
  })

  it('zählt einen zusammengeführten Worktree weiter als Anspruch', () => {
    const result = queue({
      tickets: [ticket('01', { stage: 'verify' })],
      worktrees: [ticketWorktree('01', { state: { kind: 'merged' } })]
    })
    expect(numbers(result.claimed)).toEqual(['01'])
  })
})

describe('Spalte aus der Fassung im Worktree (worktree-management Q10)', () => {
  const worktree: BoardWorktree = {
    path: '/wt/f-01',
    owner: { kind: 'ticket', feature: 'f', number: '01' },
    changed: [],
    committed: []
  }

  it('ist beansprucht, wenn der Hauptordner „Bereit“ sagt, die Fassung im Worktree aber „Bauen“', () => {
    const tickets = chooseCopies(
      [ticket('01', { markdown: 'haupt' })],
      [{ worktree, tickets: [ticket('01', { stage: 'build', markdown: 'wt', worktree: '/wt/f-01' })] }]
    )
    const result = queue({ tickets, worktrees: [ticketWorktree('01')] })
    expect(result.pickable).toEqual([])
    expect(numbers(result.stuck)).toEqual(['01'])
  })

  it('ist abholbar für den Worktree, wenn die Fassung dort zurück in „Bereit“ steht', () => {
    const tickets = chooseCopies(
      [ticket('01', { stage: 'build', markdown: 'haupt' })],
      [{ worktree, tickets: [ticket('01', { markdown: 'wt', worktree: '/wt/f-01' })] }]
    )
    const result = queue({ tickets, worktrees: [ticketWorktree('01')] })
    expect(result.pickable.map(({ worktree: path }) => path)).toEqual(['/wt/f-01'])
  })
})

describe('Reihenfolge (Q87)', () => {
  it('folgt den Listen, dann den übrigen Titeln je Epic und zuletzt der Liste ohne Epic', () => {
    const features = [
      feature('a'),
      feature('z'),
      feature('b', { epic: 'zweit' }),
      feature('c', { epic: 'erst', title: 'Zoo' }),
      feature('e', { epic: 'erst', title: 'Auto' }),
      feature('x', { epic: 'erst' }),
      feature('d', { epic: 'fremd' })
    ]
    const config: WorkflowConfig = {
      ...workflow,
      epics: [
        { id: 'erst', title: 'Erst', description: '', features: ['x'] },
        { id: 'zweit', title: 'Zweit', description: '', features: [] }
      ],
      looseFeatures: ['z']
    }
    const tickets = features.map(({ id }) => ticket(id + '/01'))
    const result = queue({ workflow: config, features, tickets })
    expect(numbers(result.pickable)).toEqual(['x/01', 'e/01', 'c/01', 'b/01', 'd/01', 'z/01', 'a/01'])
  })

  it('ordnet innerhalb des Features nach kleinster Ticketnummer', () => {
    const tickets = [ticket('100'), ticket('10'), ticket('09')]
    expect(numbers(queue({ tickets }).pickable)).toEqual(['09', '10', '100'])
  })
  it('gilt auch für beanspruchte, hängengebliebene und zurückgehaltene Tickets', () => {
    const tickets = [
      ticket('03', { stage: 'build' }),
      ticket('01', { stage: 'build' }),
      ticket('02', { stage: 'build' })
    ]
    const result = queue({ tickets, worktrees: [ticketWorktree('03'), ticketWorktree('01'), ticketWorktree('02')] })
    expect(numbers(result.stuck)).toEqual(['01', '02', '03'])
  })
})

describe('Auslöserspalte der Warteschlange (Q35)', () => {
  it('fällt bei einer ungültigen auf „Bereit“ zurück und sagt das', () => {
    const result = queue({ tickets: [ticket('01')], autopilot: { trigger: 'build' } })
    expect(result.trigger).toEqual({ kind: 'fallback', column: 'ready' })
    expect(numbers(result.pickable)).toEqual(['01'])
  })

  it('holt ohne gültige Auslöserspalte nichts, kennt aber weiter Beanspruchte und Hängengebliebene', () => {
    const result = queue({
      workflow: { ...workflow, sessionTarget: '' },
      tickets: [ticket('01'), ticket('02', { stage: 'build' })],
      worktrees: [ticketWorktree('02')]
    })
    expect(result.trigger).toEqual({ kind: 'none', reason: 'no-target' })
    expect(result.pickable).toEqual([])
    expect(numbers(result.stuck)).toEqual(['02'])
  })
})
