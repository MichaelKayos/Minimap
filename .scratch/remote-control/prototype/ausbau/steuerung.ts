/**
 * Der Zustand des Clickdummys: wo das Handy steht, die Sessions und Pull Requests, und was der Agent auf eine Eingabe
 * hin tut (nachgespielt mit Zeitgebern). Was geschrieben würde, steht im Protokoll des Panels.
 */
import { computed, reactive, ref, watch } from 'vue'
import { useClickdummy } from '@clickdummy/kit'
import { manyPullRequests, manySessions, pullRequests, sessions as sampleSessions } from './daten'
import { createIdeas, sampleIdeas } from './ideen'
import type { RemotePr, RemoteSession } from './modell'
import type { StartChoice } from '@src/renderer/src/phone/start/start-choice'
import { m } from '@src/renderer/src/composables/use-i18n'
import { texte } from './texte'

export type Tab = 'idea' | 'sessions' | 'prs' | 'device'
export type PrTab = 'overview' | 'changes' | 'checks' | 'discussion'
export interface Route {
  tab: Tab
  session?: string
  idea?: string
  /** Der Entwurf statt des Gesprächs. */
  draft?: boolean
  pr?: number
  prTab?: PrTab
  /** Das Formular „Neue Session“, auch zu einem PR oder als Fortsetzung einer Session. */
  form?: { from?: string }
}
export interface Draft extends StartChoice {
  prompt: string
  project: string
  /** Die Session gehört zu diesem Pull Request und führt zu ihm zurück. */
  pr?: number
}

const routes: Record<string, Route> = {
  idee: { tab: 'idea' },
  grilling: { tab: 'idea', idea: 'i-frage' },
  entwurf: { tab: 'idea', idea: 'i-frage', draft: true },
  'entwurf-fertig': { tab: 'idea', idea: 'i-fertig', draft: true },
  'pr-autopilot': { tab: 'prs', pr: 355, prTab: 'overview' },
  'pr-frage': { tab: 'prs', pr: 349, prTab: 'overview' },
  sessions: { tab: 'sessions' },
  freigabe: { tab: 'sessions', session: 's-freigabe' },
  chat: { tab: 'sessions', session: 's-chat' },
  extern: { tab: 'sessions', session: 's-extern' },
  'extern-frage': { tab: 'sessions', session: 's-extern-frage' },
  terminal: { tab: 'sessions', session: 's-terminal' },
  neu: { tab: 'sessions', form: {} },
  fortsetzen: { tab: 'sessions', session: 's-extern', form: { from: 's-extern' } },
  prs: { tab: 'prs' },
  pr: { tab: 'prs', pr: 356, prTab: 'overview' },
  'pr-dateien': { tab: 'prs', pr: 356, prTab: 'changes' },
  'pr-pruefungen': { tab: 'prs', pr: 356, prTab: 'checks' },
  'pr-diskussion': { tab: 'prs', pr: 356, prTab: 'discussion' },
  geraet: { tab: 'device' }
}

function create() {
  const { state, isOn, load, record } = useClickdummy()
  const empty = isOn('leer')
  const sessions = reactive<RemoteSession[]>(empty ? [] : load ? manySessions() : sampleSessions())
  const prs = reactive<RemotePr[]>(empty ? [] : load ? manyPullRequests() : pullRequests())
  const rights = { control: !isOn('ohne-rechte'), start: !isOn('ohne-rechte') }
  const offline = isOn('offline')
  const route = ref<Route>(routes[state.value] ?? { tab: 'idea' })

  // Der Hash folgt der Ansicht, wenn es einen benannten Zustand für sie gibt; das Panel führt umgekehrt.
  let own = false
  watch(
    state,
    (name) => {
      if (!own) route.value = routes[name] ?? { tab: 'sessions' }
    },
    { flush: 'sync' }
  )
  function go(next: Route): void {
    route.value = next
    const known = Object.entries(routes).find(([, value]) => JSON.stringify(value) === JSON.stringify(next))
    if (!known) return
    own = true
    state.value = known[0]
    own = false
  }

  const note = (channel: string, payload: unknown): void => record({ channel, payload })
  const find = (id: string | undefined): RemoteSession | undefined => sessions.find((session) => session.id === id)

  /** Warum das Handy hier nicht schreibt; `undefined`, wenn es darf. */
  function readOnlyReason(session: RemoteSession): 'place' | 'right' | undefined {
    if (session.place === 'chat') return undefined
    if (session.place !== 'terminal') return 'place'
    return rights.control ? undefined : 'right'
  }

  function answerLater(session: RemoteSession, text: string): void {
    session.status = 'running'
    session.ago = 0
    session.version++
    setTimeout(() => {
      session.history.push({ kind: 'tool', name: 'Read', subagent: false }, { kind: 'tool', name: 'Edit', subagent: false })
      session.version++
    }, 1400)
    setTimeout(() => {
      if (session.status !== 'running') return
      session.history.push({ kind: 'message', role: 'assistant', text })
      session.status = 'free'
      session.version++
    }, 4200)
  }
  function send(session: RemoteSession, text: string): void {
    note('remote.prompt', { session: session.title, prompt: text })
    session.history.push({ kind: 'message', role: 'user', text })
    answerLater(session, 'Erledigt. Die betroffenen Tests sind grün.')
  }
  function decide(session: RemoteSession, decision: 'approve' | 'approve-session' | 'deny' | 'reply', text?: string): void {
    note('remote.action', { session: session.title, decision, ...(text && { text }) })
    delete session.request
    delete session.waitingFor
    if (text) session.history.push({ kind: 'message', role: 'user', text })
    answerLater(
      session,
      decision === 'deny'
        ? 'Verstanden, ich lasse die Datei unverändert.'
        : 'Die Änderung ist geschrieben, der neue Test ist grün.'
    )
  }
  function interrupt(session: RemoteSession): void {
    note('remote.interrupt', { session: session.title })
    session.status = 'free'
    session.version++
  }
  function press(session: RemoteSession, key: string): void {
    note('remote.action', { session: session.title, decision: 'key', key })
  }
  function start(draft: Draft): void {
    const words = m().nativeOptions
    const access = draft.profile === 'read-only' ? words.profiles['read-only'] : words.askFirst
    note('remote.start', { ...draft })
    const id = `neu-${sessions.length}`
    sessions.unshift({
      id,
      title: draft.prompt.split('\n')[0]!.slice(0, 80),
      project: draft.project,
      provider: draft.provider === 'ollama' ? 'ollama' : 'claude',
      place: 'chat',
      status: 'running',
      ago: 0,
      model: draft.model,
      access,
      branch: prs.find((pr) => pr.number === draft.pr)?.branch ?? 'main',
      folder: draft.pr ? texte.worktree.pr : draft.folder === 'main' ? texte.worktree.main : texte.worktree.new,
      ...(draft.pr !== undefined && { pr: draft.pr }),
      history: [{ kind: 'message', role: 'user', text: draft.prompt }],
      version: 0
    })
    go(draft.pr === undefined ? { tab: 'sessions', session: id } : { tab: 'prs', pr: draft.pr, session: id })
    answerLater(find(id)!, 'Ich habe mir den Stand angesehen. Der erste Schritt ist klar, ich lege los, sobald du zustimmst.')
  }

  /** Die Antwort auf die Frage des Autopiloten: eine Session am Pull Request, die mit ihr beginnt. */
  function clarify(pr: RemotePr, answer: string, choice: StartChoice): void {
    const question = pr.question?.subject ?? ''
    delete pr.question
    pr.autopilot = 'running'
    start({ ...choice, project: pr.project, pr: pr.number, prompt: `${texte.autopilot.from(pr.number, pr.title)}\n\n> ${question}\n\n${answer}` })
  }

  // Der Abgleich mit GitHub, nachgespielt: alle 12 Sekunden, und jedes Mal kommt der Autopilot ein Ticket weiter.
  const synced = ref(3)
  if (!offline)
    setInterval(() => {
      synced.value = (synced.value + 1) % 12
      if (synced.value) return
      const running = prs.find((pr) => pr.autopilot === 'running')
      const next = running?.tickets.find((ticket) => ticket.state !== 'In Prüfung')
      if (next) next.state = 'In Prüfung'
      else if (running) {
        delete running.autopilot
        running.stage = 'in-review'
      }
      const queued = prs.find((pr) => pr.autopilot === 'queued')
      if (queued && !next) {
        queued.autopilot = 'running'
        queued.stage = 'in-development'
      }
      if (running) running.ago = 0
    }, 1000)

  const ideas = createIdeas({ ideas: empty ? [] : sampleIdeas(), prs, note, fails: isOn('fehler') })
  /** Nicht abgeschickte Texte je Ansicht; sie überleben den Wechsel der Reiter. */
  const drafts = reactive<Record<string, string>>({})
  const waiting = computed(() => sessions.filter((session) => session.status === 'needs-you').length)
  const projects = computed(() => [...new Set([...sessions, ...prs].map((item) => item.project))])
  /** Nur offene Projekte: Dort kann Minimap eine Session starten. */
  const openProjects = computed(() =>
    projects.value.filter((name) => !sessions.some((session) => session.project === name && session.closedProject))
  )
  return {
    route, go, sessions, prs, rights, offline, waiting, projects, openProjects,
    ...ideas, drafts, synced, find, readOnlyReason, send, decide, interrupt, press, start, clarify, texte
  }
}

let shared: ReturnType<typeof create> | undefined
export const useRemote = (): ReturnType<typeof create> => (shared ??= create())
