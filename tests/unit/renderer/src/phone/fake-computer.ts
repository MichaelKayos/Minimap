/** Der Rechner aus Sicht der Handyseite: beantwortet `fetch` wie `src/main/adapters/remote-control`. */
import { vi } from 'vitest'
import {
  idIn,
  remoteHeaders,
  remoteItems,
  remotePaths,
  type RemoteAction,
  type RemoteHistory,
  type RemoteInputRefusal,
  type RemoteOffer,
  type RemoteProject,
  type RemoteRow,
  type RemoteStarted,
  type RemoteView
} from '@src/shared/remote'
import type { RemoteTarget, RemotePublished } from '@src/shared/remote/publish'
import type {
  RemoteHanded,
  RemoteHandover,
  RemotePull,
  RemotePullAnswer,
  RemotePullList,
  RemotePullSessions
} from '@src/shared/remote/pulls'
import type { RemoteKnownProject, RemoteProjectOpen, RemoteProjectOpened } from '@src/shared/remote/projects'
import { fakeInbox } from './fake-inbox'

export interface Sent {
  path: string
  body: unknown
}

/** So viele Einträge schickt dieser Rechner auf einmal. */
export const PAGE = 4

export function fakeComputer() {
  const rows: RemoteRow[] = []
  const views = new Map<string, RemoteView>()
  /** Der ganze Verlauf je Session; davon geht wie am Rechner nur ein Ausschnitt hinaus. */
  const histories = new Map<string, RemoteHistory['entries']>()
  /** Fertige Aufträge und das Eigene eines Zweigs je Session, mit Stellen im ganzen Verlauf. */
  const marks = new Map<string, Pick<RemoteHistory, 'turns' | 'own'>>()
  const sent: Sent[] = []
  const streams = new Set<ReadableStreamDefaultController<Uint8Array>>()
  const state = {
    online: true,
    invitation: '123456',
    token: 'zugang',
    control: false,
    start: false,
    pulls: false,
    inbox: false,
    /** Warum dieser Rechner Eingaben ablehnt; ohne Grund nimmt er sie an. */
    refuse: undefined as RemoteInputRefusal | undefined
  }
  const inbox = fakeInbox()
  const projects: RemoteProject[] = []
  /** Zuletzt geöffnete Projekte ohne Fenster, und was der Rechner auf das Öffnen antwortet. */
  const closed: RemoteProject[] = []
  const open = vi.fn<(order: RemoteProjectOpen) => RemoteProjectOpened | 'lost'>(({ project }) => {
    const at = closed.findIndex(({ id }) => id === project)
    if (at < 0) return { reason: 'missing' }
    projects.push(...closed.splice(at, 1))
    return {}
  })
  const known = (): RemoteKnownProject[] => [
    ...projects,
    ...(state.start ? closed : []).map((project) => ({ ...project, closed: true as const }))
  ]
  function openProject(order: RemoteProjectOpen): Response {
    if (!state.start) return new Response('', { status: 403 })
    const answer = open(order)
    if (answer === 'lost') throw new TypeError('Failed to fetch')
    return Response.json(answer)
  }
  const pulls: RemotePullList = { rows: [], branches: [], projects: [] }
  /** Einzelheiten je Pull Request; `pending`: Der Rechner liest noch. */
  const pullViews = new Map<string, RemotePullAnswer | 'pending'>()
  /** Sessions je Pull Request; ohne Eintrag kennt der Rechner ihn nicht. */
  const pullSessions = new Map<string, RemotePullSessions>()
  /** Jede gelesene Adresse. */
  const reads: string[] = []
  /** Angebot je Projekt; ohne Eintrag ist es nicht (mehr) offen. */
  const offers = new Map<string, RemoteOffer>()
  /** Antworten auf den nächsten Start der Reihe nach; `pending`: Der Rechner arbeitet noch daran. */
  const starts: (RemoteStarted | 'pending' | 'lost')[] = []
  /** Wohin der Draft-PR einer Idee ginge, und die Antworten auf „Draft-PR anlegen“ der Reihe nach. */
  const places = new Map<string, RemoteTarget>()
  const published: (RemotePublished | 'pending' | 'lost')[] = []

  /** Antworten auf die Übergabe eines Pull Requests der Reihe nach; ohne Eintrag gelingt sie. */
  const handed: (RemoteHanded | 'lost')[] = []

  /** Die Antwort als JSON, ohne eine der Status, mit dem der Rechner ablehnt. */
  const found = (answer: object | false | undefined, refusal: number): Response =>
    answer ? Response.json(answer) : new Response('', { status: refusal })

  function events(signal: AbortSignal | null | undefined): Response {
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        streams.add(controller)
        controller.enqueue(new TextEncoder().encode('data: changed\n\n'))
        signal?.addEventListener('abort', () => {
          if (streams.delete(controller)) controller.error(new Error('abgebrochen'))
        })
      }
    })
    return new Response(body, {
      headers: {
        [remoteHeaders.device]: 'a7f31c',
        [remoteHeaders.control]: String(state.control),
        [remoteHeaders.start]: String(state.start),
        [remoteHeaders.pulls]: String(state.pulls),
        [remoteHeaders.inbox]: String(state.inbox)
      }
    })
  }
  function pair(token: string | undefined): Response {
    if (token !== state.invitation) return new Response('', { status: 401 })
    state.invitation = ''
    return new Response(state.token)
  }
  function hand({ pull, move }: RemoteHandover): Response {
    if (!state.start) return new Response('', { status: 403 })
    const answer = handed.shift() ?? {}
    if (answer === 'lost') throw new TypeError('Failed to fetch')
    const row = pulls.rows.find(({ id }) => id === pull)
    if (row && !answer.reason) {
      delete row.ready
      delete row.handover
      delete row.question
      Object.assign(row, move === 'take-back' ? { ready: true } : { handover: 'queued' })
    }
    return Response.json(answer)
  }
  function sync(): Response {
    for (const project of pulls.projects) Object.assign(project, { syncedMs: 0, fetchedMs: 0 })
    return Response.json({})
  }
  /** Die nächste vorbereitete Antwort auf einen Start oder einen Draft-PR; beides braucht das Recht dazu. */
  function begin(answers: (object | 'pending' | 'lost')[]): Response {
    const answer = state.start ? answers.shift() : undefined
    if (answer === 'lost') throw new TypeError('Failed to fetch')
    if (answer === 'pending') return new Response('', { status: 202 })
    return found(answer, 403)
  }
  function receive(path: string, body: unknown): Response {
    if (path !== remotePaths.outcome) sent.push({ path, body })
    // Er kennt keine Kennung: Das Handy schickt den ganzen Auftrag noch einmal.
    if (path === remotePaths.outcome) return new Response('', { status: 404 })
    if (path === remotePaths.switcher) return openProject(body as RemoteProjectOpen)
    const taken = inbox.receive(path, body)
    if (taken) return state.start ? taken : new Response('', { status: 403 })
    if (path === remotePaths.sync) return sync()
    if (path === remotePaths.handover) return hand(body as RemoteHandover)
    if (path === remotePaths.start) return begin(starts)
    if (path === remotePaths.publish) return begin(published)
    return state.refuse ? Response.json({ reason: state.refuse }, { status: 409 }) : new Response(null, { status: 204 })
  }
  function readPullSessions(id: string): Response {
    const { startIn, ...rest } = pullSessions.get(id) ?? { sessions: [] }
    return Response.json({ ...rest, ...(state.start && startIn && { startIn }) })
  }
  function readWaiting(): Response {
    return Response.json({
      pulls: pulls.rows.flatMap(({ id, handover }) => (handover === 'question' ? [id] : [])),
      red: pulls.rows.flatMap(({ id, handover, ci }) => (ci === 'failed' && !handover ? [id] : []))
    })
  }
  function readPulls(path: string): Response {
    if (!state.pulls) return new Response('', { status: 404 })
    const ofPull = idIn(remoteItems.pullSessions, path)
    if (ofPull !== undefined) return readPullSessions(ofPull)
    if (path === remotePaths.pulls) return Response.json(pulls)
    if (path === remotePaths.waiting) return readWaiting()
    const view = pullViews.get(idIn(remoteItems.pull, path) ?? '')
    return view === 'pending' ? new Response('', { status: 202 }) : found(view, 404)
  }
  function page(id: string, before?: number): RemoteHistory | undefined {
    const all = histories.get(id)
    if (!all) return undefined
    const end = before ?? all.length
    const from = Math.max(0, end - PAGE)
    const { turns, own } = marks.get(id) ?? {}
    return {
      from,
      entries: all.slice(from, end),
      ...(turns && { turns: turns.filter(({ at }) => at > from && at <= end) }),
      ...(own !== undefined && own >= from && own < end && { own })
    }
  }
  /** Was das Handy nur mit dem passenden Recht erfährt. */
  function withRights({ requests, runId, continueIn }: RemoteView) {
    return {
      requests: state.control ? requests : undefined,
      runId: state.control || state.start ? runId : undefined,
      continueIn: state.start ? continueIn : undefined
    }
  }
  function readChat(id: string): Response {
    const view = views.get(id)
    if (!view) return new Response('', { status: 404 })
    // Was `undefined` ist, fehlt in der Antwort.
    return Response.json({ ...view, history: page(id), control: state.control, ...withRights(view) })
  }
  /** `range`: Kennung der Session und die Stelle, vor der es weitergeht. */
  function readEarlier(range: string): Response {
    const [id = '', before] = range.split('/')
    return Response.json(page(id, Number(before)))
  }
  function read(path: string): Response {
    reads.push(path)
    if (path === remotePaths.sessions) return Response.json(rows)
    if (path === remotePaths.projects) return found(state.start && projects, 403)
    if (path === remotePaths.switcher) return Response.json(known())
    const earlier = idIn(remoteItems.history, path)
    if (earlier !== undefined) return readEarlier(earlier)
    const project = idIn(remoteItems.offer, path)
    if (project !== undefined) return found(offers.get(project), 404)
    const idea = idIn(remoteItems.place, path)
    if (idea !== undefined) return found(state.start && places.get(idea), 403)
    const ofInbox = state.inbox ? inbox.read(path) : undefined
    if (ofInbox) return ofInbox
    const chat = idIn(remoteItems.chat, path)
    return chat === undefined ? readPulls(path) : readChat(chat)
  }

  /** Der Rechner hält eine Anfrage, bevor er 202 antwortet. */
  const held = (signal: AbortSignal | null | undefined) =>
    new Promise<void>((resolve, reject) => {
      setTimeout(resolve, 1_000)
      signal?.addEventListener('abort', () => reject(new Error('abgebrochen')))
    })

  async function fetch(path: string, init: RequestInit = {}): Promise<Response> {
    init.signal?.throwIfAborted()
    if (!state.online) throw new TypeError('Failed to fetch')
    const token = new Headers(init.headers).get('Authorization')?.slice('Bearer '.length)
    if (path === remotePaths.pair) return pair(token)
    if (token !== state.token) return new Response('', { status: 401 })
    if (path.startsWith(remoteItems.events)) return events(init.signal)
    if (init.method === 'POST') return receive(path, JSON.parse(String(init.body)))
    const answer = read(path)
    if (answer.status === 202) await held(init.signal)
    return answer
  }

  return {
    rows,
    views,
    histories,
    marks,
    sent,
    state,
    inbox,
    projects,
    closed,
    open,
    pulls,
    pullViews,
    pullSessions,
    reads,
    offers,
    starts,
    places,
    published,
    handed,
    fetch,
    add(row: Partial<RemoteRow> & { id: string }, view: Partial<RemoteView> = {}): void {
      const full: RemoteRow = {
        title: row.id,
        project: 'minimap',
        provider: 'claude',
        status: 'free',
        kind: 'native',
        ...row
      }
      rows.push(full)
      views.set(row.id, { sequence: 1, status: full.status, writable: false, ...view })
    },
    addPull(row: Partial<RemotePull> & { id: string }): RemotePull {
      const full: RemotePull = {
        title: row.id,
        project: 'minimap',
        stage: 'design',
        draft: true,
        review: false,
        blocked: false,
        blockers: [],
        ...row
      }
      pulls.rows.push(full)
      if (!pulls.projects.some(({ name }) => name === full.project))
        pulls.projects.push({ name: full.project, syncedMs: 5 * 60_000 })
      return full
    },
    /** Trennt alle offenen Ströme, wie der Rechner, wenn sich Rechte oder Bereiche ändern. */
    drop(): void {
      for (const stream of streams) stream.close()
      streams.clear()
    },
    /** Meldet allen offenen Strömen eine Änderung. */
    changed(): void {
      for (const stream of streams) stream.enqueue(new TextEncoder().encode('data: changed\n\n'))
    },
    actions: (): RemoteAction[] =>
      sent.filter(({ path }) => path === remotePaths.action).map(({ body }) => body as RemoteAction)
  }
}

/** Hält Aufträge an, bis `release` sie zum Rechner lässt. */
export function holdOrders(computer: ReturnType<typeof fakeComputer>): { release(): void } {
  let release = () => {}
  const waiting = new Promise<void>((resolve) => (release = resolve))
  vi.stubGlobal('fetch', async (path: string, init?: RequestInit) => {
    if (init?.method === 'POST') await waiting
    return computer.fetch(path, init)
  })
  return { release: () => release() }
}
