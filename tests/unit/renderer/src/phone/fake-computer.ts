/** Der Rechner aus Sicht der Handyseite: beantwortet `fetch` wie `src/main/adapters/remote-control`. */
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
import type { RemotePull, RemotePullAnswer, RemotePullList, RemotePullSessions } from '@src/shared/remote/pulls'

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
  const sent: Sent[] = []
  const streams = new Set<ReadableStreamDefaultController<Uint8Array>>()
  const state = {
    online: true,
    invitation: '123456',
    token: 'zugang',
    control: false,
    start: false,
    pulls: false,
    /** Warum dieser Rechner Eingaben ablehnt; ohne Grund nimmt er sie an. */
    refuse: undefined as RemoteInputRefusal | undefined
  }
  const projects: RemoteProject[] = []
  const pulls: RemotePullList = { rows: [], projects: [] }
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
        [remoteHeaders.pulls]: String(state.pulls)
      }
    })
  }
  function pair(token: string | undefined): Response {
    if (token !== state.invitation) return new Response('', { status: 401 })
    state.invitation = ''
    return new Response(state.token)
  }
  function receive(path: string, body: unknown): Response {
    sent.push({ path, body })
    if (path === remotePaths.start) {
      const answer = state.start ? starts.shift() : undefined
      if (answer === 'lost') throw new TypeError('Failed to fetch')
      if (answer === 'pending') return new Response('', { status: 202 })
      return answer ? Response.json(answer) : new Response('', { status: 403 })
    }
    return state.refuse ? Response.json({ reason: state.refuse }, { status: 409 }) : new Response(null, { status: 204 })
  }
  function readPullSessions(id: string): Response {
    const { startIn, ...rest } = pullSessions.get(id) ?? { sessions: [] }
    return Response.json({ ...rest, ...(state.start && startIn && { startIn }) })
  }
  function readPulls(path: string): Response {
    const ofPull = idIn(remoteItems.pullSessions, path)
    if (state.pulls && ofPull !== undefined) return readPullSessions(ofPull)
    if (state.pulls && path === remotePaths.pulls) return Response.json(pulls)
    const view = state.pulls && pullViews.get(idIn(remoteItems.pull, path) ?? '')
    if (view === 'pending') return new Response('', { status: 202 })
    return view ? Response.json(view) : new Response('', { status: 404 })
  }
  function page(id: string, before?: number): RemoteHistory | undefined {
    const all = histories.get(id)
    if (!all) return undefined
    const end = before ?? all.length
    const from = Math.max(0, end - PAGE)
    return { from, entries: all.slice(from, end) }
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
  function read(path: string): Response {
    reads.push(path)
    if (path === remotePaths.sessions) return Response.json(rows)
    if (path === remotePaths.projects) return state.start ? Response.json(projects) : new Response('', { status: 403 })
    const [id, before] = idIn(remoteItems.history, path)?.split('/') ?? []
    if (id) return Response.json(page(id, Number(before)))
    const project = idIn(remoteItems.offer, path)
    if (project !== undefined) {
      const offer = offers.get(project)
      return offer ? Response.json(offer) : new Response('', { status: 404 })
    }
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
    sent,
    state,
    projects,
    pulls,
    pullViews,
    pullSessions,
    reads,
    offers,
    starts,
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
      views.set(row.id, { sequence: 1, status: full.status, turns: [], writable: false, ...view })
    },
    addPull(row: Partial<RemotePull> & { id: string }): RemotePull {
      const full: RemotePull = {
        title: row.id,
        project: 'minimap',
        stage: 'design',
        draft: true,
        mine: false,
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
