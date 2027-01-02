/**
 * Beginnt eine native Session für das Handy (remote-control/10), ohne dass ein Fenster sie anfragt. Der Hauptprozess
 * prüft jede Regel selbst und nach jedem Warten erneut: Recht des Geräts, offenes Projekt, Anbieter, Modell, Aufwand,
 * Berechtigung, Vertrauen des Ordners und wer dort schreibt. Fortsetzen (11) und Pull Requests (13) rufen denselben
 * Weg `begin` mit ihrem Übergabetext bzw. Ordner auf.
 */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { sameFolder, type PathPlatform } from '../../shared/path-containment'
import type { RemoteStartRefusal } from '../../shared/remote/start-refusal'
import { firstSteps, type StartProgress } from '../../shared/remote/start-steps'
import { offers, runProfile, type RemoteChoice } from '../../shared/remote/offer'
import { attachmentsOf } from '../../shared/remote/images'
import type { PromptTextOf } from '../../shared/prompts/text-of'
import type { NativeOrigin } from '../../shared/sessions/native-branch'
import type { NativeIdea } from '../../shared/sessions/native-idea'
import type { NativeSnapshot } from '../../shared/sessions/native-session'
import type { NativeReason } from '../../shared/sessions/native-values'
import type { Connection } from '../ports/connection'
import type { Logger } from '../ports/logger'
import { originsOf, nativeStarts, type NativeSessions } from '../sessions'
import type { ContextGate } from '../work-contexts'
import type { Mentioned } from './mentions'
import type { PullStart } from './pull-sessions'
import type { ChatWorktrees, NativeItem } from './sources'
import type { remoteProviders } from './offer'
import { startWatch, type StartWatch } from './start-watch'

/**
 * Wo die Session arbeitet; `existing`: ein Worktree des Projekts, den es schon gibt. `find` nennt ihn erst unmittelbar
 * vor dem Öffnen; `alone`: nur ohne andere Schreiber.
 */
type StartPlace =
  | { kind: 'main' }
  | { kind: 'new-worktree'; idea?: NativeIdea }
  | { kind: 'existing'; alone?: boolean; find: PullStart['find'] }

/** Die gefundenen Einträge aus Minimap und die Ansicht am Handy. */
type Items = Extract<Mentioned, { value: object }>['value']['items']

/** Die erste Nachricht; `origins`: die Chats, aus denen sie abzweigt oder die sie zusammenführt (remote-control/67). */
export interface FirstMessage {
  value: string
  origins?: NativeOrigin[]
}

interface SessionStart extends RemoteChoice {
  /** Die Kennung des Aufrufs. Dieselbe beginnt nie eine zweite Session, auch nicht nach einem Neustart der App. */
  request: string
  /** Fingerabdruck des ganzen Auftrags: Dieselbe Kennung mit einem anderen gilt nicht als Wiederholung. */
  print?: string | undefined
  /** Der Text, wie er im Verlauf steht; fehlt, wo der Rechner ihn erst zusammensetzt. */
  written?: string | undefined
  root: AbsolutePath
  provider: string
  place: StartPlace
  /** Der Chat gehört in einen Gesprächsbaum, ohne `origins` in einen eigenen; sonst gehört er zu einem Pull Request oder setzt eine fremde Session fort. */
  tree: boolean
  /** Das Gerät, das ihn beginnt. */
  by?: string | undefined
  /** Der Agent des Ursprungs beginnt ihn, nicht der Nutzer (`agent-branches.ts`). */
  agent?: true
  /** Die erste Nachricht. Erst gefragt, wenn alles andere stimmt, und bevor ein Worktree entsteht. */
  prompt: () => Promise<FirstMessage | RemoteStartRefusal>
  /** Einträge aus Minimap an der ersten Nachricht, erst kurz vor dem Start gelesen. */
  mentions?: (() => Promise<Mentioned>) | undefined
  /** Verknüpft die begonnene Session. Scheitert es, läuft sie weiter und das Ergebnis sagt es. */
  link?: ((session: SessionId) => Promise<boolean>) | undefined
}

/** Unter derselben Kennung begann schon ein anderer Auftrag, in dieser Session. */
interface Begun {
  reason: 'begun'
  first: SessionId
}
type Started = { value: SessionId; unlinked?: true } | RemoteStartRefusal | Begun
type Opened = { key: string | undefined; branch?: string; path?: string }

interface StartParts {
  sessions: NativeSessions
  providers: ReturnType<typeof remoteProviders>
  worktrees: ChatWorktrees
  platform: PathPlatform
  allowed(path: string): Promise<boolean>
  /** Wem der Start gehört; ohne ist das Projekt nicht offen. */
  ownerOf(root: AbsolutePath): Connection | undefined
  gate?: ContextGate | undefined
  promptText: PromptTextOf
  log: Pick<Logger, 'error'>
}

/** So viele Aufrufe behält der Rechner mit ihrem Ergebnis; ältere erkennt er an der Session selbst. */
const REMEMBERED = 100

const signedOut: readonly NativeReason[] = ['signed-out', 'expired', 'revoked', 'not-entitled', 'wrong-account']

function refusalOf(reason: NativeReason): RemoteStartRefusal['reason'] {
  if (reason === 'busy' || reason === 'folder-busy') return 'busy'
  if (signedOut.includes(reason)) return 'signed-out'
  return reason === 'permission-required' || reason === 'account-off' ? 'changed' : 'failed'
}

/** Die Ursache fürs Protokoll. Eine Meldung, die aus dem Auftrag zitiert, etwa ein gescheiterter Aufruf, fällt weg. */
function causeOf(error: unknown, prompt = ''): Error {
  const { name, message, stack = '' } = error instanceof Error ? error : new Error(String(error))
  const lines = prompt.split('\n').flatMap((line) => (line.trim() ? [line.trim()] : []))
  const quotes = lines.some((line) => [line, JSON.stringify(line).slice(1, -1)].some((text) => message.includes(text)))
  const cause = new Error(quotes ? 'Meldung enthält den Auftrag' : message)
  cause.name = name
  // Ohne den Kopf: Er wiederholt die Meldung.
  const frames = stack.split('\n').filter((line) => /^\s+at /.test(line) && !lines.some((text) => line.includes(text)))
  cause.stack = [`${name}: ${cause.message}`, ...frames].join('\n')
  return cause
}

export function sessionStarter({
  sessions,
  providers,
  worktrees,
  platform,
  allowed,
  ownerOf,
  gate,
  promptText,
  log
}: StartParts) {
  const requests = new Map<string, { root: AbsolutePath; print: string | undefined; started: Promise<Started> }>()
  const finished: string[] = []

  /** Protokolliert, warum ein Start misslang. */
  function failed(error: unknown, prompt?: string): { reason: 'failed' } {
    log.error('Session vom Handy starten', causeOf(error, prompt))
    return { reason: 'failed' }
  }

  /** Der Auftrag trägt die Kennung des Aufrufs: So steht im Verlauf, was dieser schon begann. */
  function alreadyStarted(root: AbsolutePath, request: string): SessionId | undefined {
    const entries = sessions.relations(root)
    if ('reason' in entries) return
    return entries.value.find(({ conversation }) => conversation.history.some((turn) => turn.commandId === request))
      ?.conversation.snapshot.sessionId
  }

  /** Nach einem Neustart kennt der Rechner vom ersten Auftrag nur noch, was im Verlauf steht: den Text. */
  function repeated({ root, request, written }: SessionStart, session: SessionId): Started {
    const found = sessions.find(root, session)
    const turn =
      'value' in found
        ? found.value.entry.conversation.history.find(({ commandId }) => commandId === request)
        : undefined
    const isOther = written !== undefined && turn !== undefined && turn.prompt !== written
    return isOther ? { reason: 'begun', first: session } : { value: session }
  }
  /** Ein anderer Auftrag unter einer bekannten Kennung: Er beginnt nichts und erfährt, was der erste begann. */
  async function mistaken(started: Promise<Started>): Promise<Started> {
    const first = await started
    return 'value' in first ? { reason: 'begun', first: first.value } : { reason: 'changed' }
  }

  async function keyOf(root: AbsolutePath, path: string): Promise<string | undefined> {
    if (!(await allowed(path))) return
    const folders = await sessions.folders(root)
    return 'value' in folders ? folders.value.find((item) => sameFolder(item.path, path, platform))?.key : undefined
  }

  async function placeFor(
    { root, place }: SessionStart,
    given: { providerId: string; owner: Connection; current: () => boolean },
    watch: StartWatch
  ): Promise<Opened | RemoteStartRefusal> {
    if (place.kind === 'main') return { key: undefined }
    const start = { ...given, signal: watch.signal, preparing: () => watch.enter('preparing') }
    if (place.kind === 'existing') {
      const found = await place.find(
        (pull) => {
          watch.enter('folder')
          return worktrees.create(root, { ...start, pull })
        },
        () => watch.enter('fetching')
      )
      if ('reason' in found) return found
      const key = await keyOf(root, found.value)
      return key ? { key } : { reason: 'worktree' }
    }
    watch.enter('folder')
    const created = await worktrees.create(root, { ...start, idea: place.idea })
    const left = created.branch === undefined ? {} : { worktree: created.branch }
    if ('reason' in created) return { reason: created.reason, ...left }
    const key = await keyOf(root, created.path)
    return key ? { key, branch: created.branch, path: created.path } : { reason: 'worktree', ...left }
  }

  /** Was der Chat ist und woher er kommt, vor dem ersten Auftrag: Der speichert ihn. */
  function mark(
    { entry }: NativeItem,
    { root, place, request, tree, agent }: SessionStart,
    origins: NativeOrigin[]
  ): void {
    const [first] = origins
    // Auch ein Vorgänger, der anders begann, gehört jetzt zum Baum: Sonst fehlte er dem Zweig nach seinem Ende.
    for (const { sessionId } of origins) {
      const found = sessions.find(root, sessionId)
      if ('value' in found) found.value.entry.branch ??= { from: originsOf(found.value.entry) }
    }
    // Der Verweis führt auch die Übergaben am Rechner hin und zurück.
    if (first) entry.parentLink = { kind: 'handoff', id: request, sessionId: first.sessionId }
    if (tree) entry.branch = { from: origins, ...(agent && { agent }) }
    if (place.kind === 'new-worktree' && place.idea) entry.idea = place.idea
  }

  /** Öffnet den Chat und schickt den Auftrag. Nimmt ihn niemand an, bleibt auch kein leerer Chat. */
  async function launch(
    input: SessionStart,
    { value: prompt, origins = [], items }: FirstMessage & { items: Items },
    instance: NativeSnapshot['providerId'],
    key: string | undefined,
    valid: () => boolean,
    watch: StartWatch
  ) {
    watch.enter('agent')
    const { root, request, place, model, effort, profile, images, files } = input
    if (!(await allowed(root)) || !valid()) return { reason: 'closed' as const }
    const sent = await nativeStarts.begin(
      sessions,
      { root, folder: key, provider: instance, request: 'device:' + request },
      async (item) => {
        const { sessionId, sequence } = item.snapshot
        mark(item, input, origins)
        // Vor dem Speichern: Schließt der Chat danach nicht, behielte er sonst eine Erlaubnis, für die das Recht schon weg ist.
        if (!valid()) return { reason: 'unavailable' }
        if (profile === 'allow-all' && 'reason' in item.allowAll(true, input.by)) return { reason: 'storage' }
        const draft = {
          sessionId,
          commandId: request,
          expectedSequence: sequence,
          options: { model, effort, ...runProfile(profile) },
          prompt,
          ...attachmentsOf({ images, files }, items)
        }
        // Der beim Öffnen gefundene Arbeitsordner kann inzwischen anders aufgelöst werden.
        const { cwd } = item.entry
        const checkReferences = async () =>
          (await allowed(root)) &&
          (cwd === root || (await allowed(cwd))) &&
          item.entry.environment === root &&
          item.entry.cwd === cwd
        // Ein Start von Hand teilt den Ordner wie am Rechner (ADR 0024); das Handy zeigt vorher, ob dort jemand arbeitet.
        const attended = !(place.kind === 'existing' && place.alone)
        const shared = { gate, current: valid, permission: valid, attended, checkReferences, promptText }
        return nativeStarts.send(item, draft, shared).catch((error: unknown) => {
          failed(error, prompt)
          return { reason: 'storage' as const }
        })
      }
    )
    if ('value' in sent) return { value: sent.value.snapshot.sessionId }
    if (watch.signal.aborted) return unanswered(input, watch)
    return { reason: valid() ? refusalOf(sent.reason) : ('closed' as const) }
  }

  async function run(input: SessionStart, authorized: () => boolean, watch: StartWatch): Promise<Started> {
    watch.enter('checking')
    const { root } = input
    const stopped = (): RemoteStartRefusal | undefined => {
      if (!ownerOf(root)) return { reason: 'closed' }
      if (!authorized()) return { reason: 'right' }
      // Was schon beim Agenten ist, läuft weiter.
      return watch.signal.aborted && !alreadyStarted(root, input.request) ? { reason: watch.reason() } : undefined
    }
    const owner = ownerOf(root)
    const before = stopped()
    if (before || !owner) return before ?? { reason: 'closed' }
    const known = alreadyStarted(root, input.request)
    if (known) return repeated(input, known)
    const provider = await providers.find(root, input.provider)
    if (!provider) return { reason: 'changed' }
    if (provider.state !== 'ready') return { reason: provider.state }
    if (!offers(provider, input)) return { reason: 'changed' }
    const expired = stopped()
    if (expired) return expired
    const text = await input.prompt()
    const halted = stopped()
    if (halted) return halted
    if ('reason' in text) return text
    const mentioned = await input.mentions?.()
    if (mentioned && 'reason' in mentioned) return mentioned
    const first = { ...text, items: mentioned?.value.items ?? [] }
    return launchAt(input, first, provider.instance, owner, stopped, watch)
  }

  /** Nach der Wahl des Anbieters den Arbeitsordner bestimmen und auch bei einem Fehler den neuen Branch nennen. */
  async function launchAt(
    input: SessionStart,
    first: FirstMessage & { items: Items },
    instance: NativeSnapshot['providerId'],
    owner: Connection,
    stopped: () => RemoteStartRefusal | undefined,
    watch: StartWatch
  ): Promise<Started> {
    const valid = () => !stopped()
    const place = await placeFor(input, { providerId: instance, owner, current: valid }, watch)
    if ('reason' in place) return { ...place, ...stopped() }
    const result =
      stopped() ??
      (await launch(input, first, instance, place.key, valid, watch).catch((error: unknown): Started =>
        failed(error, first.value)
      ))
    if ('value' in result) return result
    // Der fertige Ordner blieb leer: Der nächste Versuch nimmt ihn, statt noch einen anzulegen.
    const { path, branch } = place
    if (watch.signal.aborted && path !== undefined && branch !== undefined && input.place.kind === 'new-worktree')
      await worktrees.leave(input.root, { path, branch }, input.place.idea)
    return { ...result, ...stopped(), ...(place.branch !== undefined && { worktree: place.branch }) }
  }

  /** Ein Schritt antwortete nicht. Kam der Auftrag schon beim Agenten an, bleibt der Chat und zeigt, wie es weitergeht. */
  function unanswered({ root, request }: SessionStart, watch: StartWatch): Started {
    const value = alreadyStarted(root, request)
    return value ? { value } : { reason: watch.reason() }
  }

  async function linked({ link }: SessionStart, started: Started): Promise<Started> {
    if ('reason' in started || !link) return started
    const done = await link(started.value).catch((error: unknown) => {
      log.error('Session vom Handy verknüpfen', causeOf(error))
      return false
    })
    if (done) return started
    return { ...started, unlinked: true }
  }

  return {
    known: (request: string, root: AbsolutePath) => requests.get(request)?.root === root,
    /** Beginnt die Session oder sagt, warum nicht. `authorized`: ob das Gerät noch starten darf. */
    begin(
      input: SessionStart,
      authorized: () => boolean,
      report?: (progress: StartProgress) => void,
      cancelled?: AbortSignal
    ): Promise<Started> {
      const running = requests.get(input.request)
      if (running && running.root !== input.root) return Promise.resolve({ reason: 'changed' })
      if (running) return running.print === input.print ? running.started : mistaken(running.started)
      const watch = startWatch(firstSteps(input.place.kind === 'new-worktree'), report, cancelled)
      const started = watch
        .outcome(run(input, authorized, watch))
        .then((result): Started => result ?? unanswered(input, watch))
        .catch((error: unknown): Started => failed(error))
        .then((result) => linked(input, result))
        .finally(() => {
          // Ein langes Setup darf unter späteren Aufrufen nicht aus dem Gedächtnis fallen.
          finished.push(input.request)
          if (finished.length > REMEMBERED) requests.delete(finished.shift()!)
        })
      requests.set(input.request, { root: input.root, print: input.print, started })
      return started
    }
  }
}
