/**
 * Beginnt eine native Session für das Handy (remote-control/10), ohne dass ein Fenster sie anfragt. Der Hauptprozess
 * prüft jede Regel selbst und nach jedem Warten erneut: Recht des Geräts, offenes Projekt, Anbieter, Modell, Aufwand,
 * Berechtigung, Vertrauen des Ordners und wer dort schreibt. Fortsetzen (11) und Pull Requests (13) rufen denselben
 * Weg `begin` mit ihrem Übergabetext bzw. Ordner auf.
 */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { sameFolder, type PathPlatform } from '../../shared/path-containment'
import type { RemoteStartRefusal } from '../../shared/remote'
import { offers, runProfile, type RemoteChoice } from '../../shared/remote/offer'
import { attachmentsOf } from '../../shared/remote/images'
import type { PromptTextOf } from '../../shared/prompts/text-of'
import type { NativeOrigin } from '../../shared/sessions/native-branch'
import type { NativeIdea } from '../../shared/sessions/native-idea'
import type { NativeSnapshot } from '../../shared/sessions/native-session'
import type { NativeReason } from '../../shared/sessions/native-values'
import type { WindowConnection } from '../ports/connection'
import type { Logger } from '../ports/logger'
import { originsOf, startNative, type NativeSessions } from '../sessions'
import type { ContextGate } from '../work-contexts'
import type { PullStart } from './pull-sessions'
import type { ChatWorktrees, NativeItem } from './sources'
import type { remoteProviders } from './offer'

/**
 * Wo die Session arbeitet; `existing`: ein Worktree des Projekts, den es schon gibt. `find` nennt ihn erst unmittelbar
 * vor dem Öffnen; `alone`: nur ohne andere Schreiber.
 */
type StartPlace =
  | { kind: 'main' }
  | { kind: 'new-worktree'; idea?: NativeIdea }
  | { kind: 'existing'; alone?: boolean; find: PullStart['find'] }

/** Die erste Nachricht; `origins`: die Chats, aus denen sie abzweigt oder die sie zusammenführt (remote-control/67). */
export interface FirstMessage {
  value: string
  origins?: NativeOrigin[]
}

interface SessionStart extends RemoteChoice {
  /** Die Kennung des Aufrufs. Dieselbe beginnt nie eine zweite Session, auch nicht nach einem Neustart der App. */
  request: string
  root: AbsolutePath
  provider: string
  place: StartPlace
  /** Der Chat gehört in einen Gesprächsbaum, ohne `origins` in einen eigenen; sonst gehört er zu einem Pull Request oder setzt eine fremde Session fort. */
  tree: boolean
  /** Die erste Nachricht. Erst gefragt, wenn alles andere stimmt, und bevor ein Worktree entsteht. */
  prompt: () => Promise<FirstMessage | RemoteStartRefusal>
  /** Verknüpft die begonnene Session. Scheitert es, läuft sie weiter und das Ergebnis sagt es. */
  link?: ((session: SessionId) => Promise<boolean>) | undefined
}

type Started = { value: SessionId; unlinked?: true } | RemoteStartRefusal
type Opened = { key: string | undefined; branch?: string }

interface StartParts {
  sessions: NativeSessions
  providers: ReturnType<typeof remoteProviders>
  worktrees: ChatWorktrees
  platform: PathPlatform
  /** Das Fenster des Projekts; ohne ist es nicht offen. */
  pageOf(root: AbsolutePath): WindowConnection | undefined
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
  pageOf,
  gate,
  promptText,
  log
}: StartParts) {
  const requests = new Map<string, Promise<Started>>()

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

  async function keyOf(root: AbsolutePath, path: string): Promise<string | undefined> {
    const folders = await sessions.folders(root)
    return 'value' in folders ? folders.value.find((item) => sameFolder(item.path, path, platform))?.key : undefined
  }

  async function placeFor(
    { root, place }: SessionStart,
    start: { providerId: string; page: WindowConnection; current: () => boolean }
  ): Promise<Opened | RemoteStartRefusal> {
    if (place.kind === 'main') return { key: undefined }
    if (place.kind === 'existing') {
      const found = await place.find((pull) => worktrees.create(root, { ...start, pull }))
      if ('reason' in found) return found
      const key = await keyOf(root, found.value)
      return key ? { key } : { reason: 'worktree' }
    }
    const created = await worktrees.create(root, { ...start, idea: place.idea })
    const left = created.branch === undefined ? {} : { worktree: created.branch }
    if ('reason' in created) return { reason: created.reason, ...left }
    const key = await keyOf(root, created.path)
    return key ? { key, branch: created.branch } : { reason: 'worktree', ...left }
  }

  /** Was der Chat ist und woher er kommt, vor dem ersten Auftrag: Der speichert ihn. */
  function mark({ entry }: NativeItem, { root, place, request, tree }: SessionStart, origins: NativeOrigin[]): void {
    const [first] = origins
    // Auch ein Vorgänger, der anders begann, gehört jetzt zum Baum: Sonst fehlte er dem Zweig nach seinem Ende.
    for (const { sessionId } of origins) {
      const found = sessions.find(root, sessionId)
      if ('value' in found) found.value.entry.branch ??= { from: originsOf(found.value.entry) }
    }
    // Der Verweis führt auch die Übergaben am Rechner hin und zurück.
    if (first) entry.parentLink = { kind: 'handoff', id: request, sessionId: first.sessionId }
    if (tree) entry.branch = { from: origins }
    if (place.kind === 'new-worktree' && place.idea) entry.idea = place.idea
  }

  /** Öffnet den Chat und schickt den Auftrag. Nimmt ihn niemand an, bleibt auch kein leerer Chat. */
  async function launch(
    input: SessionStart,
    { value: prompt, origins = [] }: FirstMessage,
    instance: NativeSnapshot['providerId'],
    key: string | undefined,
    valid: () => boolean
  ) {
    const { root, request, place, model, effort, profile, images, files } = input
    const opened = await sessions.open(root, key, instance)
    if ('reason' in opened) return { reason: refusalOf(opened.reason) }
    const { sessionId, sequence } = opened.value.snapshot
    const found = sessions.find(root, sessionId)
    if ('reason' in found) return { reason: 'failed' as const }
    const item = found.value
    async function drop(reason: RemoteStartRefusal['reason']) {
      await item.close()
      sessions.deleteHistory(root, sessionId)
      return { reason }
    }
    mark(item, input, origins)
    if (profile === 'allow-all' && 'reason' in item.allowAll(true)) return drop('failed')
    const draft = {
      sessionId,
      commandId: request,
      expectedSequence: sequence,
      options: { model, effort, ...runProfile(profile) },
      prompt,
      ...attachmentsOf({ images, files })
    }
    // Ein Start von Hand teilt den Ordner wie am Rechner (ADR 0024); das Handy zeigt vorher, ob dort jemand arbeitet.
    const attended = !(place.kind === 'existing' && place.alone)
    const shared = { gate, current: valid, permission: valid, attended, promptText }
    const sent = await startNative(item, draft, shared).catch((error: unknown) => {
      const refusal = failed(error, prompt)
      // Der Auftrag steht im Verlauf, unmittelbar bevor er zum Anbieter geht: Dann ist der Ausgang ungewiss (D22).
      return item.entry.conversation.history.some((turn) => turn.commandId === request) ? undefined : refusal
    })
    // Ungewiss: Der Auftrag kann angekommen sein. Der Chat bleibt und zeigt es selbst.
    if (!sent || 'value' in sent || sent.reason === 'unclear') return { value: sessionId }
    return drop(sent.reason === 'failed' ? sent.reason : refusalOf(sent.reason))
  }

  async function run(input: SessionStart, authorized: () => boolean): Promise<Started> {
    const { root } = input
    const stopped = (): RemoteStartRefusal | undefined => {
      if (!authorized()) return { reason: 'right' }
      return pageOf(root) ? undefined : { reason: 'closed' }
    }
    const valid = () => !stopped()
    const page = pageOf(root)
    const before = stopped()
    if (before || !page) return before ?? { reason: 'closed' }
    const known = alreadyStarted(root, input.request)
    if (known) return { value: known }
    const provider = await providers.find(root, input.provider)
    if (!provider) return { reason: 'changed' }
    if (provider.state !== 'ready') return { reason: provider.state }
    if (!offers(provider, input)) return { reason: 'changed' }
    const text = await input.prompt()
    const halted = stopped()
    if (halted) return halted
    if ('reason' in text) return text
    const place = await placeFor(input, { providerId: provider.instance, page, current: valid })
    if ('reason' in place) return stopped() ? { ...place, ...stopped() } : place
    const result =
      stopped() ??
      // Auch nach einem Fehler nennt das Ergebnis den Worktree, der schon steht.
      (await launch(input, text, provider.instance, place.key, valid).catch((error: unknown): Started =>
        failed(error, text.value)
      ))
    if ('value' in result) return result
    return { ...result, ...stopped(), ...(place.branch !== undefined && { worktree: place.branch }) }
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
    /** Beginnt die Session oder sagt, warum nicht. `authorized`: ob das Gerät noch starten darf. */
    begin(input: SessionStart, authorized: () => boolean): Promise<Started> {
      const running = requests.get(input.request)
      if (running) return running
      const started = run(input, authorized)
        .catch((error: unknown): Started => failed(error))
        .then((result) => linked(input, result))
      requests.set(input.request, started)
      const [oldest] = requests.keys()
      if (requests.size > REMEMBERED && oldest !== undefined) requests.delete(oldest)
      return started
    }
  }
}
